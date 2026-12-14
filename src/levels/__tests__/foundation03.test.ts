import {
  Box3,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
} from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation03Cinema as tour } from '../foundation03';

it('matches the four chapters and Scribe clause onsets in milliseconds', () => {
  expect(tour.duration).toBeCloseTo(80.32, 8);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 18.08, 36.24, 53.92]);
  expect(JSON.stringify([tour.title, tour.beats, tour.glossary])).not.toMatch(/[\u2013\u2014]/);
  expect(
    tour.beats.map((b) => b.captions.map(([offset]) => Math.round((b.start + offset) * 1000))),
  ).toEqual([
    [0, 2400, 4000, 6920, 8760, 10800, 13920, 15200],
    [18080, 21360, 23240, 24800, 26400, 28240, 30400, 31840, 33520],
    [36240, 38160, 39200, 40320, 42160, 44720, 46160, 48000, 50160, 51680],
    [
      53920, 55520, 57520, 58800, 60640, 62560, 64560, 67600, 68640, 71040, 72880, 74720, 76000,
      77200,
    ],
  ]);
  for (const beat of tour.beats) {
    for (const [, term] of beat.paragraph.matchAll(/\[([^\]]+)\]/g))
      expect(tour.glossary[term]).toBeTruthy();
  }
});

afterEach(() => vi.unstubAllGlobals());
function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({ fillText() {}, roundRect() {}, fill() {} }),
    }),
  });
  const scene = new Scene(),
    palette = createPalette();
  const old = (scene.background = new Color('white'));
  const film = tour.mount(scene, palette);
  return { scene, palette, old, film };
}

it('keeps every visible instance and label title-safe during the forward dolly at 60 Hz', () => {
  const { scene, film, palette } = setup(),
    { rail } = tour;
  const camera = new PerspectiveCamera(25.5, 16 / 9, 0.2, 400);
  const view = new Matrix4(),
    matrix = new Matrix4(),
    bounds = new Box3();
  let distance = 0,
    lastX = -Infinity;
  try {
    const live = new Box3();
    let lastEye = tour.rail.position(0);
    for (let frame = 0; frame <= Math.ceil(tour.duration * 60); frame++) {
      const t = Math.min(frame / 60, tour.duration);
      film.draw(t);
      scene.updateMatrixWorld();
      const eye = rail.position(t),
        focus = rail.lookAt(t);
      if (eye.x < lastX - 1e-9 || eye.distanceTo(focus) < distance - 1e-9)
        throw Error('Reversal at ' + t);
      distance = eye.distanceTo(focus);
      lastX = eye.x;
      camera.position.copy(eye);
      camera.lookAt(focus);
      camera.fov = rail.fov(t);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      if (camera.position.distanceTo(lastEye) >= 1) throw Error('Camera jump at ' + t);
      lastEye.copy(camera.position);
      let inFrame = false;
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      scene.traverseVisible((mesh) => {
        if (
          mesh.type === 'Group' &&
          (mesh.scale.x !== 1 || mesh.scale.y !== 1 || mesh.scale.z !== 1)
        )
          throw Error('Non-rigid station at ' + t);
        if (!(mesh instanceof Mesh)) return;
        const instanced = mesh instanceof InstancedMesh;
        if (
          !instanced &&
          (mesh.material.depthTest || mesh.material.depthWrite || mesh.renderOrder !== 6)
        )
          throw Error('Occludable label at ' + t + ': ' + mesh.name);
        if (instanced && mesh.count > mesh.instanceMatrix.count) throw Error('Batch overflow');
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < (instanced ? mesh.count : 1); i++) {
          if (instanced) mesh.getMatrixAt(i, matrix);
          else matrix.identity();
          matrix.premultiply(mesh.matrixWorld);
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
          if (
            bounds.min.y < -1e-6 ||
            bounds.max.y >= 12 ||
            bounds.min.z <= -16 ||
            bounds.max.z >= 16
          )
            throw Error('Outside corridor at ' + t);
          // Recenter only traveling solids; titles always use the live camera.
          if (instanced) {
            if (!inFrame) {
              live.copy(mesh.geometry.boundingBox).applyMatrix4(matrix).applyMatrix4(view);
              inFrame =
                live.max.x > -0.8 && live.min.x < 0.8 && live.max.y > -0.8 && live.min.y < 0.8;
            }
            const bay = mesh.matrixWorld.elements[12];
            if (
              (t > 17.227 && t < 18.08) ||
              (t > 34.907 && t < 36.24) ||
              (t > 48 && t < 50.16) ||
              (t > 53.84 && t < 54.8)
            )
              matrix.elements[12] += focus.x - bay;
          }
          const { min, max } = bounds
            .copy(mesh.geometry.boundingBox)
            .applyMatrix4(matrix.premultiply(view));
          if (!(Math.max(-min.x, max.x, -min.y, max.y) <= 0.8 && min.z >= -1 && max.z <= 1))
            throw Error([t, mesh.name, mesh.geometry.type, min.toArray(), max.toArray()].join(' '));
        }
      });
      if (!inFrame) throw Error('Empty handoff at ' + t);
    }
  } finally {
    film.dispose();
    palette.dispose();
  }
}, 20000);

it('rebuilds the machines on seeks and releases only film-owned resources', () => {
  const { scene, palette, old, film } = setup();
  const borrowed = vi.spyOn(palette.steel, 'dispose');
  function read(t: number) {
    film.draw(t);
    const names: string[] = [];
    scene.traverseVisible((m) => {
      if (m.name) names.push(m.name);
    });
    return names.join(' ');
  }
  const end = read(80);
  expect(end).toContain('Final loss   3.91');
  expect(read(17)).toContain('Logits');
  expect(read(17.65)).toBe('');
  expect(read(18.08)).toContain('sun');
  expect(read(26)).toContain('0.045');
  expect(read(34.5)).toContain('100.0%');
  expect(read(44)).toContain('Loss  0.14');
  expect(read(47)).toContain('Loss  3.91');
  expect(read(52.5)).toContain('Cross-entropy');
  expect(read(70)).toContain('GPU memory overflow');
  expect(read(76.5)).toContain('Tile');
  expect(read(80)).toBe(end);
  const owned = new Set<{ dispose(): void }>();
  scene.traverse((m) => {
    if (!(m instanceof Mesh)) return;
    owned.add(m.geometry);
    if (m instanceof InstancedMesh) owned.add(m);
    else if (m.material instanceof MeshBasicMaterial && m.material.map) {
      expect(m.name).not.toMatch(/[\u2013\u2014]/);
      owned.add(m.material);
      owned.add(m.material.map);
    }
  });
  const calls = Array.from(owned, (resource) => vi.spyOn(resource, 'dispose'));
  film.dispose();
  expect(scene.background).toBe(old);
  expect(scene.children).toHaveLength(0);
  expect(borrowed).not.toHaveBeenCalled();
  for (const call of calls) expect(call).toHaveBeenCalledTimes(1);
  palette.dispose();
});
