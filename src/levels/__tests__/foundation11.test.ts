import {
  Box3,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Scene,
  type BufferGeometry,
  type Material,
  type Texture,
} from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation11Cinema as tour } from '../foundation11';

it('tracks the four Scribe passages and all caption onsets in milliseconds', () => {
  expect(tour.duration).toBe(81.28);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 21.84, 46.64, 63.92]);
  expect(JSON.stringify(tour)).not.toMatch(/[\u2013\u2014]/);
  const times = tour.beats.flatMap((b) => {
    for (const [, term] of b.paragraph.matchAll(/\[([^\]]+)\]/g))
      expect(tour.glossary[term]).toBeTruthy();
    return b.captions.map(([offset, line]) => {
      expect(line.length).toBeLessThanOrEqual(48);
      return Math.round((b.start + offset) * 1000);
    });
  });
  expect(times).toEqual([
    0, 3280, 5840, 7760, 10400, 14280, 15960, 17480, 21840, 24840, 27440, 29760, 32080, 33760,
    35920, 36960, 40560, 43200, 46640, 48800, 50800, 53200, 55120, 57280, 58960, 61360, 63920,
    65960, 68000, 69840, 73320, 76560, 77840,
  ]);
});

afterEach(() => vi.unstubAllGlobals());
function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        measureText: (s: string) => ({ width: s.length * 43 }),
        scale() {},
        beginPath() {},
        roundRect() {},
        fill() {},
        fillText() {},
      }),
    }),
  });
  const scene = new Scene(),
    old = (scene.background = new Color('white')),
    palette = createPalette();
  const film = tour.mount(scene, palette);
  expect(scene.background.getHexString()).toBe('f5f4f0');
  return { scene, old, palette, ...film };
}

it('keeps all hardware and typography title-safe without reversing at 60 Hz', () => {
  const film = setup(),
    { rail } = tour,
    camera = new PerspectiveCamera(25.5, 16 / 9, 0.2, 400);
  const view = new Matrix4(),
    instance = new Matrix4(),
    live = new Matrix4(),
    bounds = new Box3();
  let distance = 0,
    lastX = -Infinity;
  try {
    for (let frame = 0; frame <= Math.ceil(tour.duration * 60); frame++) {
      const t = Math.min(frame / 60, tour.duration),
        eye = rail.position(t),
        focus = rail.lookAt(t);
      if (eye.x < lastX - 1e-9 || eye.distanceTo(focus) < distance - 1e-9 || rail.fov(t) !== 25.5)
        throw Error('Dolly reversal or lens change at ' + t);
      distance = eye.distanceTo(focus);
      lastX = eye.x;
      camera.position.copy(eye);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      if (frame && Math.abs(focus.x - rail.lookAt(t - 1 / 60).x) > 0.3)
        throw Error('Camera jump at ' + t);
      const bays = new Set<number>();
      const labels: Box3[] = [];
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      film.draw(t);
      film.scene.updateMatrixWorld();
      let count = 0;
      film.scene.traverseVisible((mesh) => {
        if (!(mesh instanceof Mesh)) return;
        const batch = mesh instanceof InstancedMesh;
        if (batch && mesh.count > mesh.instanceMatrix.count) throw Error('Overflow at ' + t);
        const bay = mesh.parent!;
        if (batch && mesh.count) {
          if (bay.scale.x !== 1 || bay.scale.y !== 1 || bay.scale.z !== 1)
            throw Error('Distorted bay at ' + t);
          if (bay.position.x % 14 !== 0) throw Error('Displaced bay at ' + t);
          bays.add(bay.position.x);
        }
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < (batch ? mesh.count : 1); i++) {
          count++;
          if (batch) mesh.getMatrixAt(i, instance);
          else instance.identity();
          instance.premultiply(mesh.matrixWorld);
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(instance);
          if (
            bounds.min.y < -0.00001 ||
            bounds.max.y >= 12 ||
            bounds.min.z <= -16 ||
            bounds.max.z >= 16
          )
            throw Error('Outside corridor at ' + t);
          // Scenery leaves horizontally during a glide; check its width from its bay.
          if (batch && Math.abs(focus.x - bay.position.x) > 0.21) {
            bounds
              .copy(mesh.geometry.boundingBox)
              .applyMatrix4(live.multiplyMatrices(view, instance));
            if (Math.max(-bounds.min.y, bounds.max.y) > 0.8)
              throw Error('Vertical clipping at ' + t);
            instance.elements[12] += focus.x - bay.position.x;
          }
          const { min, max } = bounds
            .copy(mesh.geometry.boundingBox)
            .applyMatrix4(instance.premultiply(view));
          if (!(Math.max(-min.x, -min.y, max.x, max.y) <= 0.8 && min.z >= -1 && max.z <= 1))
            throw Error([t, mesh.name, mesh.geometry.type, min.toArray(), max.toArray()].join(' '));
          if (!batch) {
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
      const station = focus.x / 14;
      if (
        !bays.has(Math.round(station) * 14) ||
        (Math.abs(station - Math.round(station)) > 0.1 && bays.size !== 2)
      )
        throw Error('Missing exhibit at ' + t);
      if (!count) throw Error('Empty station at ' + t);
    }
  } finally {
    film.dispose();
    film.palette.dispose();
  }
}, 20000);

it('releases all mounted resources once and leaves the borrowed palette intact', () => {
  const film = setup();
  for (let i = 0; i <= 813; i++) film.draw(i / 10);
  const owned = new Set<BufferGeometry | Material | Texture | InstancedMesh>();
  film.scene.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    owned.add(mesh.geometry);
    if (mesh instanceof InstancedMesh) owned.add(mesh);
    if (!Object.values(film.palette).includes(mesh.material)) {
      owned.add(mesh.material);
      owned.add(mesh.material.map);
      expect(mesh.name).not.toMatch(/[\u2013\u2014]/);
    }
  });
  expect(owned.size).toBeGreaterThan(20);
  const spies = [...owned].map((item) => vi.spyOn(item, 'dispose'));
  const borrowed = vi.spyOn(film.palette.steel, 'dispose');
  film.dispose();
  expect(film.scene.children).toHaveLength(0);
  expect(film.scene.background).toBe(film.old);
  expect(borrowed).not.toHaveBeenCalled();
  for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  film.palette.dispose();
});

it('reveals the narrated terms at their word onsets after out-of-order seeks', () => {
  const film = setup();
  function labels(t: number) {
    film.draw(t);
    const lines: string[] = [];
    film.scene.traverseVisible((mesh) => {
      if (mesh.name) lines.push(mesh.name);
    });
    return lines;
  }
  try {
    for (const [time, term] of [
      [76.56, 'Zero extra HBM trips'],
      [19.2, 'RMSNorm'],
      [61.52, 'Residual stream'],
      [38.4, 'SiLU gate'],
      [72.16, 'Main memory · HBM'],
      [44.72, 'SwiGLU'],
      [28.48, 'Feed-forward MLP'],
    ] as const) {
      expect(labels(time - 0.001)).not.toContain(term);
      expect(labels(time)).toContain(term);
    }
    expect(labels(81.28)).toEqual(labels(80.08));
  } finally {
    film.dispose();
    film.palette.dispose();
  }
});
