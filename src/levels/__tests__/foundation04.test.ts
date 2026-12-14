import {
  Box3,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Scene,
  type Material,
  type BufferGeometry,
  type Texture,
} from 'three';
import { expect, it, vi, afterEach } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation04Cinema as tour } from '../foundation04';

it('uses the recorded clause starts and a 1.2 second tail', () => {
  expect(tour.duration).toBeCloseTo(79.12 + 1.2, 8);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 22.64, 39.76, 61.728]);
  const cues = tour.beats.flatMap((b) =>
    b.captions.map(([offset]) => Math.round((b.start + offset) * 1000)),
  );
  expect(cues).toEqual([
    0, 1760, 2880, 4240, 6400, 8880, 10080, 11760, 12720, 14000, 15680, 17040, 18480, 19760, 22640,
    24440, 26080, 27840, 29360, 31200, 32800, 35240, 36320, 37520, 39760, 41520, 43040, 44640,
    45880, 47840, 50000, 51160, 52880, 54080, 56680, 58080, 59280, 61728, 63000, 64320, 65840,
    67600, 68880, 70680, 71840, 73280, 74320, 75480, 77360,
  ]);
  expect(JSON.stringify(tour)).not.toMatch(/[\u2013\u2014]|\[pause\]/);
  for (const beat of tour.beats) {
    expect(beat.dark).toBe(false);
    for (const [, term] of beat.paragraph.matchAll(/\[([^\]]+)\]/g))
      expect(tour.glossary[term]).toBeTruthy();
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
});
function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        measureText: (s: string) => ({ width: s.length * 80 }),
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
  return { scene, palette, old, film };
}

it('keeps every instance and label title-safe, grounded and moving on a one-way dolly at 60 Hz', () => {
  const { scene, palette, film } = setup();
  const camera = new PerspectiveCamera(26, 16 / 9, 0.2, 540);
  const view = new Matrix4(),
    pose = new Matrix4(),
    bounds = new Box3();
  let distance = 0,
    depth = 0;
  try {
    const live = new Box3();
    let lastEye = tour.rail.position(0);
    for (let frame = 0; frame <= Math.ceil(tour.duration * 60); frame++) {
      const t = Math.min(frame / 60, tour.duration);
      film.draw(t);
      scene.updateMatrixWorld();
      camera.position.copy(tour.rail.position(t));
      const focus = tour.rail.lookAt(t);
      camera.lookAt(focus);
      camera.fov = tour.rail.fov(t);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const radius = camera.position.distanceTo(focus);
      if (radius < distance - 1e-9 || camera.position.z < depth - 1e-9)
        throw Error('Dolly reversal at ' + t);
      distance = radius;
      depth = camera.position.z;
      if (camera.position.distanceTo(lastEye) >= 1) throw Error('Camera jump at ' + t);
      lastEye.copy(camera.position);
      let inFrame = false;
      let glassFront = -Infinity,
        mechanismBack = Infinity,
        discs = 0,
        wheels = 0;
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      scene.traverseVisible((mesh) => {
        if (
          mesh.type === 'Group' &&
          (mesh.scale.x !== 1 || mesh.scale.y !== 1 || mesh.scale.z !== 1)
        )
          throw Error('Non-rigid station at ' + t);
        if (!(mesh instanceof Mesh)) return;
        const batched = mesh instanceof InstancedMesh;
        if (
          !batched &&
          (mesh.material.depthTest || mesh.material.depthWrite || mesh.renderOrder !== 6)
        )
          throw Error('Occludable label at ' + t + ': ' + mesh.name);
        if (batched && mesh.count > mesh.instanceMatrix.count) throw Error('Overflow at ' + t);
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < (batched ? mesh.count : 1); i++) {
          if (batched) mesh.getMatrixAt(i, pose);
          else pose.identity();
          pose.premultiply(mesh.matrixWorld);
          const { min, max } = bounds.copy(mesh.geometry.boundingBox).applyMatrix4(pose);
          if (!(min.y >= -1e-6 && max.y < 12 && min.z > -16 && max.z < 16))
            throw Error('Corridor at ' + t + ' ' + min.toArray());
          if (batched && mesh.material === palette.glass) glassFront = Math.max(glassFront, max.z);
          if (
            batched &&
            mesh.geometry.type === 'CylinderGeometry' &&
            mesh.material === palette.aluminum &&
            max.y - min.y > 0.5
          ) {
            discs++;
            mechanismBack = Math.min(mechanismBack, min.z);
          }
          if (
            batched &&
            mesh.geometry.type === 'TorusGeometry' &&
            mesh.material === palette.brass &&
            max.x - min.x > 1.6
          ) {
            wheels++;
            mechanismBack = Math.min(mechanismBack, min.z);
          }
          // Recenter only traveling solids; titles always use the live camera.
          if (batched) {
            if (!inFrame) {
              live.copy(mesh.geometry.boundingBox).applyMatrix4(pose).applyMatrix4(view);
              inFrame =
                live.max.x > -0.8 && live.min.x < 0.8 && live.max.y > -0.8 && live.min.y < 0.8;
            }
            const bay = mesh.matrixWorld.elements[12];
            if (
              (t > 61.728 && t < 64.32) ||
              (t > 39.76 && t < 40.96 && bay < 0) ||
              (t > 73.28 && t < 74.32 && bay > 32)
            )
              pose.elements[12] += focus.x - bay;
          }
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(pose.premultiply(view));
          if (!(Math.max(-min.x, -min.y, max.x, max.y) <= 0.8 && min.z > -1 && max.z < 1))
            throw Error(t + ' ' + mesh.geometry.type + ' ' + min.toArray() + ' ' + max.toArray());
        }
      });
      if (
        t > 39.76 &&
        t < 64.32 &&
        (wheels !== 1 || discs !== 9 || !Number.isFinite(glassFront) || mechanismBack <= glassFront)
      )
        throw Error('Missing or intersecting optimizer at ' + t);
      if (!inFrame) throw Error('Empty handoff at ' + t);
    }
  } finally {
    film.dispose();
    palette.dispose();
  }
});

it('restores the scene and releases each owned resource without disposing shared materials', () => {
  const { scene, palette, film, old } = setup();
  expect(scene.background).toEqual(new Color('#f5f4f0'));
  for (let t = 0; t < tour.duration; t += 0.1) film.draw(t);
  const owned = new Set<BufferGeometry | Material | Texture | InstancedMesh>();
  scene.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    owned.add(mesh.geometry);
    if (mesh instanceof InstancedMesh) owned.add(mesh);
    if (!Object.values(palette).includes(mesh.material)) {
      owned.add(mesh.material);
      if (mesh.material.map) owned.add(mesh.material.map);
    }
  });
  const shared = vi.spyOn(palette.brass, 'dispose');
  const disposals = Array.from(owned, (resource) => vi.spyOn(resource, 'dispose'));
  film.dispose();
  expect(scene.background).toBe(old);
  expect(scene.children).toHaveLength(0);
  expect(shared).not.toHaveBeenCalled();
  expect(disposals.length).toBeGreaterThan(0);
  for (const dispose of disposals) expect(dispose).toHaveBeenCalledTimes(1);
  palette.dispose();
});
