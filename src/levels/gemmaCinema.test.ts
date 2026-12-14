import {
  Box3,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
} from 'three';
import { expect, it, vi } from 'vitest';
import { Timeline } from '../engine/cinema';
import { createPalette } from '../engine/materials';
import { gemmaCinema as tour } from './gemmaCinema';

it('matches the joined voice track and each Scribe clause onset in milliseconds', () => {
  expect(tour).toMatchObject({
    id: 'opt-gemma',
    track: 7,
    title: 'Gemma 4: Speed, Memory, and the 0.0 ULP Knife-Edge',
    duration: 188,
    audio: {
      voiceover: '/audio/opt-gemma-vo.mp3',
      music: '/audio/gemma-score.mp3',
      musicVolume: 0.16,
    },
  });
  expect(tour.beats.map((b) => b.start)).toEqual([0, 23.2, 42.76, 67.5, 99.76, 129.2, 168.68]);
  expect(
    tour.beats.map((b) => b.captions.map(([dt]) => Math.round((b.start + dt) * 1000))),
  ).toEqual([
    [120, 3780, 6480, 8200, 11300, 14320, 16379, 18440, 20360],
    [23400, 25280, 27340, 29660, 31500, 33920, 36740, 38700, 40620],
    [42960, 45020, 47360, 49440, 51260, 53160, 56020, 59420, 60340, 62680, 64459],
    [67700, 70260, 72560, 75280, 77440, 79940, 82500, 84480, 87100, 89700, 91720, 94340, 96500],
    [99960, 101800, 104100, 106020, 108820, 111520, 115780, 118360, 122660, 125320],
    [
      129400, 131780, 133440, 135620, 138260, 140500, 142360, 144000, 145960, 147420, 149340,
      151900, 153620, 156080, 158020, 159420, 161220, 163420, 166860,
    ],
    [168880, 170600, 173040, 176160, 179040, 181260, 183480, 185680],
  ]);
  const tl = new Timeline(tour);
  for (const [i, b] of tour.beats.entries()) {
    tl.jumpToBeat(i);
    expect(b.title + b.paragraph).not.toMatch(/[\u2013\u2014]/);
    expect(tl.caption).toBe('');
    for (const [, term] of b.paragraph.matchAll(/\[([^\]]+)\]/g))
      expect(tour.glossary[term]).toBeTruthy();
    for (const [offset, line] of b.captions) {
      tl.seek(b.start + offset + 0.001);
      expect(tl.caption).toBe(line);
      expect(line).not.toMatch(/[\u2013\u2014]/);
    }
  }
});

function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({ measureText: (s: string) => ({ width: s.length * 43 }), fillText() {} }),
    }),
  });
  const scene = new Scene(),
    palette = createPalette(),
    background = (scene.background = new Color('white'));
  const film = tour.mount(scene, palette);
  return {
    scene,
    draw: film.draw,
    dispose() {
      film.dispose();
      palette.dispose();
      vi.unstubAllGlobals();
      expect(scene.children).toHaveLength(0);
      expect(scene.background).toBe(background);
    },
  };
}

it('holds all solids and labels inside 10% safe margins with no dolly reversal at 60 Hz', () => {
  const film = setup(),
    { rail } = tour;
  const camera = new PerspectiveCamera(rail.fov(0), 16 / 9, 0.2, 400);
  const view = new Matrix4(),
    instance = new Matrix4(),
    bounds = new Box3();
  let distance = 0,
    lastX = rail.position(0).x;
  try {
    for (let frame = 0; frame <= tour.duration * 60; frame++) {
      const t = frame / 60;
      film.draw(t);
      film.scene.updateMatrixWorld();
      const eye = rail.position(t),
        focus = rail.lookAt(t);
      if (eye.distanceTo(focus) < distance - 1e-9) throw Error('Dolly reversal at ' + t);
      distance = eye.distanceTo(focus);
      if (eye.x < lastX - 1e-9) throw Error('Camera reversal at ' + t);
      lastX = eye.x;
      camera.position.copy(eye);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      film.scene.traverseVisible((mesh) => {
        if (!(mesh instanceof Mesh)) return;
        const instanced = mesh instanceof InstancedMesh;
        if (!instanced && !mesh.material.map) return;
        if (instanced && mesh.count > mesh.instanceMatrix.count)
          throw Error('Batch overflow at ' + t);
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < (instanced ? mesh.count : 1); i++) {
          if (instanced) mesh.getMatrixAt(i, instance);
          else instance.identity();
          instance.premultiply(mesh.matrixWorld).premultiply(view);
          const { min, max } = bounds.copy(mesh.geometry.boundingBox).applyMatrix4(instance);
          if (!(Math.max(-min.x, -min.y, max.x, max.y) <= 0.8))
            throw Error(
              t +
                's: ' +
                mesh.name +
                ' ' +
                mesh.geometry.type +
                ' ' +
                min.toArray() +
                ' / ' +
                max.toArray(),
            );
        }
      });
    }
  } finally {
    film.dispose();
  }
}, 20000);

