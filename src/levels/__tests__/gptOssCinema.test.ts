import { expect, it } from 'vitest';
import {
  AdditiveBlending,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
} from 'three';
import { Timeline } from '../../engine/cinema';
import { createPalette } from '../../engine/materials';
import { gptOssCinema as tour } from '../gptOssCinema';

it('uses the seven spoken chapters and absolute Scribe caption starts', () => {
  expect(tour).toMatchObject({
    id: 'opt-gpt-oss',
    track: 6,
    duration: 143,
    audio: {
      voiceover: '/audio/opt-gpt-oss-vo.mp3',
      music: '/audio/gpt-oss-score.mp3',
      musicVolume: 0.16,
    },
  });
  const starts = [
    [106, 3306, 6506, 9279, 10946, 14586, 17306, 19146],
    [21746, 23866, 26106, 28706, 30866, 33226, 35226, 39146, 41546],
    [43359, 45066, 47666, 49706, 52946, 56506, 58026, 60266, 62426],
    [64348, 66588, 69188, 71628, 75068, 76988, 79708, 81348, 83228, 85308],
    [88188, 90068, 91868, 94748, 96988, 98868, 101668, 103948, 106108, 109508],
    [111921, 114108, 116428, 119068, 120828, 124268],
    [125948, 128668, 131708, 136348, 139068, 140908],
  ];
  expect(tour.beats.map((b) => b.start)).toEqual([
    0, 21.746, 43.359, 64.348, 88.188, 111.921, 125.948,
  ]);
  const timeline = new Timeline(tour);
  tour.beats.forEach(({ start, captions }, i) => {
    expect(captions.map(([offset]) => Math.round((start + offset) * 1000))).toEqual(starts[i]);
    timeline.jumpToBeat(i);
    expect(timeline.beatIndex).toBe(i);
    for (const [offset, line] of captions) {
      timeline.seek(start + offset - 0.001);
      expect(timeline.caption).not.toBe(line);
      timeline.seek(start + offset + 0.00001);
      expect(timeline.caption).toBe(line);
    }
  });
  expect(JSON.stringify(tour.beats)).not.toContain('\u2014');
});

it('keeps the shot continuous and every mechanism inside title safe at 60 Hz', () => {
  const scene = new Scene(),
    palette = createPalette(),
    film = tour.mount(scene, palette);
  const camera = new PerspectiveCamera(32, 16 / 9, 0.2, 400);
  const { rail } = tour;
  const previous = rail.position(0),
    clip = new Matrix4(),
    local = new Matrix4(),
    model = new Matrix4(),
    corner = new Vector3();
  let maxStep = 0,
    vertical = 0,
    extent = 0,
    previousFov = 32,
    maxBatch = 0;
  for (let frame = 0; frame <= 143 * 60; frame++) {
    const t = frame / 60;
    film.draw(t);
    scene.updateMatrixWorld();
    camera.position.copy(rail.position(t));
    camera.lookAt(rail.lookAt(t));
    camera.fov = rail.fov(t);
    if (camera.fov > previousFov + 1e-9) throw Error('Zoom reversal at ' + t);
    previousFov = camera.fov;
    maxStep = Math.max(maxStep, previous.distanceTo(camera.position));
    previous.copy(camera.position);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    scene.traverseVisible((mesh) => {
      if (!(mesh instanceof InstancedMesh) || mesh.material instanceof MeshBasicMaterial) return;
      maxBatch = Math.max(maxBatch, mesh.count);
      if (mesh.material.blending === AdditiveBlending) throw Error('Additive halo');
      const g = mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, local);
        model.multiplyMatrices(mesh.matrixWorld, local).premultiply(clip);
        for (let k = 0; k < 8; k++) {
          corner
            .set(k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z)
            .applyMatrix4(model);
          vertical = Math.max(vertical, Math.abs(corner.y));
          extent = Math.max(extent, Math.abs(corner.x), Math.abs(corner.y));
        }
      }
    });
  }
  expect(maxBatch).toBeLessThanOrEqual(512);
  expect(maxStep).toBeLessThan(0.22);
  expect(extent).toBeLessThanOrEqual(0.8);
  expect(vertical).toBeLessThan(0.58);
  film.dispose();
  palette.dispose();
  expect(scene.children).toHaveLength(0);
  expect(scene.background).toBeNull();
}, 20000);

it('lights the 42 physical parity lenses in order, including after a backward seek', () => {
  const scene = new Scene(),
    palette = createPalette(),
    film = tour.mount(scene, palette);
  function lit(t: number) {
    film.draw(t);
    let count = 0;
    scene.traverseVisible((mesh) => {
      if (
        mesh instanceof InstancedMesh &&
        mesh.geometry instanceof SphereGeometry &&
        mesh.material instanceof MeshStandardMaterial &&
        mesh.material.emissiveIntensity > 1
      )
        count += mesh.count;
    });
    return count;
  }
  expect(lit(122.348)).toBe(42);
  expect(lit(119.548)).toBe(0);
  expect(lit(121.268)).toBeGreaterThan(0);
  expect(lit(121.268)).toBeLessThan(42);
  expect(lit(125)).toBe(42);
  film.dispose();
  palette.dispose();
});
