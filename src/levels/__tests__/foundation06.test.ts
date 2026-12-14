import { Box3, Color, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Scene } from 'three';
import { expect, it, vi, afterEach } from 'vitest';
import { createPalette } from '../../engine/materials';
import { foundation06Cinema as tour } from '../foundation06';

it('matches the four Scribe chapters and clause onsets in milliseconds', () => {
  expect(tour.duration).toBe(82.32);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 20, 44.56, 65.16]);
  expect(JSON.stringify(tour)).not.toMatch(/[\u2013\u2014]/);
  const cues = tour.beats.flatMap((b) => {
    for (const [, term] of b.paragraph.matchAll(/\[([^\]]+)\]/g))
      expect(tour.glossary[term]).toBeTruthy();
    return b.captions.map(([offset]) => Math.round(1000 * (offset + b.start)));
  });
  expect(cues).toEqual([
    0, 2920, 5200, 6400, 8160, 9760, 12960, 15280, 17520, 20000, 21680, 24680, 26800, 28560, 30240,
    31040, 33200, 34800, 35840, 38320, 39520, 41760, 44560, 46880, 49200, 51360, 52880, 55200,
    57640, 59000, 60400, 62080, 65160, 66800, 68320, 70560, 72640, 74440, 76000, 77280, 79440,
  ]);
});
afterEach(() => vi.unstubAllGlobals());
function setup() {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        measureText: (line: string) => ({ width: line.length * 43 }),
        scale() {},
        fillText() {},
        roundRect() {},
        fill() {},
      }),
    }),
  });
  const scene = new Scene(),
    palette = createPalette(),
    old = (scene.background = new Color('white'));
  return { scene, palette, old, ...tour.mount(scene, palette) };
}

it('keeps every instance and plaque title safe through every 60 Hz frame and handoff', () => {
  const { rail } = tour,
    film = setup(),
    camera = new PerspectiveCamera(25.5, 16 / 9, 0.2, 540);
  const view = new Matrix4(),
    matrix = new Matrix4(),
    bounds = new Box3();
  let distance = 0,
    x = -Infinity,
    z = Infinity,
    fov = Infinity,
    zoom = Infinity;
  try {
    const live = new Box3();
    let lastEye = tour.rail.position(0);
    for (let frame = 0; frame <= Math.ceil(tour.duration * 60); frame++) {
      const t = Math.min(frame / 60, tour.duration),
        eye = rail.position(t),
        target = rail.lookAt(t);
      const radius = eye.distanceTo(target),
        span = radius * Math.tan((rail.fov(t) * Math.PI) / 360);
      if (
        eye.x < x - 1e-9 ||
        eye.z > z + 1e-9 ||
        radius < distance - 1e-9 ||
        rail.fov(t) > fov + 1e-9 ||
        span > zoom + 1e-9
      )
        throw Error('Camera reversal at ' + t);
      x = eye.x;
      z = eye.z;
      distance = radius;
      fov = rail.fov(t);
      zoom = span;
      camera.position.copy(eye);
      camera.lookAt(target);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      if (camera.position.distanceTo(lastEye) >= 1) throw Error('Camera jump at ' + t);
      lastEye.copy(camera.position);
      let inFrame = false;
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      film.draw(t);
      film.scene.updateMatrixWorld();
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
            Math.max(-bounds.min.z, bounds.max.z) >= 16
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
            if ((t > 18.44 && t < 20) || (t > 43.16 && t < 44.56) || (t > 63.653 && t < 65.16))
              matrix.elements[12] += target.x - bay;
          }
          matrix.premultiply(view);
          const { min, max } = bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
          if (!(Math.max(-min.x, max.x, -min.y, max.y) <= 0.8))
            throw Error(t + ' ' + mesh.name + ' ' + min.toArray() + ' / ' + max.toArray());
        }
      });
      if (!inFrame) throw Error('Empty handoff at ' + t);
    }
  } finally {
    film.dispose();
    film.palette.dispose();
  }
}, 20000);

it('releases all owned batches, geometry, labels and maps without disposing the host palette', () => {
  const { scene, palette, draw, dispose, old } = setup();
  for (let frame = 0; frame <= tour.duration * 10; frame++) draw(frame / 10);
  const owned = new Set<{ dispose(): void }>();
  const shared = vi.spyOn(palette.steel, 'dispose');
  scene.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    owned.add(mesh.geometry);
    if (mesh instanceof InstancedMesh) owned.add(mesh);
    else {
      expect(mesh.name).not.toMatch(/[\u2013\u2014]/);
      owned.add(mesh.material);
      owned.add(mesh.material.map);
    }
  });
  const spies = [...owned].map((item) => vi.spyOn(item, 'dispose'));
  expect(scene.background).toEqual(new Color('#f5f4f0'));
  dispose();
  expect(scene.children).toHaveLength(0);
  expect(scene.background).toBe(old);
  expect(shared).not.toHaveBeenCalled();
  expect(spies.length).toBeGreaterThan(30);
  for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  palette.dispose();
});

it('rebuilds the shared launch and terminology at exact word boundaries after seeking', () => {
  const { scene, palette, draw, dispose } = setup();
  function sample(t: number) {
    draw(t);
    const labels: string[] = [];
    let pins = 0,
      beams = 0;
    scene.traverseVisible((mesh) => {
      if (mesh instanceof InstancedMesh) {
        if (mesh.material === palette.mint) pins += mesh.count;
        if (mesh.material === palette.strip) beams += mesh.count;
      } else if (mesh instanceof Mesh) labels.push(mesh.name);
    });
    return { labels, pins, beams };
  }
  try {
    expect(sample(16.24)).toMatchObject({ pins: 1024, beams: 1024 });
    expect(sample(16.239)).toMatchObject({ pins: 0, beams: 0 });
    for (const [at, line] of [
      [80.08, 'CUDA Graph · Direct GPU Replay'],
      [42.24, 'Grouped GEMM · One Sweep'],
      [57.92, 'SRAM'],
      [17.92, 'Kernel · Shared Across All Threads'],
      [51.76, 'HBM'],
      [33.52, 'Tensor Cores'],
      [62.64, 'Kernel Fusion · 1 Trip on SRAM'],
    ] as const) {
      expect(sample(at).labels).toContain(line);
      expect(sample(at - 0.001).labels).not.toContain(line);
    }
  } finally {
    dispose();
    palette.dispose();
  }
});
