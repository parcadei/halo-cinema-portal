import {
  Box3,
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  TubeGeometry,
} from 'three';
import { expect, it, vi } from 'vitest';
import { Timeline } from '../../engine/cinema';
import { createPalette } from '../../engine/materials';
import { DT } from '../../engine/physics';
import { inklingCinema as tour } from '../inklingCinema';

it('paces each clause to Cillian audio bounds and matches glossary terms', () => {
  expect(tour).toMatchObject({ id: 'opt-inkling', track: 2, duration: 132 });
  expect(tour.audio).toEqual({
    voiceover: '/audio/opt-inkling-vo.mp3',
    music: '/audio/inkling-score.mp3',
    musicVolume: 0.16,
  });
  // Phrase onsets in opt-inkling-words.json, independent of the chapter offsets.
  expect(
    tour.beats.map((b) => b.captions.map(([offset]) => Math.round((b.start + offset) * 1000))),
  ).toEqual([
    [164, 2329, 6729, 8849, 10529, 12329, 13969, 17049, 18929],
    [21969, 24289, 25649, 28649, 30329, 33449, 35129, 36729, 38889, 40249],
    [42209, 44049, 46409, 49689, 51209, 53809, 56129],
    [58606, 61246, 63406, 66526, 68926, 70246, 72099, 73886, 76086, 77779],
    [79986, 81326, 83646, 86246, 88726, 90926, 95699, 97206, 99286, 101806, 103446],
    [105126, 108006, 109993, 112179, 114526, 116366, 117766, 121246, 123646, 125699, 128886],
  ]);
  expect(tour.beats.map((b) => b.start)).toEqual([0, 21.889, 41.969, 58.5, 79.866, 105.046]);
  const script = tour.beats.flatMap((b) => b.captions.map(([, line]) => line)).join(' ');
  expect(script).not.toContain('\u2014');
  expect(script).toContain('short 1,000-token documents');
  expect(script).toContain('five medium 4,000-token documents');
  expect(script).toContain('one massive 32,000-token document, roughly a 50-page book');
  const timeline = new Timeline(tour);
  for (const [i, beat] of tour.beats.entries()) {
    timeline.jumpToBeat(i);
    expect(timeline.caption).toBe('');
    expect(beat.captions[0][0]).toBeGreaterThan(0);
    for (const [j, [offset, line]] of beat.captions.entries()) {
      timeline.seek(beat.start + offset - 0.001);
      expect(timeline.caption).toBe(beat.captions[j - 1]?.[1] ?? '');
      timeline.seek(beat.start + offset + 0.001);
      expect(timeline.beatIndex).toBe(i);
      expect(timeline.caption).toBe(line);
    }
    for (const [, term] of beat.paragraph.matchAll(/\[([^\]]+)\]/g))
      expect(tour.glossary[term]).toBeTruthy();
  }
  expect(timeline.caption).toContain('with all 7/7 accuracy checks green');
});

it('keeps the rail continuous and never reverses the dolly within a beat', () => {
  const { rail } = tour;
  expect(rail.position(6.729).toArray()).toEqual([15, 10, 22]);
  expect(rail.position(14.409).toArray()).toEqual([47, 16, 17]);
  expect(rail.position(46.409).toArray()).toEqual([29, 11, 17]);
  expect(rail.position(51.689).toArray()).toEqual([6, 9, 20.5]);
  expect(rail.position(121.246).toArray()).toEqual([4, 9, 21.5]);
  for (const [i, { start }] of tour.beats.entries()) {
    const end = tour.beats[i + 1]?.start ?? tour.duration;
    let eye = rail.position(start),
      target = rail.lookAt(start);
    const pullingBack = rail.position(end).distanceTo(rail.lookAt(end)) > eye.distanceTo(target);
    for (let frame = 1; frame <= Math.ceil((end - start) / DT); frame++) {
      const t = Math.min(start + frame * DT, end);
      const next = rail.position(t),
        focus = rail.lookAt(t);
      expect(next.distanceTo(eye)).toBeLessThan(1);
      expect(focus.distanceTo(target)).toBeLessThan(1);
      expect(next.distanceTo(focus)).toBeGreaterThan(10);
      expect(rail.fov(t)).toBe(rail.fov(0));
      const delta = next.distanceTo(focus) - eye.distanceTo(target);
      expect(pullingBack ? delta : -delta, `dolly at ${t}s`).toBeGreaterThanOrEqual(-1e-9);
      eye = next;
      target = focus;
    }
  }
});

