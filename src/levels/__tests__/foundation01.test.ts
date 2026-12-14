import {
  Box3,
  Color,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PointLight,
  Scene,
  Texture,
  type BufferGeometry,
} from 'three';
import { expect, it, vi, afterEach } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation01Cinema as tour } from '../foundation01';

it('follows the Scribe clause onsets and holds for 1.2 seconds', () => {
  expect(tour.duration).toBe(83.28 + 1.2);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 24.48, 46.96, 64.48]);
  expect(JSON.stringify([tour.title, tour.beats, tour.glossary])).not.toMatch(
    /[\u2013\u2014]|\[pause\]/,
  );
  const cues = tour.beats.flatMap((b) =>
    b.captions.map(([dt]) => Math.round((b.start + dt) * 1000)),
  );
  expect(cues).toEqual([
    0, 1960, 5120, 7720, 9240, 11160, 12880, 15400, 16240, 19360, 21360, 24480, 27120, 29520, 30640,
    32280, 33800, 35040, 37360, 40480, 43320, 46960, 48880, 50960, 53120, 54480, 56960, 58880,
    60720, 64480, 66480, 68200, 70640, 72720, 75120, 76960, 78720, 79800, 81680,
  ]);
  expect(cues.every((v, i) => !i || v > cues[i - 1])).toBe(true);
  for (const beat of tour.beats)
    for (const [, term] of beat.paragraph.matchAll(/\[([^\]]+)\]/g))
      expect(tour.glossary[term]).toBeTruthy();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        measureText: (s: string) => ({ width: s.length * 47 }),
        scale() {},
        fillText() {},
        beginPath() {},
        roundRect() {},
        fill() {},
        stroke() {},
      }),
    }),
  });
  const scene = new Scene(),
    palette = createPalette(),
    old = (scene.background = new Color('white'));
  return { scene, palette, old, ...tour.mount(scene, palette) };
}
it('holds all solids and labels inside 10% safe margins with no dolly reversal at 60 Hz', () => {
  const film = setup(),
    { rail } = tour;
  const camera = new PerspectiveCamera(rail.fov(0), 16 / 9, 0.2, 400);
  const view = new Matrix4(),
    instance = new Matrix4(),
    bounds = new Box3();
  let distance = 0,
    previous = rail.position(0);
  try {
    const live = new Box3();
    for (let frame = 0; frame <= Math.ceil(tour.duration * 60); frame++) {
      const t = Math.min(frame / 60, tour.duration);
      film.draw(t);
      film.scene.updateMatrixWorld();
      const eye = rail.position(t),
        focus = rail.lookAt(t);
      if (eye.distanceTo(focus) < distance - 1e-9) throw Error('Dolly reversal at ' + t);
      if (eye.x < previous.x - 1e-9 || eye.distanceTo(previous) >= 1)
        throw Error('Rail jump at ' + t);
      previous = eye;
      distance = eye.distanceTo(focus);
      camera.position.copy(eye);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      let inFrame = false;
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      film.scene.traverseVisible((mesh) => {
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
        if (!instanced && /[\u2013\u2014]/.test(mesh.name)) throw Error(mesh.name);
        if (instanced && mesh.count > mesh.instanceMatrix.count)
          throw Error('Batch overflow at ' + t);
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < (instanced ? mesh.count : 1); i++) {
          if (instanced) mesh.getMatrixAt(i, instance);
          else instance.identity();
          instance.premultiply(mesh.matrixWorld);
          const world = bounds.copy(mesh.geometry.boundingBox).applyMatrix4(instance);
          if (world.min.y < -1e-6 || world.max.y >= 12 || world.min.z <= -16 || world.max.z >= 16)
            throw Error('Corridor at ' + t + ' ' + mesh.name + ' ' + world.min.toArray());
          // Recenter only traveling solids; titles always use the live camera.
          if (instanced) {
            if (!inFrame) {
              live.copy(mesh.geometry.boundingBox).applyMatrix4(instance).applyMatrix4(view);
              inFrame =
                live.max.x > -0.8 && live.min.x < 0.8 && live.max.y > -0.8 && live.min.y < 0.8;
            }
            const bay = mesh.matrixWorld.elements[12];
            if (
              (t > 23.093 && t < 24.4) ||
              (t > 45.467 && t < 46.8) ||
              (t > 63.16 && t < 64.4) ||
              (t > 76.16 && t < 76.96)
            )
              instance.elements[12] += focus.x - bay;
          }
          instance.premultiply(view);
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
      if (!inFrame) throw Error('Empty handoff at ' + t);
    }
  } finally {
    film.dispose();
    film.palette.dispose();
  }
}, 20000);
it('releases only film resources and restores the atrium after seeking', () => {
  const { scene, draw, dispose, palette, old } = setup();
  expect(scene.background).toEqual(new Color('#f5f4f0'));
  const borrowed = new Set(Object.values(palette));
  const owned = new Set<BufferGeometry | Material | Texture | InstancedMesh | PointLight>();
  for (let t = 0; t <= tour.duration; t += 0.1) draw(t);
  scene.traverse((o) => {
    if (o instanceof PointLight || o instanceof InstancedMesh) owned.add(o);
    if (!(o instanceof Mesh)) return;
    owned.add(o.geometry);
    if (!borrowed.has(o.material)) owned.add(o.material);
    if (o.material.map) owned.add(o.material.map);
  });
  expect([...owned].filter((o) => o instanceof Texture).length).toBeGreaterThan(40);
  const spies = [...owned].map((o) => vi.spyOn(o, 'dispose'));
  const shared = Object.values(palette)
    .filter((m) => m instanceof Material)
    .map((m) => vi.spyOn(m, 'dispose'));
  dispose();
  expect(scene.background).toBe(old);
  expect(scene.children).toHaveLength(0);
  for (const spy of spies) expect(spy).toHaveBeenCalledOnce();
  for (const spy of shared) expect(spy).not.toHaveBeenCalled();
  palette.dispose();
});

it('reconstructs stamped IDs, clusters, weights and the locked loop on seeks', () => {
  const film = setup();
  function labelsAt(t: number) {
    film.draw(t);
    const lines: string[] = [];
    film.scene.traverseVisible((o) => {
      if (o.name) lines.push(o.name);
    });
    return lines.sort();
  }
  try {
    const end = labelsAt(tour.duration);
    expect(end).toContain('BILLIONS OF MULTIPLIES / SEC');
    expect(labelsAt(75.44)).toContain('WEIGHTS LOCKED');
    expect(labelsAt(57.6)).toEqual(expect.arrayContaining(['+1.42', '+0.15', '-0.88']));
    expect(labelsAt(42.16)).toEqual(
      expect.arrayContaining(['cat', 'kitten', 'dog', 'run', 'sprint', 'walk']),
    );
    for (const name of ['3 AXES SHOWN · 4,096+ DIRECTIONS', '+0.72', '-0.31', '+0.84']) {
      expect(film.scene.getObjectByName(name)).toMatchObject({
        visible: true,
        renderOrder: 6,
        material: { depthTest: false, depthWrite: false },
      });
    }
    expect(labelsAt(20.32)).toEqual(expect.arrayContaining(['348', '1842', '690']));
    expect(labelsAt(20.319)).not.toContain('348');
    expect(labelsAt(tour.duration)).toEqual(end);
  } finally {
    film.dispose();
    film.palette.dispose();
  }
});
