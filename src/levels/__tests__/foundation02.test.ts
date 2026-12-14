import { Box3, Color, InstancedMesh, Material, Matrix4, Mesh, PerspectiveCamera, Scene } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation02Cinema as tour } from '../foundation02';

it('follows the four Scribe chapters and clause onsets in milliseconds', () => {
  expect(tour.duration).toBe((78400 + 1200) / 1000);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 20.32, 42.6, 62.507]);
  expect(JSON.stringify([tour.title, tour.beats, tour.glossary])).not.toMatch(/[\u2013\u2014]/);
  const times: number[] = [];
  for (const beat of tour.beats) {
    for (const [, term] of beat.paragraph.matchAll(/\[([^\]]+)\]/g)) expect(tour.glossary[term]).toBeTruthy();
    for (const [offset, line] of beat.captions) {
      expect(line.length).toBeLessThanOrEqual(48);
      times.push(Math.round(1000 * (beat.start + offset)));
    }
  }
  expect(times).toEqual([
    0, 2560, 5600, 8160, 9600, 12000, 14960, 17240, 20320, 22960, 25440, 27280, 28960, 30760, 33000, 36680,
    38600, 42600, 45200, 47520, 49200, 51520, 53280, 54720, 57360, 59480, 62507, 65680, 67680, 69320, 71080,
    73120, 75760, 77040,
  ]);
});

afterEach(() => vi.unstubAllGlobals());
function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        measureText: (line: string) => ({ width: line.length * 35 }),
        scale() {},
        beginPath() {},
        roundRect() {},
        fill() {},
        fillText() {},
      }),
    }),
  });
  const scene = new Scene(),
    palette = createPalette(),
    old = (scene.background = new Color('white'));
  const film = tour.mount(scene, palette);
  return { scene, palette, old, ...film };
}

it('keeps the entire stage title-safe with a monotone dolly at 60 Hz', () => {
  const film = setup(),
    { rail } = tour;
  const camera = new PerspectiveCamera(rail.fov(0), 16 / 9, 0.2, 400);
  const view = new Matrix4(),
    matrix = new Matrix4(),
    bounds = new Box3();
  let last = 0;
  try {
    for (let frame = 0; frame <= tour.duration * 60; frame++) {
      const t = frame / 60,
        focus = rail.lookAt(t),
        eye = rail.position(t);
      if (eye.distanceTo(focus) < last - 1e-9 || rail.fov(t) !== camera.fov)
        throw Error('Zoom reversal at ' + t);
      last = eye.distanceTo(focus);
      camera.position.copy(eye);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      film.draw(t);
      film.scene.updateMatrixWorld();
      film.scene.traverseVisible((mesh) => {
        if (!(mesh instanceof Mesh)) return;
        const instanced = mesh instanceof InstancedMesh;
        if (
          !instanced &&
          (mesh.material.depthTest || mesh.material.depthWrite || mesh.renderOrder !== 6)
        )
          throw Error('Occludable label at ' + t + ': ' + mesh.name);
        if (instanced && mesh.count > mesh.instanceMatrix.count)
          throw Error('Instance overflow at ' + t);
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < (instanced ? mesh.count : 1); i++) {
          if (instanced) mesh.getMatrixAt(i, matrix);
          else matrix.identity();
          matrix.premultiply(mesh.matrixWorld);
          const { min, max } = bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
          const error = () =>
            Error([t, mesh.name, mesh.geometry.type, min.toArray(), max.toArray()].join(' '));
          if (min.y < -1e-6 || max.y >= 12 || min.z <= -16 || max.z >= 16) throw error();
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix.premultiply(view));
          if (!(Math.max(-min.x, -min.y, max.x, max.y) <= 0.8 && min.z >= -1 && max.z <= 1))
            throw error();
        }
      });
    }
  } finally {
    film.dispose();
    film.palette.dispose();
  }
}, 20000);

it('releases every owned geometry, instance, material and texture without disposing borrowed materials', () => {
  const film = setup();
  expect(film.scene.background).toEqual(new Color('#f5f4f0'));
  for (let frame = 0; frame <= tour.duration * 10; frame++) film.draw(frame / 10);
  const borrowed = new Set(Object.values(film.palette).filter((m) => m instanceof Material));
  const owned = new Set<{ dispose(): void }>();
  film.scene.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    expect(mesh.name).not.toMatch(/[\u2013\u2014]/);
    owned.add(mesh.geometry);
    if (mesh instanceof InstancedMesh) owned.add(mesh);
    if (!borrowed.has(mesh.material)) {
      owned.add(mesh.material);
      if (mesh.material.map) owned.add(mesh.material.map);
    }
  });
  const shared = [...borrowed].map((m) => vi.spyOn(m, 'dispose'));
  const spies = [...owned].map((item) => vi.spyOn(item, 'dispose'));
  film.dispose();
  expect(film.scene.children).toHaveLength(0);
  expect(film.scene.background).toBe(film.old);
  for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  for (const spy of shared) expect(spy).not.toHaveBeenCalled();
  film.palette.dispose();
});

it('rebuilds the word-cued readouts after backward and forward seeks', () => {
  const film = setup();
  function read(time: number) {
    film.draw(time);
    const labels: string[] = [];
    film.scene.traverseVisible((node) => {
      if (node.name) labels.push(node.name);
    });
    return labels;
  }
  try {
    expect(read(78.4)).toEqual(read(tour.duration));
    expect(read(62.507)).toContain('Chip memory');
    expect(read(62.506)).toContain('Order and distance recovered');
    expect(read(55.44)).toEqual(expect.arrayContaining(['0°', '+45°', '+90°']));
    expect(read(37.72)).toContain('1,073,741,824');
    film.draw(27.6);
    const weights = film.scene.children
      .filter((node) => node.visible && /^\d+%$/.test(node.name))
      .sort((a, b) => b.position.y - a.position.y || a.position.x - b.position.x)
      .map((node) => parseInt(node.name, 10));
    expect(weights).toHaveLength(16);
    expect(weights.slice(8, 12)).toEqual([4, 62, 10, 24]);
    for (let i = 0; i < 16; i += 4) expect(weights.slice(i, i + 4).reduce((a, b) => a + b, 0)).toBe(100);
    expect(read(16.56)).toEqual(expect.arrayContaining(['Query', 'Key', 'Value']));
    expect(read(0).filter((line) => line === 'bank')).toHaveLength(2);
    expect(read(78.4)).toContain('Whole-book reach');
  } finally {
    film.dispose();
    film.palette.dispose();
  }
});
