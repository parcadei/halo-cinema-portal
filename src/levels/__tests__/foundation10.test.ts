import {
  Box3,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Scene,
  SpotLight,
} from 'three';
import { expect, it, vi } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation10Cinema as tour } from '../foundation10';

it('uses the four Scribe chapters and ordered clause onsets through the final hold', () => {
  expect(tour.duration).toBe(83.6 + 1.2);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 21.52, 51.44, 65.88]);
  expect(JSON.stringify([tour.title, tour.beats, tour.glossary])).not.toMatch(/[\u2013\u2014]/);
  const times = tour.beats.flatMap((b) =>
    b.captions.map(([dt]) => Math.round((b.start + dt) * 1000)),
  );
  expect(times).toEqual([
    0, 1960, 5120, 7840, 10240, 13520, 16480, 18040, 21520, 23120, 26320, 28240, 29760, 32520,
    35920, 37200, 39280, 41400, 44000, 47120, 48960, 51440, 55120, 56840, 58800, 60400, 61840,
    63480, 65880, 67280, 69760, 72320, 73960, 76160, 79280, 80640, 81760,
  ]);
});

function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({ measureText: (s: string) => ({ width: s.length * 43 }), fillText() {} }),
    }),
  });
  const scene = new Scene(),
    palette = createPalette(),
    old = (scene.background = new Color('white'));
  const film = tour.mount(scene, palette);
  return { scene, palette, old, film };
}

it('keeps every prop and plaque grounded and 10% title safe without reversing the dolly at 60 Hz', () => {
  const { scene, palette, film } = setup(),
    { rail } = tour;
  const camera = new PerspectiveCamera(26, 16 / 9, 0.2, 400),
    view = new Matrix4(),
    model = new Matrix4(),
    live = new Matrix4(),
    bounds = new Box3();
  let distance = 0,
    halfHeight = Infinity,
    fov = 26,
    worst = 0,
    detail = '';
  try {
    for (let frame = 0; frame <= tour.duration * 60; frame++) {
      const t = frame / 60;
      film.draw(t);
      scene.updateMatrixWorld();
      const eye = rail.position(t),
        focus = rail.lookAt(t);
      if (eye.distanceTo(focus) < distance - 1e-9 || rail.fov(t) > fov + 1e-9)
        throw Error('Dolly reversal at ' + t);
      distance = eye.distanceTo(focus);
      fov = rail.fov(t);
      const span = distance * Math.tan((fov * Math.PI) / 360);
      if (span > halfHeight + 1e-9) throw Error('Zoom reversal at ' + t);
      halfHeight = span;
      camera.position.copy(eye);
      camera.lookAt(focus);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      if (frame && Math.abs(focus.x - rail.lookAt(t - 1 / 60).x) > 0.3)
        throw Error('Camera jump at ' + t);
      const bays = new Set<number>();
      const labels: Box3[] = [];
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      scene.traverseVisible((mesh) => {
        if (!(mesh instanceof Mesh)) return;
        const instanced = mesh instanceof InstancedMesh;
        if (instanced && mesh.count > mesh.instanceMatrix.count) throw Error('Batch overflow');
        const bay = mesh.parent!;
        if (instanced && mesh.count) {
          if (bay.scale.x !== 1 || bay.scale.y !== 1 || bay.scale.z !== 1)
            throw Error('Distorted bay at ' + t);
          if (bay.position.x % 17 !== 0) throw Error('Displaced bay at ' + t);
          bays.add(bay.position.x);
        }
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < (instanced ? mesh.count : 1); i++) {
          if (instanced) mesh.getMatrixAt(i, model);
          else model.identity();
          model.premultiply(mesh.matrixWorld);
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(model);
          if (
            bounds.min.y < -1e-6 ||
            bounds.max.y >= 8 ||
            bounds.min.z <= -14 ||
            bounds.max.z >= 14
          )
            throw Error('Corridor at ' + t + ' ' + mesh.geometry.type + ' ' + bounds.min.toArray());
          // Scenery leaves horizontally during a glide; check its width from its bay.
          if (instanced && Math.abs(focus.x - bay.position.x) > 0.21) {
            bounds.copy(mesh.geometry.boundingBox).applyMatrix4(live.multiplyMatrices(view, model));
            if (Math.max(-bounds.min.y, bounds.max.y) > 0.8)
              throw Error('Vertical clipping at ' + t);
            model.elements[12] += focus.x - bay.position.x;
          }
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(model.premultiply(view));
          const edge = Math.max(-bounds.min.x, bounds.max.x, -bounds.min.y, bounds.max.y);
          if (edge > worst) {
            worst = edge;
            detail =
              t +
              ' ' +
              mesh.name +
              ' ' +
              mesh.geometry.type +
              ' ' +
              bounds.min.toArray() +
              ' ' +
              bounds.max.toArray();
          }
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
      const station = focus.x / 17;
      if (
        !bays.has(Math.round(station) * 17) ||
        (Math.abs(station - Math.round(station)) > 0.1 && bays.size !== 2)
      )
        throw Error('Missing exhibit at ' + t);
    }
    expect(worst, detail).toBeLessThanOrEqual(0.8);
  } finally {
    film.dispose();
    palette.dispose();
    vi.unstubAllGlobals();
  }
}, 20000);

it('releases owned resources, not the host palette, and restores the background', () => {
  const { scene, palette, film, old } = setup();
  try {
    for (let i = 0; i <= 848; i++) film.draw(i / 10);
    const owned = new Set<{ dispose(): void }>();
    scene.traverse((o) => {
      if (o instanceof SpotLight) owned.add(o);
      if (!(o instanceof Mesh)) return;
      expect(o.name).not.toMatch(/[\u2013\u2014]/);
      owned.add(o.geometry);
      if (o instanceof InstancedMesh) owned.add(o);
      if (!Object.values(palette).includes(o.material)) {
        owned.add(o.material);
        if (o.material.map) owned.add(o.material.map);
      }
    });
    expect(owned.size).toBeGreaterThan(50);
    const checks = Array.from(owned, (r) => vi.spyOn(r, 'dispose'));
    const shared = vi.spyOn(palette.steel, 'dispose');
    film.dispose();
    expect(scene.background).toBe(old);
    expect(scene.children).toHaveLength(0);
    for (const check of checks) expect(check).toHaveBeenCalledTimes(1);
    expect(shared).not.toHaveBeenCalled();
  } finally {
    palette.dispose();
    vi.unstubAllGlobals();
  }
});
