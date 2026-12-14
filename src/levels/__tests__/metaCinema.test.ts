import { expect, it, vi } from 'vitest';
import { Box2, Vector2, InstancedMesh, Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three';
import { createPalette } from '../../engine/materials';
import { Timeline } from '../../engine/cinema';
import { metaCinema as tour } from '../metaCinema';

it('keeps navigation and captions on the Scribe word starts', () => {
  const timeline = new Timeline(tour);
  expect(tour).toMatchObject({
    id: 'opt-meta',
    track: 4,
    duration: 147.5,
    audio: {
      voiceover: '/audio/opt-meta-vo.mp3',
      music: '/audio/meta-score.mp3',
      musicVolume: 0.16,
    },
  });
  const ms = [
    [106, 2466, 3866, 6106, 8986, 11786, 13146, 16506, 18266],
    [21426, 23586, 25706, 28586, 30346, 32866, 34786, 36506, 38426],
    [42206, 43746, 47106, 48666, 50786, 53226, 55386],
    [57706, 59546, 61626, 62666, 65266, 67986, 70866, 73186],
    [75628, 77868, 79948, 81028, 82961, 85108, 87868, 90295, 92908, 95388],
    [96748, 99148, 101588, 103788, 105348, 107268, 109468, 112588, 115588, 117268],
    [
      120968, 122748, 124748, 127548, 130788, 133908, 136428, 137388, 139628, 140828, 143068,
      144508,
    ],
  ];
  expect(tour.beats.map((b) => b.start)).toEqual([
    0, 21.426, 42.206, 57.706, 75.628, 96.748, 120.968,
  ]);
  tour.beats.forEach(({ start, captions }, i) => {
    timeline.jumpToBeat(i);
    expect(timeline.beatIndex).toBe(i);
    expect(captions.map(([offset]) => Math.round(1000 * (start + offset)))).toEqual(ms[i]);
    for (const [offset, line] of captions) {
      expect(line).not.toContain('\u2014');
      timeline.seek(start + offset - 0.001);
      expect(timeline.caption).not.toBe(line);
      timeline.seek(start + offset + 0.0001);
      expect(timeline.caption).toBe(line);
    }
  });
});

function studio() {
  vi.stubGlobal('document', {
    createElement: () => {
      const canvas = {
        text: '',
        getContext: () => ({
          measureText: (s: string) => ({ width: s.length * 46 }),
          fillText: (s: string) => {
            canvas.text = s;
          },
        }),
      };
      return canvas;
    },
  });
  const scene = new Scene(),
    palette = createPalette(),
    world = tour.mount(scene, palette);
  const camera = new PerspectiveCamera(30, 16 / 9, 0.2, 400);
  function frame(t: number) {
    world.draw(t);
    camera.position.copy(tour.rail.position(t));
    camera.lookAt(tour.rail.lookAt(t));
    camera.fov = tour.rail.fov(t);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
  }
  return {
    scene,
    frame,
    camera,
    dispose() {
      world.dispose();
      palette.dispose();
      vi.unstubAllGlobals();
      expect(scene.children).toHaveLength(0);
      expect(scene.background).toBeNull();
    },
  };
}

it('keeps titles and engravings 10% inside the picture, with no reverse zoom or buffer overflow at 60 Hz', () => {
  const { scene, frame, camera, dispose } = studio();
  const matrix = new Matrix4(),
    corner = new Vector3();
  let previous = Infinity,
    maxEdge = 0;
  try {
    for (let tick = 0; tick <= tour.duration * 60; tick++) {
      const t = tick / 60;
      frame(t);
      const radius = camera.position.distanceTo(tour.rail.lookAt(t));
      if (radius > previous + 1e-8) throw Error('Camera reversed at ' + t);
      previous = radius;
      const labels: Box2[] = [];
      const xy = new Vector2();
      scene.traverseVisible((mesh) => {
        if (!(mesh instanceof InstancedMesh) || !mesh.count) return;
        if (mesh.count > mesh.instanceMatrix.count) throw Error('Instance overflow at ' + t);
        if (!mesh.material.map?.image?.text) return;
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          matrix.premultiply(mesh.matrixWorld);
          const bounds = new Box2();
          for (const x of [-0.5, 0.5])
            for (const y of [-0.5, 0.5]) {
              corner.set(x, y, 0).applyMatrix4(matrix).project(camera);
              bounds.expandByPoint(xy.set(corner.x, corner.y));
              maxEdge = Math.max(maxEdge, Math.abs(corner.x), Math.abs(corner.y));
            }
          if (labels.some((other) => other.intersectsBox(bounds)))
            throw Error(mesh.material.map.image.text + ' overlaps another label at ' + t);
          labels.push(bounds);
        }
      });
    }
    expect(maxEdge).toBeLessThanOrEqual(0.8);
  } finally {
    dispose();
  }
}, 15000);

it('rebuilds the wave, audit and final checks on arbitrary seeks', () => {
  const { scene, frame, dispose } = studio();
  function read(t: number) {
    frame(t);
    const text: string[] = [];
    let strips = 0,
      checks = 0;
    scene.traverseVisible((mesh) => {
      if (!(mesh instanceof InstancedMesh) || !mesh.count) return;
      const copy = mesh.material.map?.image?.text;
      if (copy) text.push(copy);
      if (mesh.geometry.type === 'BoxGeometry' && mesh.count > 10) strips += mesh.count;
      if (mesh.geometry.type === 'TorusGeometry') checks += mesh.count;
    });
    return { text: text.sort().join('|'), strips, checks };
  }
  try {
    const end = read(146.508);
    expect(end.checks).toBe(7);
    for (const value of ['7/7', '1.783×', '4,119.2 tok/s/GPU', '101.8 / 141 GiB', 'Pure BF16'])
      expect(end.text).toContain(value);
    expect(read(114).text).toContain('+43 GiB');
    expect(read(118).text).not.toContain('FP8');
    expect(read(86).strips).toBe(728);
    expect(read(70.026).text).toContain('Softcap');
    expect(read(70.025).text).not.toContain('Softcap');
    expect(read(56.746).text).toContain('2.218×');
    expect(read(39.546).text).toContain('Out of memory');
    expect(read(20.506).text).toContain('LoRA');
    expect(read(146.508)).toEqual(end);
  } finally {
    dispose();
  }
});
