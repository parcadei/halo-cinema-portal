import { Box3, Color, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Scene } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation09Cinema as tour } from '../foundation09';

it('keeps the recorded clause onsets in order and the final 1.2 seconds clear', () => {
  expect(tour.duration).toBe(86);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 22.88, 46.048, 70.272]);
  expect(
    tour.beats.map((b) => b.captions.map(([dt]) => Math.round((b.start + dt) * 1000))),
  ).toEqual([
    [0, 1840, 4000, 6800, 8840, 10240, 12680, 15120, 17600, 19600],
    [22880, 24080, 26960, 28240, 30120, 33240, 35280, 36760, 38600, 40880, 43440],
    [46048, 47440, 49600, 51840, 53680, 56000, 57760, 59120, 60320, 63360, 64720, 66240, 67760],
    [70272, 72200, 74240, 75800, 76680, 78800, 80880, 82040, 83280],
  ]);
  expect(JSON.stringify(tour)).not.toMatch(/[\u2013\u2014]/);
});

afterEach(() => vi.unstubAllGlobals());
function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        measureText: (s: string) => ({ width: s.length * 44 }),
        scale() {},
        beginPath() {},
        roundRect() {},
        fill() {},
        fillText(line: string) {
          expect(line).not.toMatch(/[\u2013\u2014]/);
        },
      }),
    }),
  });
  const scene = new Scene(),
    palette = createPalette(),
    old = (scene.background = new Color('white'));
  const film = tour.mount(scene, palette);
  return { scene, palette, old, ...film };
}

it('keeps every instance and label title-safe with a monotone dolly at 60 Hz', () => {
  const film = setup(),
    { rail } = tour;
  const camera = new PerspectiveCamera(24, 16 / 9, 0.2, 540),
    view = new Matrix4(),
    model = new Matrix4(),
    live = new Matrix4(),
    bounds = new Box3();
  let distance = Infinity,
    x = -Infinity,
    span = Infinity;
  try {
    for (let frame = 0; frame <= tour.duration * 60; frame++) {
      const t = frame / 60;
      film.draw(t);
      film.scene.updateMatrixWorld();
      camera.position.copy(rail.position(t));
      const focus = rail.lookAt(t),
        d = camera.position.distanceTo(focus),
        half = d * Math.tan((rail.fov(t) * Math.PI) / 360);
      if (d > distance + 1e-9 || half > span + 1e-9 || camera.position.x < x - 1e-9)
        throw Error('Rail reversal at ' + t);
      distance = d;
      x = camera.position.x;
      span = half;
      camera.fov = rail.fov(t);
      camera.updateProjectionMatrix();
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      if (frame && Math.abs(focus.x - rail.lookAt(t - 1 / 60).x) > 0.3)
        throw Error('Camera jump at ' + t);
      const bays = new Set<number>();
      const labels: Box3[] = [];
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      let solids = 0;
      film.scene.traverseVisible((mesh) => {
        if (!(mesh instanceof Mesh)) return;
        const instanced = mesh instanceof InstancedMesh;
        if (instanced) {
          if (mesh.count > mesh.instanceMatrix.count) throw Error('Batch overflow at ' + t);
          solids += mesh.count;
        }
        const bay = mesh.parent!;
        if (instanced && mesh.count) {
          if (bay.scale.x !== 1 || bay.scale.y !== 1 || bay.scale.z !== 1)
            throw Error('Distorted bay at ' + t);
          if (bay.name === 'NaN in transit') {
            if (bay.position.x !== focus.x) throw Error('Detached fault at ' + t);
          } else {
            if (bay.position.x % 16 !== 0) throw Error('Displaced bay at ' + t);
            bays.add(bay.position.x);
          }
        }
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < (instanced ? mesh.count : 1); i++) {
          if (instanced) mesh.getMatrixAt(i, model);
          else model.identity();
          model.premultiply(mesh.matrixWorld);
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(model);
          if (
            bounds.min.y < -1e-6 ||
            bounds.max.y >= 12 ||
            Math.max(-bounds.min.z, bounds.max.z) >= 16
          )
            throw Error('Outside atrium at ' + t + ' ' + mesh.name + ' ' + bounds.min.toArray());
          // Scenery leaves horizontally during a glide; check its width from its bay.
          if (instanced && Math.abs(focus.x - bay.position.x) > 0.21) {
            bounds.copy(mesh.geometry.boundingBox).applyMatrix4(live.multiplyMatrices(view, model));
            if (Math.max(-bounds.min.y, bounds.max.y) > 0.8)
              throw Error('Vertical clipping at ' + t);
            model.elements[12] += focus.x - bay.position.x;
          }
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(model.premultiply(view));
          const { min, max } = bounds;
          if (!(Math.max(-min.x, -min.y, max.x, max.y) <= 0.8 && min.z >= -1 && max.z <= 1))
            throw Error(
              'Unsafe at ' + t + ' ' + mesh.name + ' ' + min.toArray() + ' ' + max.toArray(),
            );
          if (!instanced) {
            if (mesh.material.depthTest || mesh.renderOrder !== 6 || bounds.min.y < -0.61)
              throw Error('Occluded label at ' + t + ' ' + mesh.name);
            bounds.min.z = -1;
            bounds.max.z = 1;
            if (labels.some((other) => other.intersectsBox(bounds)))
              throw Error('Overlapping label at ' + t + ' ' + mesh.name);
            labels.push(bounds.clone());
          }
        }
      });
      const station = focus.x / 16;
      if (
        !bays.has(Math.round(station) * 16) ||
        (Math.abs(station - Math.round(station)) > 0.1 && bays.size !== 2)
      )
        throw Error('Missing exhibit at ' + t);
      if (!solids) throw Error('Empty frame at ' + t);
    }
  } finally {
    film.dispose();
    film.palette.dispose();
  }
}, 20000);

it('restores daylight on seek and releases owned resources without disposing the shared palette', () => {
  const { scene, palette, old, draw, dispose } = setup();
  for (let i = 0; i <= 860; i++) draw(i / 10);
  expect((scene.background as Color).getHexString()).toBe('07090e');
  draw(0);
  expect(scene.background).toEqual(new Color('#f5f4f0'));
  const owned = new Set<{ dispose(): void }>();
  scene.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    owned.add(mesh.geometry);
    if (mesh instanceof InstancedMesh) owned.add(mesh);
    if (!Object.values(palette).includes(mesh.material)) {
      owned.add(mesh.material);
      if (mesh.material.map) owned.add(mesh.material.map);
    }
  });
  const spies = [...owned].map((r) => vi.spyOn(r, 'dispose'));
  const shared = vi.spyOn(palette.steel, 'dispose');
  dispose();
  expect(scene.background).toBe(old);
  expect(scene.children).toHaveLength(0);
  expect(spies.length).toBeGreaterThan(50);
  for (const spy of spies) expect(spy).toHaveBeenCalledOnce();
  expect(shared).not.toHaveBeenCalled();
  palette.dispose();
});
