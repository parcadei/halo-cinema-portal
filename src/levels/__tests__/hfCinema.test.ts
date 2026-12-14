import { expect, it } from 'vitest';
import {
  AdditiveBlending,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
} from 'three';
import { Timeline } from '../../engine/cinema';
import { createPalette } from '../../engine/materials';
import { hfCinema as tour } from '../hfCinema';

it('cues the seven chapters and captions on the original Scribe word starts', () => {
  const timestamps = [
    [227, 2707, 4987, 6267, 9787, 11067, 14027, 16827, 18267, 20507],
    [23267, 25027, 28107, 31947, 34987, 36880, 39547, 41707, 43067, 45387],
    [46907, 50227, 52667, 55267, 57067, 58987, 60987, 64707, 68147, 70627, 72747],
    [74588, 77948, 80935, 83868, 86748, 89188, 90561],
    [93668, 97468, 100108, 102948, 104308, 106708, 107828, 110708],
    [112488, 115668, 116988, 118988, 121868, 123708, 125948, 127468],
    [129028, 130828, 133548, 134748, 137308, 140028, 142388, 144028],
  ];
  expect(tour).toMatchObject({
    id: 'opt-hf',
    track: 5,
    duration: 146,
    audio: {
      voiceover: '/audio/opt-hf-vo.mp3',
      music: '/audio/hf-score.mp3',
      musicVolume: 0.16,
    },
  });
  expect(tour.beats.map((b) => b.start)).toEqual(timestamps.map(([ms], i) => (i ? ms / 1000 : 0)));
  expect(JSON.stringify(tour.beats)).not.toContain('\u2014');
  const tl = new Timeline(tour);
  for (const [i, beat] of tour.beats.entries()) {
    expect(beat.captions.map(([offset]) => Math.round((beat.start + offset) * 1000))).toEqual(
      timestamps[i],
    );
    for (const [offset, line] of beat.captions) {
      tl.seek(beat.start + offset - 0.001);
      expect(tl.caption).not.toBe(line);
      tl.seek(beat.start + offset + 0.0001);
      expect(tl.caption).toBe(line);
      expect(tl.beatIndex).toBe(i);
    }
  }
  tl.seek(146);
  expect(tl.caption).toBe('accuracy parity checks.');
  tl.play();
  expect(tl.time).toBe(0);
});

it('keeps the hardware and both type strips in title safe on every frame without zoom reversals', () => {
  const scene = new Scene(),
    palette = createPalette(),
    level = tour.mount(scene, palette);
  const camera = new PerspectiveCamera(23, 16 / 9, 0.2, 400);
  const matrix = new Matrix4(),
    clip = new Matrix4(),
    point = new Vector3();
  let previous = Infinity,
    maxExtent = 0;
  for (let frame = 0; frame <= 146 * 60; frame++) {
    const t = frame / 60,
      eye = tour.rail.position(t),
      target = tour.rail.lookAt(t);
    const distance = eye.distanceTo(target);
    if (distance > previous + 1e-8 || (previous !== Infinity && previous - distance > 0.02))
      throw Error('Dolly discontinuity at ' + t);
    previous = distance;
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.fov = tour.rail.fov(t);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    level.draw(t);
    scene.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    scene.traverseVisible((mesh) => {
      if (!(mesh instanceof InstancedMesh) || !mesh.count) return;
      if (mesh.count > mesh.instanceMatrix.count) throw Error('Instance overflow at ' + t);
      for (let j = 0; j < mesh.count; j++) {
        mesh.getMatrixAt(j, matrix);
        const e = matrix.elements;
        // Zero-sized instances produce invalid normals and black frames in the HDR pass.
        if (!(Math.abs(matrix.determinant()) > 0)) throw Error('Degenerate geometry at ' + t);
        if (mesh.geometry.type === 'PlaneGeometry' && e[0] >= 200) continue;
        matrix.premultiply(mesh.matrixWorld).premultiply(clip);
        const r =
          mesh.geometry.type === 'CylinderGeometry' || mesh.geometry.type === 'SphereGeometry'
            ? 1
            : mesh.geometry.type === 'TorusGeometry'
              ? 1.05
              : 0.5;
        // Bound both homogeneous screen axes using the nearest corner of the box.
        const w = e[15] - r * (Math.abs(e[3]) + Math.abs(e[7]) + Math.abs(e[11]));
        for (let axis = 0; axis < 2; axis++) {
          point.set(e[axis], e[axis + 4], e[axis + 8]);
          const extent =
            (Math.abs(e[12 + axis]) +
              r * (Math.abs(point.x) + Math.abs(point.y) + Math.abs(point.z))) /
            w;
          if (!(extent <= 0.8)) throw Error('Outside title safe at ' + t + ' ' + extent);
          maxExtent = Math.max(maxExtent, extent);
        }
      }
    });
  }
  expect(maxExtent).toBeGreaterThan(0.7);
  level.dispose();
  palette.dispose();
  expect(scene.children).toHaveLength(0);
  expect(scene.background).toBeNull();
}, 20000);

it('seeks deterministically with only physical emitters and no additive cards', () => {
  const scene = new Scene(),
    palette = createPalette(),
    level = tour.mount(scene, palette);
  function sample(t: number) {
    level.draw(t);
    const result: number[] = [];
    scene.traverseVisible((mesh) => {
      if (!(mesh instanceof InstancedMesh) || !mesh.count) return;
      const m = mesh.material;
      expect(m.blending).not.toBe(AdditiveBlending);
      if (m instanceof MeshStandardMaterial && m.emissiveIntensity > 1) {
        expect(mesh.geometry.type).not.toBe('PlaneGeometry');
        result.push(mesh.count);
      }
    });
    return result;
  }
  const dense = sample(10.267);
  expect(dense).toContain(132);
  for (const t of [37, 61, 88, 106, 127, 145]) expect(sample(t).length).toBeGreaterThan(0);
  expect(sample(10.267)).toEqual(dense);
  level.dispose();
  palette.dispose();
});