function stubCanvas() {
  const gradient = () => ({ addColorStop() {} });
  const context = {
    createRadialGradient: gradient,
    createLinearGradient: gradient,
    fillRect() {},
    beginPath() {},
    roundRect() {},
    fill() {},
    stroke() {},
  };
  vi.stubGlobal('document', {
    createElement: () => ({
      text: '',
      getContext() {
        return {
          ...context,
          fillText: (text: string) => {
            this.text = text;
          },
        };
      },
    }),
  });
}

it('keeps labels and solid geometry inside the 10% title-safe area at 60 Hz', () => {
  stubCanvas();
  const scene = new Scene(),
    palette = createPalette();
  const camera = new PerspectiveCamera(tour.rail.fov(0), 16 / 9, 0.2, 400);
  const projection = new Matrix4(),
    instance = new Matrix4(),
    bounds = new Box3();
  const world = tour.mount(scene, palette);
  try {
    for (let frame = 0; frame <= tour.duration / DT; frame++) {
      const t = frame * DT;
      world.draw(t);
      scene.updateMatrixWorld();
      camera.position.copy(tour.rail.position(t));
      camera.lookAt(tour.rail.lookAt(t));
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const frameBounds = new Box3();
      scene.traverseVisible((mesh) => {
        if (!(mesh instanceof InstancedMesh) || !mesh.count) return;
        // Skip the floor, shadows, light spill and transition matte.
        if (mesh.geometry instanceof PlaneGeometry && !mesh.material.map?.image.text) return;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, instance);
          instance.premultiply(mesh.matrixWorld).premultiply(projection);
          frameBounds.union(bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(instance));
        }
      });
      const { min, max } = frameBounds;
      expect(Math.max(-min.x, -min.y, max.x, max.y), `frame at ${t}s`).toBeLessThanOrEqual(0.8);
    }
  } finally {
    world.dispose();
    palette.dispose();
    vi.unstubAllGlobals();
  }
});