it('reconstructs the word-cued machines and real HDR lights on non-linear seeks', () => {
  const film = setup();
  function read(t: number) {
    film.draw(t);
    const labels: string[] = [];
    let lit = 0;
    film.scene.traverseVisible((o) => {
      if (o instanceof Mesh && o.name) labels.push(o.name);
      if (
        o instanceof InstancedMesh &&
        o.material instanceof MeshStandardMaterial &&
        o.material.emissiveIntensity > 1
      )
        lit += o.count;
    });
    return { labels: labels.sort().join(' '), lit };
  }
  try {
    const end = read(187);
    expect(end.labels).toContain('1.072×   ·   3/3 RESCUED   ·   STEP-2 PASS   ·   0 WAIVERS');
    expect(end.lit).toBe(7);
    expect(read(10).labels).toMatch(/26B.*8 specialist lanes.*Always-on dense math/);
    expect(read(33).labels).toContain('DeepEP');
    expect(read(76).labels).toContain('Sliding-window attention');
    expect(read(83.5).labels).toContain('TapeSAC');
    expect(read(123).labels).toContain('between ticks');
    expect(read(143).lit).toBeGreaterThan(0);
    expect(read(148).labels).toContain('failed');
    expect(read(141).labels).toContain('Z3 SAT');
    expect(read(153).labels).toMatch(/add\.rn\.bf16.*mul\.rn\.bf16/);
    expect(read(166).labels).toContain('0.0 ULP');
    expect(read(42).labels).toContain('Phase Split');
    expect(read(50).labels).toContain('head_dim = 512');
    expect(read(66).labels).toContain('-41%');
    expect(read(92).labels).toMatch(/-14.1 GiB.*-16.5 GiB/);
    expect(read(98).labels).toMatch(/106.8 GiB.*109.7 GiB.*116.5 GiB/);
    expect(read(58).labels.match(/OUT OF MEMORY/g)).toHaveLength(3);
    expect(read(187)).toEqual(end);
  } finally {
    film.dispose();
  }
});

it('keeps all twelve bolt heads above the brass faces while meshed', () => {
  const film = setup();
  try {
    film.draw(153);
    const centers: number[] = [],
      boltBases: number[] = [];
    const matrix = new Matrix4();
    let cap = -Infinity;
    film.scene.traverseVisible((mesh) => {
      if (!(mesh instanceof InstancedMesh)) return;
      const geometry = mesh.geometry;
      geometry.computeBoundingBox();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const box = geometry.boundingBox!.clone().applyMatrix4(matrix);
        if (geometry.type === 'ExtrudeGeometry') {
          centers.push(matrix.elements[12]);
          cap = Math.max(cap, box.max.y);
        }
        if (geometry.type === 'CylinderGeometry' && Math.abs(matrix.elements[0] - 0.18) < 1e-6)
          boltBases.push(box.min.y);
      }
    });
    expect(centers).toHaveLength(2);
    expect(Math.abs(centers[1] - centers[0])).toBeCloseTo(2.64);
    expect(boltBases).toHaveLength(12);
    expect(Math.min(...boltBases)).toBeGreaterThan(cap);
  } finally {
    film.dispose();
  }
});
