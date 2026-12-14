import { expect, it } from 'vitest';
import { Box3, InstancedMesh, Scene, Vector3 } from 'three';
import { ArchitecturalWorld } from '../ArchitecturalWorld';
import { CameraRail } from '../cameraRail';
import { Timeline } from '../cinema';
import { DT, FixedClock } from '../physics';
import { mistralCinema } from '../../levels/mistralCinema';

it('caps spikes at six steps without banking catch-up time and ignores invalid deltas', () => {
  const clock = new FixedClock();
  let ticks = 0;
  for (const dt of [NaN, Infinity, -Infinity, -1, 1e12, 0, DT]) clock.advance(dt, () => ticks++);
  expect(ticks).toBe(7);
});

it('keeps chapter, caption and transport in sync at exact boundaries and on replay', () => {
  const tl = new Timeline(mistralCinema);
  const b1 = mistralCinema.beats[1].start;
  const b2 = mistralCinema.beats[2].start;
  const end = mistralCinema.duration;
  tl.play();
  for (let i = 0; i < b1 / DT; i++) tl.step();
  expect(tl.time).toBe(b1);
  expect(tl.beatIndex).toBe(1);
  expect(tl.caption).toBe('');
  tl.seek(b1 + mistralCinema.beats[1].captions[0][0]);
  expect(tl.caption).toBe(mistralCinema.beats[1].captions[0][1]);
  tl.seek(b1);
  tl.pause();
  tl.step();
  expect(tl.time).toBe(b1);
  tl.jumpToBeat(2);
  expect(tl.time).toBe(b2);
  tl.seek(b1 - 0.01);
  expect(tl.beatIndex).toBe(0);
  expect(tl.caption).toBe(mistralCinema.beats[0].captions.at(-1)![1]);
  tl.toggleVoiceoverMode();
  expect(tl.voiceoverMode).toBe(true);
  expect(tl.playing).toBe(false);
  tl.seek(end - 0.01);
  tl.play();
  tl.step();
  expect(tl.time).toBe(end);
  expect(tl.playing).toBe(false);
  tl.play();
  expect(tl.time).toBe(0);
  expect(tl.beatIndex).toBe(0);
  tl.seek(NaN);
  expect(tl.time).toBe(0);
});

it.each([30, 60, 144])('replays mixed speeds identically at %i Hz', (fps) => {
  const clock = new FixedClock(),
    tl = new Timeline(mistralCinema);
  tl.play();
  for (const speed of [0.5, 1, 1.5] as const) {
    tl.setSpeed(speed);
    for (let i = 0; i < fps * 5; i++) clock.advance(1 / fps, () => tl.step());
  }
  expect(tl.time).toEqual(15);
  expect(tl.beatIndex).toBe(0);
});

it('keeps eye, focus and field of view continuous even at unevenly spaced keys', () => {
  const rail = new CameraRail([
    { t: 0, position: [1, 1, 0], lookAt: [0, 0, -1], fov: 30 },
    { t: 2, position: [1, 4, -1], lookAt: [1, 1, -3], fov: 25 },
    { t: 2.5, position: [2, 3, -7], lookAt: [4, 0, -10], fov: 28 },
  ]);
  const u = 1e-5;
  for (const sample of [rail.position.bind(rail), rail.lookAt.bind(rail)]) {
    const a = sample(2).sub(sample(2 - u)),
      b = sample(2 + u).sub(sample(2));
    expect(a.distanceTo(b) / u).toBeLessThan(0.001);
  }
  expect(rail.fov(2 - u)).toBeCloseTo(rail.fov(2 + u), 7);
  expect(rail.position(-2)).toEqual(rail.position(0));
  expect(rail.fov(9)).toEqual(28);
});

it('keeps the atrium behind the bench and reproduces transit poses after a seek', () => {
  const scene = new Scene();
  const eye = new Vector3(112, 15, 17);
  const world = new ArchitecturalWorld(scene, eye);
  const bench = new Vector3(112, 1, 0);
  const structures = scene.children.filter((m) => m instanceof InstancedMesh);
  function frame(center: Vector3, seconds: number) {
    world.update(center, seconds, 0, null, 0);
    return structures.map((mesh) => {
      mesh.computeBoundingBox();
      expect(new Box3().setFromObject(mesh).max.z).toBeLessThan(Math.min(center.z, eye.z) - 18);
      return mesh.instanceMatrix.array.slice();
    });
  }
  const initial = frame(bench, 12);
  expect(frame(bench, 13)).not.toEqual(initial);
  frame(new Vector3(-23, 1, -212), 114);
  expect(frame(bench, 12)).toEqual(initial);
  world.dispose();
  expect(scene.children).toHaveLength(0);
});
