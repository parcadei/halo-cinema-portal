import { expect, it } from 'vitest';
import { Color, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Scene, Vector3 } from 'three';
import { Timeline } from '../../engine/cinema';
import { createPalette } from '../../engine/materials';
import { verifierCinema as tour } from '../verifierCinema';

it('aligns every clause to the Track 08 Scribe word onsets, including the second take', () => {
  expect(tour).toMatchObject({
    id: 'halo-ptx-verifier',
    track: 8,
    duration: 151,
    audio: {
      voiceover: '/audio/halo-ptx-verifier-vo.mp3',
      music: '/audio/verifier-score.mp3',
      musicVolume: 0.16,
    },
  });
  expect(tour.beats.map((b) => b.start)).toEqual([
    0, 27.386, 44.293, 72.1, 98.953, 121.993, 140.966,
  ]);
  expect(tour.beats.map((b) => b.captions.map(([s]) => Math.round(1000 * (s + b.start))))).toEqual([
    [106, 2426, 4106, 6186, 9386, 11786, 14186, 15946, 18306, 20706, 23426, 25826],
    [27466, 29866, 31946, 33546, 35626, 37546, 40146, 41626],
    [44346, 46586, 48746, 50586, 53973, 55386, 57146, 59546, 61946, 64826, 67146, 69306],
    [72206, 74206, 76126, 78846, 80446, 82846, 84446, 87006, 88446, 90646, 92606, 94126, 96366],
    [99006, 102166, 104566, 106246, 107726, 110526, 112486, 115646, 117526, 119886],
    [122046, 123686, 126126, 128606, 130526, 132526, 135006, 136846, 138366],
    [141006, 143726, 145766, 147886],
  ]);
  const timeline = new Timeline(tour);
  for (const [i, b] of tour.beats.entries()) {
    timeline.jumpToBeat(i);
    expect(timeline.caption).toBe('');
    for (const [offset, text] of b.captions) {
      timeline.seek(b.start + offset + 0.0001);
      expect(timeline.caption).toBe(text);
      expect(text).not.toContain('\u2014');
    }
    for (const [, term] of b.paragraph.matchAll(/\[([^\]]+)\]/g))
      expect(tour.glossary[term]).toBeTruthy();
  }
});

it('holds every visible label inside 10% safe margins without reversing the dolly at 60 Hz', () => {
  const scene = new Scene(),
    palette = createPalette(),
    level = tour.mount(scene, palette);
  const camera = new PerspectiveCamera(32, 16 / 9, 0.2, 400),
    v = new Vector3();
  let distance = Infinity,
    edge = 0;
  const instance = new Matrix4(),
    clip = new Matrix4();
  for (let frame = 0; frame <= 151 * 60; frame++) {
    const t = frame / 60,
      eye = tour.rail.position(t),
      focus = tour.rail.lookAt(t);
    if (eye.distanceTo(focus) > distance + 1e-9) throw Error('Dolly reversal at ' + t);
    distance = eye.distanceTo(focus);
    camera.position.copy(eye);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    level.draw(t);
    scene.updateMatrixWorld();
    for (const label of scene.children) {
      if (!(label instanceof Mesh) || !label.visible || !label.name) continue;
      for (const x of [-0.5, 0.5])
        for (const y of [-0.5, 0.5]) {
          v.set(x, y, 0).applyMatrix4(label.matrixWorld).project(camera);
          edge = Math.max(edge, Math.abs(v.x), Math.abs(v.y));
        }
    }
    scene.traverseVisible((mesh) => {
      if (!(mesh instanceof InstancedMesh)) return;
      if (mesh.count > mesh.instanceMatrix.count) throw Error('Batch overflow at ' + t);
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const { min, max } = mesh.geometry.boundingBox!;
      clip
        .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        .multiply(mesh.matrixWorld);
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, instance);
        instance.premultiply(clip);
        for (let j = 0; j < 8; j++) {
          v.set(j & 1 ? min.x : max.x, j & 2 ? min.y : max.y, j & 4 ? min.z : max.z).applyMatrix4(
            instance,
          );
          if (Math.max(Math.abs(v.x), Math.abs(v.y)) > 0.8)
            throw Error(mesh.geometry.type + ' outside safe area at ' + t + ': ' + v.toArray());
        }
      }
    });
  }
  expect(edge).toBeGreaterThan(0.75);
  expect(edge).toBeLessThanOrEqual(0.8);
  expect(tour.rail.position(151)).toEqual(tour.rail.position(149));
  level.dispose();
  palette.dispose();
}, 15000);

it('builds precisely 463 crystals on 19 ribs, restores them on seek and releases the scene', () => {
  const scene = new Scene(),
    palette = createPalette();
  const bg = (scene.background = new Color(0x987654));
  const level = tour.mount(scene, palette);
  const inspect = () => {
    const ribs = new Map<string, number>(),
      m = new Matrix4();
    scene.traverseVisible((mesh) => {
      if (!(mesh instanceof InstancedMesh) || mesh.geometry.type !== 'OctahedronGeometry') return;
      expect(mesh.material.emissiveIntensity).toBeGreaterThan(1.5);
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        const key = [m.elements[12], m.elements[14]].join(',');
        ribs.set(key, (ribs.get(key) ?? 0) + 1);
      }
    });
    return [...ribs.values()];
  };
  level.draw(64.3);
  const counts = inspect();
  expect(counts).toHaveLength(19);
  expect(counts.slice(0, 17).reduce((a, b) => a + b)).toBe(404);
  expect(counts.slice(17)).toEqual([30, 29]);
  level.draw(149);
  expect(inspect()).toEqual([]);
  level.draw(64.3);
  expect(inspect()).toEqual(counts);
  level.dispose();
  expect(scene.background).toBe(bg);
  expect(scene.children).toEqual([]);
  palette.dispose();
});
