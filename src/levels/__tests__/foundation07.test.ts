import { Box3, Color, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Scene } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation07Cinema as tour } from '../foundation07';

it('matches Scribe clause onsets and the final word plus hold', () => {
  expect(tour.duration).toBeCloseTo(84.08, 8);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 24.88, 55.504, 69.12]);
  const times: number[] = [];
  for (const beat of tour.beats) {
    for (const [offset, line] of beat.captions) {
      expect(line.length).toBeLessThanOrEqual(46);
      times.push(Math.round((beat.start + offset) * 1000));
    }
  }
  expect(times).toEqual([
    0, 2240, 4880, 6880, 9280, 11680, 13600, 15920, 17680, 20640, 24880, 28200, 30280, 31440, 33680,
    36880, 39840, 41680, 43440, 46000, 48880, 51600, 55504, 57160, 58720, 61360, 63760, 66160,
    69120, 71840, 74560, 76160, 77920, 80880,
  ]);
  expect(JSON.stringify(tour)).not.toMatch(/[\u2013\u2014]/);
});

afterEach(() => vi.unstubAllGlobals());
function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        measureText: (s: string) => ({ width: s.length * 44 }),
        fillText() {},
        scale() {},
        roundRect() {},
        fill() {},
      }),
    }),
  });
  const scene = new Scene(),
    old = (scene.background = new Color('white')),
    p = createPalette();
  const film = tour.mount(scene, p);
  return { scene, old, p, film };
}

it('keeps every prop and label title-safe through the 60 Hz dolly', () => {
  const { scene, film, p } = setup(),
    { rail } = tour;
  const camera = new PerspectiveCamera(25.5, 16 / 9, 0.2, 400);
  const view = new Matrix4(),
    matrix = new Matrix4(),
    live = new Matrix4(),
    bounds = new Box3();
  let lastX = -Infinity,
    lastDistance = Infinity;
  try {
    for (let frame = 0; frame <= Math.ceil(tour.duration * 60); frame++) {
      const t = Math.min(frame / 60, tour.duration);
      film.draw(t);
      scene.updateMatrixWorld();
      const eye = rail.position(t),
        focus = rail.lookAt(t),
        distance = eye.distanceTo(focus);
      if (eye.x < lastX - 1e-9 || distance > lastDistance + 1e-9)
        throw Error('Dolly reversal at ' + t);
      lastX = eye.x;
      lastDistance = distance;
      camera.position.copy(eye);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      if (frame && Math.abs(focus.x - rail.lookAt(t - 1 / 60).x) > 0.3)
        throw Error('Camera jump at ' + t);
      const bays = new Set<number>();
      const labels: Box3[] = [];
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      scene.traverseVisible((mesh) => {
        if (!(mesh instanceof Mesh)) return;
        const instanced = mesh instanceof InstancedMesh;
        if (instanced && mesh.count > mesh.instanceMatrix.count)
          throw Error('Batch overflow at ' + t);
        const bay = mesh.parent!;
        if (instanced && mesh.count) {
          if (bay.scale.x !== 1 || bay.scale.y !== 1 || bay.scale.z !== 1)
            throw Error('Distorted bay at ' + t);
          if (bay.position.x % 16 !== 0) throw Error('Displaced bay at ' + t);
          bays.add(bay.position.x);
        }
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
            throw Error(
              'Outside corridor at ' +
                t +
                ' ' +
                mesh.name +
                ' ' +
                bounds.min.toArray() +
                ' ' +
                bounds.max.toArray(),
            );
          // Scenery leaves horizontally during a glide; check its width from its bay.
          if (instanced && Math.abs(focus.x - bay.position.x) > 0.21) {
            bounds
              .copy(mesh.geometry.boundingBox)
              .applyMatrix4(live.multiplyMatrices(view, matrix));
            if (Math.max(-bounds.min.y, bounds.max.y) > 0.8)
              throw Error('Vertical clipping at ' + t);
            matrix.elements[12] += focus.x - bay.position.x;
          }
          const { min, max } = bounds
            .copy(mesh.geometry.boundingBox)
            .applyMatrix4(matrix.premultiply(view));
          if (!(Math.max(-min.x, -min.y, max.x, max.y) <= 0.8))
            throw Error(t + ' ' + mesh.name + ' ' + min.toArray() + ' ' + max.toArray());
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
    }
  } finally {
    film.dispose();
    p.dispose();
  }
}, 20000);

it('releases instance buffers, geometry and label resources but not the host palette', () => {
  const { scene, film, p, old } = setup();
  expect(scene.background).toEqual(new Color('#f5f4f0'));
  for (const t of [83, 76, 64, 48, 39, 34, 23, 5]) film.draw(t);
  const borrowed = vi.spyOn(p.steel, 'dispose');
  const owned = new Set<{ dispose(): void }>();
  scene.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    owned.add(obj.geometry);
    if (obj instanceof InstancedMesh) owned.add(obj);
    else {
      expect(obj.name).not.toMatch(/[\u2013\u2014]/);
      owned.add(obj.material);
      owned.add(obj.material.map);
    }
  });
  expect(owned.size).toBeGreaterThan(20);
  const spies = [...owned].map((item) => vi.spyOn(item, 'dispose'));
  film.dispose();
  expect(scene.children).toHaveLength(0);
  expect(scene.background).toBe(old);
  for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  expect(borrowed).not.toHaveBeenCalled();
  p.dispose();
});

it('reconstructs sparse selection and the overloaded queue on seeks', () => {
  const { scene, film, p } = setup();
  function count(t: number, material: typeof p.emerald | typeof p.redGlass, geometry: string) {
    film.draw(t);
    let total = 0;
    scene.traverseVisible((mesh) => {
      if (
        mesh instanceof InstancedMesh &&
        mesh.material === material &&
        mesh.geometry.type === geometry
      )
        total += mesh.count;
    });
    return total;
  }
  try {
    expect(
      count(64.32, p.redGlass, 'SphereGeometry') + count(64.32, p.terracotta, 'SphereGeometry'),
    ).toBe(18);
    expect(count(45.92, p.emerald, 'BoxGeometry')).toBe(8);
    expect(count(41.12, p.emerald, 'BoxGeometry')).toBe(0);
    expect(count(57.76, p.pearl, 'SphereGeometry')).toBe(24);
    expect(count(48.04, p.emerald, 'BoxGeometry')).toBe(8);
  } finally {
    film.dispose();
    p.dispose();
  }
});
