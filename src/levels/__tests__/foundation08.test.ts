import {
  Box3,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Scene,
  type Material,
  type Texture,
  type BufferGeometry,
} from 'three';
import { expect, it, vi } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation08Cinema as tour } from '../foundation08';

it('uses the four Scribe chapters and exact clause onsets', () => {
  expect(tour.duration).toBe(84.8 + 1.2);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 25.36, 48.04, 69.32]);
  expect(JSON.stringify(tour)).not.toMatch(/[\u2013\u2014]/);
  const cues = tour.beats.flatMap((b) => {
    for (const [, term] of b.paragraph.matchAll(/\[([^\]]+)\]/g))
      expect(tour.glossary[term]).toBeTruthy();
    return b.captions.map(([dt]) => Math.round((b.start + dt) * 1000));
  });
  expect(cues).toEqual([
    0, 1360, 5000, 7280, 10560, 11600, 15120, 17560, 19760, 22240, 25360, 27920, 30080, 31640,
    32800, 34640, 35680, 38040, 39680, 41920, 43520, 45760, 48040, 49040, 51200, 53240, 55120,
    56800, 59440, 61200, 62640, 64080, 66080, 69320, 71040, 73440, 74360, 76000, 77040, 78480,
    79920, 82080, 83360,
  ]);
});

function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        measureText: (s: string) => ({ width: s.length * 40 }),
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
  return {
    scene,
    palette,
    draw: film.draw,
    dispose() {
      film.dispose();
      vi.unstubAllGlobals();
      expect(scene.children).toHaveLength(0);
      expect(scene.background).toBe(old);
    },
  };
}
it('holds all solids and labels inside 10% safe margins with no dolly reversal at 60 Hz', () => {
  const film = setup(),
    { rail } = tour;
  const camera = new PerspectiveCamera(rail.fov(0), 16 / 9, 0.2, 400);
  const view = new Matrix4(),
    instance = new Matrix4(),
    live = new Matrix4(),
    bounds = new Box3();
  let distance = 0;
  try {
    for (let frame = 0; frame <= tour.duration * 60; frame++) {
      const t = frame / 60;
      film.draw(t);
      film.scene.updateMatrixWorld();
      const eye = rail.position(t),
        focus = rail.lookAt(t);
      if (eye.distanceTo(focus) < distance - 1e-9) throw Error('Dolly reversal at ' + t);
      distance = eye.distanceTo(focus);
      if (rail.fov(t) !== 26) throw Error('FOV changed at ' + t);
      camera.position.copy(eye);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      if (frame && Math.abs(focus.x - rail.lookAt(t - 1 / 60).x) > 0.3)
        throw Error('Camera jump at ' + t);
      const bays = new Set<number>();
      const labels: Box3[] = [];
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      film.scene.traverseVisible((mesh) => {
        if (!(mesh instanceof Mesh)) return;
        const instanced = mesh instanceof InstancedMesh;
        if (instanced && mesh.count > mesh.instanceMatrix.count)
          throw Error('Batch overflow at ' + t);
        const bay = mesh.parent!;
        if (instanced && mesh.count) {
          if (bay.scale.x !== 1 || bay.scale.y !== 1 || bay.scale.z !== 1)
            throw Error('Distorted bay at ' + t);
          if (bay.position.x % 18 !== 0) throw Error('Displaced bay at ' + t);
          bays.add(bay.position.x);
        }
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < (instanced ? mesh.count : 1); i++) {
          if (instanced) mesh.getMatrixAt(i, instance);
          else instance.identity();
          instance.premultiply(mesh.matrixWorld);
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(instance);
          if (
            bounds.min.y < -1e-6 ||
            bounds.max.y >= 12 ||
            bounds.min.z <= -16 ||
            bounds.max.z >= 16
          )
            throw Error('Corridor at ' + t + ' ' + mesh.name + ' ' + bounds.min.toArray());
          // Scenery leaves horizontally during a glide; check its width from its bay.
          if (instanced && Math.abs(focus.x - bay.position.x) > 0.21) {
            bounds
              .copy(mesh.geometry.boundingBox)
              .applyMatrix4(live.multiplyMatrices(view, instance));
            if (Math.max(-bounds.min.y, bounds.max.y) > 0.58)
              throw Error('Vertical clipping at ' + t);
            instance.elements[12] += focus.x - bay.position.x;
          }
          instance.premultiply(view);
          const { min, max } = bounds.copy(mesh.geometry.boundingBox).applyMatrix4(instance);
          const limit = instanced ? 0.58 : 0.8;
          if (!(Math.max(-min.x, max.x) <= 0.8 && Math.max(-min.y, max.y) <= limit))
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
      const station = focus.x / 18;
      if (
        !bays.has(Math.round(station) * 18) ||
        (Math.abs(station - Math.round(station)) > 0.1 && bays.size !== 2)
      )
        throw Error('Missing exhibit at ' + t);
    }
  } finally {
    film.dispose();
    film.palette.dispose();
  }
}, 20000);

it('releases every owned batch, geometry, material and texture without disposing the palette', () => {
  const film = setup();
  for (let i = 0; i <= tour.duration * 4; i++) film.draw(i / 4);
  const owned = new Set<Material | Texture | BufferGeometry | InstancedMesh>();
  const shared = new Set(Object.values(film.palette));
  const paletteDisposed = vi.fn();
  for (const item of shared)
    if (typeof item !== 'function') item.addEventListener('dispose', paletteDisposed);
  film.scene.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    if (mesh instanceof InstancedMesh) owned.add(mesh);
    owned.add(mesh.geometry);
    if (!shared.has(mesh.material)) {
      owned.add(mesh.material);
      if (mesh.material.map) owned.add(mesh.material.map);
    }
    expect(mesh.name).not.toMatch(/[\u2013\u2014]/);
  });
  const spies = Array.from(owned, (item) => vi.spyOn(item, 'dispose'));
  film.dispose();
  expect(owned.size).toBeGreaterThan(0);
  for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  expect(paletteDisposed).not.toHaveBeenCalled();
  film.palette.dispose();
});

it('keeps all 128 experts in place during dispatch and combine, including after a seek', () => {
  const film = setup();
  function experts(t: number) {
    film.draw(t);
    const poses: number[] = [];
    film.scene.traverse((mesh) => {
      if (
        mesh instanceof InstancedMesh &&
        mesh.material === film.palette.brass &&
        mesh.geometry.type === 'RoundedBoxGeometry'
      ) {
        poses.push(...mesh.instanceMatrix.array.slice(0, mesh.count * 16));
      }
    });
    expect(poses).toHaveLength(128 * 16);
    return poses;
  }
  try {
    const parked = experts(25.36);
    expect(experts(35.44)).toEqual(parked);
    expect(experts(40.56)).toEqual(parked);
    film.draw(84.8);
    expect(experts(20.64)).toEqual(parked);
    expect(experts(16.32)).not.toEqual(parked);
    expect(experts(5)).not.toEqual(parked);
  } finally {
    film.dispose();
    film.palette.dispose();
  }
});
