import {
  Box3, Color, InstancedMesh, Material, Matrix4, Mesh, PerspectiveCamera, Scene,
} from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation05Cinema as tour } from '../foundation05';

const forbidden = /[\u2013\u2014]|\[pause\]|H-B-M|O-O-M|[VS]-ram/;
it('places four ordered chapters and clean captions on Scribe word boundaries', () => {
  expect(tour.duration).toBe(96.64);
  expect(tour.beats.map(b => b.start)).toEqual([0, 40.56, 56.24, 75.2]);
  expect(JSON.stringify([tour.title, tour.beats, tour.glossary])).not.toMatch(forbidden);
  const cues = tour.beats.flatMap((beat, i) => {
    for (const [, term] of beat.paragraph.matchAll(/\[([^\]]+)\]/g)) expect(tour.glossary[term]).toBeTruthy();
    return beat.captions.map(([offset]) => {
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(beat.start + offset).toBeLessThan(tour.beats[i + 1]?.start ?? tour.duration);
      return Math.round((beat.start + offset) * 1000);
    });
  });
  expect(cues).toEqual([
    0, 2560, 5720, 7080, 9280, 11360, 12800, 15760, 18120, 20000, 22520, 23760,
    26720, 29600, 32240, 34560, 36320, 37960, 40560, 41720, 44680, 46160, 47920,
    50000, 51360, 52880, 56240, 58400, 60360, 62680, 63920, 66240, 67920, 69320,
    71520, 72880, 75200, 76800, 78320, 79760, 83000, 84960, 87000, 88760,
    90040, 93360,
  ]);
});

afterEach(() => vi.unstubAllGlobals());
function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        measureText: (s: string) => ({ width: s.length * 41 }),
        scale() {}, fillText() {}, beginPath() {}, roundRect() {}, fill() {},
      }),
    }),
  });
  const scene = new Scene(), palette = createPalette();
  const old = scene.background = new Color('white');
  const film = tour.mount(scene, palette);
  return { scene, palette, old, film };
}

it('keeps every rendered instance and label in the corridor and 10% safe area at 60 Hz', () => {
  const { film, scene, palette } = setup();
  const { rail } = tour;
  const camera = new PerspectiveCamera(25.5, 16 / 9, 0.2, 400);
  const view = new Matrix4(),
    matrix = new Matrix4(),
    bounds = new Box3();
  let radius = Infinity,
    x = -Infinity,
    target = -Infinity;
  try {
    const live = new Box3();
    let lastEye = tour.rail.position(0);
    for (let frame = 0; frame <= Math.ceil(tour.duration * 60); frame++) {
      const t = Math.min(frame / 60, tour.duration);
      film.draw(t);
      scene.updateMatrixWorld();
      const eye = rail.position(t),
        focus = rail.lookAt(t);
      if (eye.x < x - 1e-9 || focus.x < target - 1e-9 || eye.distanceTo(focus) > radius + 1e-9)
        throw Error('Dolly reversal at ' + t);
      radius = eye.distanceTo(focus);
      x = eye.x;
      target = focus.x;
      camera.fov = rail.fov(t);
      camera.updateProjectionMatrix();
      camera.position.copy(eye);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      if (camera.position.distanceTo(lastEye) >= 1) throw Error('Camera jump at ' + t);
      lastEye.copy(camera.position);
      let inFrame = false;
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      scene.traverseVisible((mesh) => {
        if (
          mesh.type === 'Group' &&
          mesh.children.some((child) => child instanceof InstancedMesh) &&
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
        if (instanced && mesh.count > mesh.instanceMatrix.count)
          throw Error('Batch overflow at ' + t);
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
              (t > 29.6 && t < 30.56) ||
              (t > 39.76 && t < 40.56) ||
              (t > 55.44 && t < 56.24) ||
              (t > 74.4 && t < 75.2)
            )
              matrix.elements[12] += focus.x - bay;
          }
          const { min, max } = bounds
            .copy(mesh.geometry.boundingBox)
            .applyMatrix4(matrix.premultiply(view));
          if (!(Math.max(-min.x, -min.y, max.x, max.y) <= 0.8 && min.z >= -1 && max.z <= 1))
            throw Error(
              t +
                's: ' +
                mesh.name +
                mesh.geometry.type +
                ' ' +
                min.toArray() +
                ' / ' +
                max.toArray(),
            );
        }
      });
      if (!inFrame) throw Error('Empty handoff at ' + t);
    }
  } finally {
    film.dispose();
    palette.dispose();
  }
}, 20000);

it('rebuilds cues on seeks and releases all film resources but not the shared palette', () => {
  const { film, scene, palette, old } = setup();
  const read = (t: number) => {
    film.draw(t);
    const names: string[] = [];
    scene.traverseVisible(o => { if (o.name) names.push(o.name); });
    return names.join(' ');
  };
  for (let t = 0; t < tour.duration; t += 0.1) read(t);
  expect(read(93.68)).toContain('fits under 141 GB');
  expect(read(73.12)).toContain('OOM');
  expect((scene.background as Color).getHexString()).toBe('0d1118');
  expect(read(33.759)).not.toContain('SRAM');
  expect(read(33.76)).toContain('SRAM');
  expect(scene.background).toEqual(new Color('#f5f4f0'));
  const shared = new Set(Object.values(palette).filter(m => m instanceof Material));
  const owned = new Set<{ dispose(): void }>();
  scene.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    expect(mesh.name).not.toMatch(forbidden);
    if (mesh instanceof InstancedMesh) owned.add(mesh);
    owned.add(mesh.geometry);
    if (!shared.has(mesh.material)) owned.add(mesh.material);
    if (mesh.material.map) owned.add(mesh.material.map);
  });
  const released = [...owned].map(item => vi.spyOn(item, 'dispose'));
  const borrowed = [...shared].map(item => vi.spyOn(item, 'dispose'));
  film.dispose();
  expect(scene.background).toBe(old);
  expect(scene.children).toHaveLength(0);
  for (const spy of released) expect(spy).toHaveBeenCalledOnce();
  for (const spy of borrowed) expect(spy).not.toHaveBeenCalled();
  palette.dispose();
});