it('locks scene changes to spoken words and restores the rescued tank on seek', () => {
  stubCanvas();
  const scene = new Scene(),
    palette = createPalette();
  const background = (scene.background = new Color('white'));
  try {
    const world = tour.mount(scene, palette);
    const draw = (t: number) => {
      world.draw(t);
      const meshes: InstancedMesh[] = [];
      scene.traverseVisible((o) => {
        if (!(o instanceof InstancedMesh) || !o.count) return;
        expect(o.count).toBeLessThanOrEqual(o.instanceMatrix.count);
        expect(o.instanceMatrix.array.subarray(0, 16 * o.count).every(Number.isFinite)).toBe(true);
        meshes.push(o);
      });
      return meshes;
    };
    const snapshot = () =>
      draw(tour.duration).map((mesh) =>
        Array.from(mesh.instanceMatrix.array.subarray(0, 16 * mesh.count)),
      );
    const end = snapshot();
    const labelHeight = (t: number, text: string) =>
      draw(t).find(
        (o) => o.material instanceof MeshBasicMaterial && o.material.map?.image.text === text,
      )?.instanceMatrix.array[5] ?? 0;
    const mesh = (t: number, material: unknown) =>
      draw(t).find((o) => o.material === material && o.parent === scene.children[1]);
    const cue = (t: number, text: string) => {
      expect(labelHeight(t - 0.001, text), text).toBe(0);
      expect(labelHeight(t + 0.001, text), text).toBeGreaterThan(0);
    };
    expect(labelHeight(0, 'TENSOR CORES')).toBeGreaterThan(0);
    for (const t of [0, 10.009, 21.889, 27, 34, 40.249])
      expect(labelHeight(t, 'TOKEN')).toBeGreaterThan(0);
    cue(2.329, '2,414 tok/s');
    cue(10.009, '228 KB SRAM');
    cue(14.809, '141 GiB HBM');
    cue(17.049, '20× FARTHER');
    for (const t of [tour.beats[1].start, 37.689, 39.089, tour.beats[2].start]) {
      for (const text of ['HBM', '1. RELATIVE BIAS', '2. dK/dV REORDER', '3. LOGIT SOFTCAP'])
        expect(labelHeight(t, text), text).toBeGreaterThan(0);
    }

    const tubes = (t: number) =>
      draw(t).flatMap((o) => (o.geometry instanceof TubeGeometry ? [o.geometry] : []));
    for (const [i, start] of [24.289, 25.649, 28.769].entries()) {
      expect(tubes(start - 0.001)).toHaveLength(i * 2);
      const launched = tubes(start + 0.001);
      expect(new Set(launched.map((g) => g.parameters.path)).size).toBe(i + 1);
      expect(launched.at(-1)!.drawRange.count).toBeGreaterThan(0);
      expect(launched.at(-1)!.drawRange.count).toBeLessThan(launched.at(-1)!.index!.count);
    }
    expect(mesh(31.5, palette.terracotta)!.count).toBeGreaterThan(6);
    expect(tubes(40.5)).toHaveLength(6);
    cue(40.249, '3 ROUND-TRIPS / LAYER');
    expect(tubes(43.049)).toHaveLength(0);
    for (const [i, t] of [43.049, 43.729, 44.249].entries()) {
      expect(mesh(t - 0.001, palette.emerald)?.count ?? 0).toBe(i);
      expect(mesh(t + 0.001, palette.emerald)?.count).toBe(i + 1);
    }
    expect(mesh(46.409, palette.jadeGlass)!.instanceMatrix.array[0]).toBeCloseTo(6.96);
    cue(51.689, '6.338×');
    cue(54.329, 'AT 1K×1');
    cue(56.129, 'EXACT BF16');

    expect(draw(64.126).some((o) => o.material === palette.gold && o.count === 8)).toBe(true);
    expect(mesh(69.166, palette.warm)?.count).toBe(1);
    cue(70.606, '~50% GPU IDLE');
    expect(labelHeight(77.246, 'BASELINE MOE')).toBeGreaterThan(0);
    expect(labelHeight(77.246, 'SONICMOE GROUPED GEMM')).toBeGreaterThan(0);
    expect(mesh(75.646, palette.brass)?.count).toBe(4);
    expect(mesh(77.779, palette.emerald)?.count).toBe(8);
    cue(78.366, 'NO CPU SYNC STALL');

    const clay = (t: number) =>
      draw(t).find(
        (o) => o.material instanceof MeshStandardMaterial && o.material.color.getHex() === 0xcc4f30,
      );
    expect(clay(81.325)).toBeUndefined();
    const first = clay(81.4)!.instanceMatrix.array[13];
    expect(clay(81.726)!.instanceMatrix.array[13]).toBeLessThan(first);
    for (const text of ['4K×5', '5 DOCS × 4,000 TOKENS']) {
      cue(86.526, text);
      cue(118.046, text);
    }
    for (const text of ['32K×1', '1 BOOK · 32,768 TOKENS']) {
      cue(96.366, text);
      cue(121.246, text);
    }
    cue(90.926, '136.6 GiB');
    cue(93.766, '4.4 GiB LEFT');
    expect(clay(96.365)?.count).toBe(16);
    expect(clay(96.367)?.count).toBe(17);
    const ceiling = mesh(101, palette.laser)!.instanceMatrix.array[13];
    const topY = (t: number) => {
      const slabs = clay(t)!;
      return slabs.instanceMatrix.array[(slabs.count - 1) * 16 + 13];
    };
    expect(topY(101.925)).toBeLessThan(ceiling);
    expect(topY(103.446)).toBeGreaterThan(ceiling);
    expect(clay(103.446)?.count).toBe(40);
    cue(103.646, '32K OOM');
    cue(111.446, 'TAPESAC');
    expect(mesh(114.765, palette.emerald)?.count).toBe(12);
    expect(clay(114.765)?.count).toBe(12);
    const savedTop = (t: number) => mesh(t, palette.emerald)!.instanceMatrix.array[11 * 16 + 13];
    expect(savedTop(114.765)).toBeGreaterThan(ceiling);
    expect(savedTop(119)).toBeLessThan(ceiling);
    expect(draw(119).some((o) => o.count === 480)).toBe(true);
    expect(clay(119)).toBeUndefined();
    cue(118.046, '−29.8 GiB');
    cue(121.246, '32K RESCUED');
    cue(123.806, '106.1 GiB');
    cue(126.366, '4.064×');
    cue(129.406, '7/7 PARITY PASS');
    expect(draw(131.086).find((o) => o.material === palette.mint)?.count).toBe(7);
    expect(draw(131.46).some((o) => o.count === 480)).toBe(false);
    draw(93.5);
    expect(snapshot()).toEqual(end);
    expect(mesh(tour.duration, palette.laser)).toBeUndefined();

    const resources = new Set<{ dispose(): void }>();
    scene.traverse((o) => {
      if (!(o instanceof InstancedMesh)) return;
      resources.add(o);
      resources.add(o.geometry);
      if (!Object.values(palette).includes(o.material)) resources.add(o.material);
      if (o.material instanceof MeshBasicMaterial && o.material.map) resources.add(o.material.map);
    });
    const shared = vi.spyOn(palette.steel, 'dispose');
    const disposals = [...resources].map((o) => vi.spyOn(o, 'dispose'));
    world.dispose();
    expect(scene.children).toHaveLength(0);
    expect(scene.background).toBe(background);
    expect(shared).not.toHaveBeenCalled();
    for (const dispose of disposals) expect(dispose).toHaveBeenCalledOnce();
  } finally {
    palette.dispose();
    vi.unstubAllGlobals();
  }
});
