import { it, expect, vi, afterEach } from 'vitest';
import {
  Scene,
  Matrix4,
  PerspectiveCamera,
  InstancedMesh,
  Box3,
  MeshBasicMaterial,
  AdditiveBlending,
  MeshStandardMaterial,
} from 'three';
import { Timeline } from '../../engine/cinema';
import { createPalette } from '../../engine/materials';
import { nemotronCinema as tour } from '../nemotronCinema';

it('matches Scribe word onsets, including the second take after the studio directions', () => {
  expect(tour).toMatchObject({
    id: 'opt-nemotron',
    track: 3,
    duration: 133.5,
    audio: {
      voiceover: '/audio/opt-nemotron-vo.mp3',
      music: '/audio/nemotron-score.mp3',
      musicVolume: 0.16,
    },
  });
  const times = [
    [168, 2648, 5928, 7608, 10115, 12248, 14328, 16008, 18088],
    [20568, 23368, 25888, 27128, 29368, 31048, 33368],
    [36068, 39008, 41008, 43448, 45568, 47688],
    [50568, 52968, 55088, 57368, 59208, 61888],
    [64508, 66668, 69148, 71308, 73828, 76068, 77948],
    [79968, 82108, 83468, 86428, 88508, 90988, 93148],
    [95548, 97388, 99788, 101868, 104028, 106588, 108588, 110028],
    [113528, 115468, 117948, 119628, 121148, 124628, 127468, 129108, 130828],
  ];
  const tl = new Timeline(tour);
  expect(tour.beats).toHaveLength(8);
  expect(JSON.stringify(tour.beats)).not.toMatch(/\u2014|full-voiced/);
  for (const [i, beat] of tour.beats.entries()) {
    expect(beat.start).toBe(i ? times[i][0] / 1000 : 0);
    tl.jumpToBeat(i);
    expect(tl.beatIndex).toBe(i);
    expect(beat.captions.map(([offset]) => Math.round((beat.start + offset) * 1000))).toEqual(
      times[i],
    );
    for (const [j, [, caption]] of beat.captions.entries()) {
      const t = times[i][j] / 1000;
      tl.seek(t - 0.001);
      expect(tl.caption).not.toBe(caption);
      tl.seek(t + 0.00001);
      expect(tl.caption).toBe(caption);
    }
  }
  tl.seek(tour.duration);
  tl.play();
  expect(tl.caption).toBe('');
});

afterEach(() => vi.unstubAllGlobals());
function mount() {
  vi.stubGlobal('document', {
    createElement() {
      const canvas = {
        text: '',
        getContext: () => ({
          measureText: (text: string) => ({ width: text.length * 48 }),
          fillText: (text: string) => {
            canvas.text = text;
          },
        }),
      };
      return canvas;
    },
  });
  const scene = new Scene(),
    palette = createPalette();
  const world = tour.mount(scene, palette);
  return { scene, palette, world };
}

it('keeps every label inside title safe throughout the continuous 60 Hz dolly', () => {
  const { scene, world, palette } = mount();
  const camera = new PerspectiveCamera(29, 16 / 9),
    projection = new Matrix4(),
    pose = new Matrix4(),
    view = new Matrix4();
  let last = Infinity,
    eye = tour.rail.position(0);
  try {
    for (let frame = 0; frame <= tour.duration * 60; frame++) {
      const t = frame / 60,
        focus = tour.rail.lookAt(t);
      camera.position.copy(tour.rail.position(t));
      const distance = camera.position.distanceTo(focus);
      if (!(distance <= last && camera.position.distanceTo(eye) < 0.08))
        throw Error('Camera reversal or jump at ' + t);
      eye.copy(camera.position);
      last = distance;
      camera.lookAt(focus);
      camera.fov = tour.rail.fov(t);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      world.draw(t);
      scene.updateMatrixWorld();
      const titles: Box3[] = [];
      scene.traverseVisible((mesh) => {
        if (!(mesh instanceof InstancedMesh) || !mesh.count) return;
        if (mesh.count > mesh.instanceMatrix.count || mesh.material.blending === AdditiveBlending)
          throw Error('Invalid batch at ' + t);
        if (!(mesh.material instanceof MeshBasicMaterial)) return;
        mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox();
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, pose);
          projection.multiplyMatrices(view, mesh.matrixWorld).multiply(pose);
          const bounds = mesh.geometry.boundingBox!.clone().applyMatrix4(projection);
          const extent = Math.max(-bounds.min.x, bounds.max.x, -bounds.min.y, bounds.max.y);
          if (!(extent <= 0.8)) throw Error('Outside safe area at ' + t);
          bounds.min.z = bounds.max.z = 0;
          if (titles.some((other) => other.intersectsBox(bounds)))
            throw Error('Overlapping label at ' + t + ': ' + mesh.material.map?.image.text);
          titles.push(bounds);
        }
      });
    }
  } finally {
    world.dispose();
    palette.dispose();
  }
}, 15000);

it('rebuilds the hardware on seek and releases owned resources only', () => {
  const { scene, palette, world } = mount();
  const shared = vi.spyOn(palette.steel, 'dispose');
  function shot(t: number) {
    world.draw(t);
    const labels: string[] = [],
      slots: number[] = [],
      emitters: number[] = [];
    scene.traverseVisible((mesh) => {
      if (!(mesh instanceof InstancedMesh) || !mesh.count) return;
      if (mesh.material.map?.image.text) labels.push(mesh.material.map.image.text);
      if (mesh.material instanceof MeshStandardMaterial && mesh.material.emissiveIntensity > 1)
        emitters.push(...mesh.instanceMatrix.array.slice(0, mesh.count * 16));
      if (mesh.count >= 200 && mesh.parent?.name === 'Nemotron hardware') slots.push(mesh.count);
    });
    return { labels: labels.sort().join(' '), slots, emitters };
  }
  try {
    for (const [t, name] of [
      [11.608, 'Attention'],
      [14.648, 'Mixture of Experts'],
      [19.368, 'Mamba-2'],
      [26.288, 'registers'],
      [42.408, 'cuBLAS'],
      [47.008, 'Triton'],
      [60.968, 'CUDA Graph'],
      [67.948, 'EP8'],
      [77.148, 'NVLink'],
      [89.708, 'TapeSAC'],
      [100.788, 'Grouped GEMM'],
      [106.588, 'FP8'],
      [110.028, '0.06%'],
      [119.628, '103.8k'],
      [125.068, '2.035×'],
      [127.628, '2.265×'],
      [130.188, 'LoRA'],
      [130.988, '45.5 GiB'],
    ] as const) {
      expect(shot(t - 0.001).labels, name).not.toContain(name);
      expect(shot(t).labels, name).toContain(name);
    }
    expect(shot(31).slots).toEqual([255, 255]);
    expect(shot(49).slots.sort()).toEqual([238, 255]);
    expect(shot(72.3)).toEqual(shot(73.6));
    const flowing = shot(78);
    expect(flowing.emitters.length).toBeGreaterThan(0);
    expect(shot(78.1).emitters).not.toEqual(flowing.emitters);
    const final = shot(133.5);
    for (const metric of [
      '12,971.2',
      '103.8k',
      '2.035×',
      '2.265×',
      '15,399.2',
      '40.4 GiB',
      '45.5 GiB',
    ])
      expect(final.labels).toContain(metric);
    expect(shot(78)).toEqual(flowing);
  } finally {
    world.dispose();
    expect(scene.children).toHaveLength(0);
    expect(scene.background).toBeNull();
    expect(shared).not.toHaveBeenCalled();
    palette.dispose();
  }
});
