import { expect, it, vi } from 'vitest';
import {
  AdditiveBlending,
  Box3,
  ExtrudeGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Texture,
  type Vector3,
} from 'three';
import { DT } from '../../engine/physics';
import { Timeline } from '../../engine/cinema';
import { createPalette } from '../../engine/materials';
import { mistralCinema as tour } from '../mistralCinema';
import { pack } from '../pipeline';

it('paces the eight script beats from spoken words with a quiet arrival and clean replay', () => {
  const timeline = new Timeline(tour);
  const counts = [53, 57, 43, 45, 44, 48, 43, 55];
  // Independent Scribe starts in milliseconds; no local transcript needed to run the test.
  const starts = [
    [98, 2018, 4018, 6818, 8898, 10058, 12898, 14778, 17498],
    [20638, 23378, 27018, 30498, 31258, 33138, 36218, 39338, 41138],
    [44398, 46658, 48258, 50471, 52098, 55058, 56738],
    [58978, 61458, 63018, 65538, 66658, 68098, 70498, 71978],
    [75778, 77298, 80258, 83458, 85645, 88178, 90338],
    [92818, 95818, 97298, 100818, 102898, 104258, 107618, 110098],
    [114440, 116840, 118680, 119880, 122813, 124493, 125640, 128360],
    [131240, 134800, 137480, 140200, 141400, 144840, 152360, 155400, 160240],
  ];
  expect(tour.duration).toBe(162.5);
  expect(tour.audio).toEqual({
    voiceover: '/audio/opt-mistral-vo.mp3',
    music: '/audio/underscore-104bpm.mp3',
    musicVolume: 0.16,
  });
  const endings = [
    'Parquet.',
    'or GIL.',
    'column projection.',
    'AVX2 SIMD.',
    'or BPE.',
    '64.6 times.',
    'Arrow IPC.',
    'bit-identical digests.',
  ];
  expect(tour.beats).toHaveLength(counts.length);
  expect(tour.beats[0].start).toBe(0);
  tour.beats.forEach(({ start, captions }, i) => {
    timeline.jumpToBeat(i);
    expect(timeline.time).toBe(start);
    expect(timeline.beatIndex).toBe(i);
    expect(timeline.caption).toBe('');
    expect(captions.map(([offset]) => start + offset)).toEqual(starts[i].map((ms) => ms / 1000));
    let words = 0;
    let prevOffset = -1;
    for (const [offset, text] of captions) {
      expect(offset).toBeGreaterThan(prevOffset);
      prevOffset = offset;
      timeline.seek(start + offset - 0.001);
      expect(timeline.caption).not.toBe(text);
      timeline.seek(start + offset);
      expect(timeline.caption).toBe(text);
      words += text.replaceAll('—', ' ').trim().split(/\s+/).length;
    }
    expect(words).toBe(counts[i]);
    const end = tour.beats[i + 1]?.start ?? tour.duration;
    expect(end - start).toBeGreaterThan(10);
    timeline.seek(end - DT / 2);
    expect(timeline.caption.endsWith(endings[i])).toBe(true);
  });
  timeline.play();
  timeline.step();
  expect(timeline.time).toBe(tour.duration);
  expect(timeline.playing).toBe(false);
  timeline.play();
  expect(timeline.time).toBe(0);
  expect(timeline.caption).toBe('');
});

it('orbits, tracks and cranes through all eight zones with no jumps or invalid frames at 60 Hz', () => {
  const { rail } = tour;
  expect(rail.position(0).z).toBeCloseTo(0, 1);
  expect(rail.position(4.018).x).toBeGreaterThan(rail.position(0).x);
  expect(rail.position(16.698).distanceTo(rail.lookAt(16.698))).toBeCloseTo(15);
  expect(rail.position(87.298).x - rail.position(82.578).x).toBeGreaterThan(16);
  expect(rail.position(tour.duration).y).toBeGreaterThan(rail.position(140.738).y);
  let eye = rail.position(0),
    target = rail.lookAt(0),
    fov = rail.fov(0);
  for (let i = 1; i <= 60 * tour.duration; i++) {
    const t = i / 60;
    const next = rail.position(t),
      focus = rail.lookAt(t),
      lens = rail.fov(t);
    expect(next.distanceTo(eye)).toBeLessThan(1);
    expect(focus.distanceTo(target)).toBeLessThan(1);
    expect(next.y).toBeGreaterThan(2);
    expect(next.distanceTo(focus)).toBeGreaterThan(5);
    if (t >= 80.258 && t <= 87.298) expect(next.distanceTo(focus)).toBeCloseTo(16);
    expect(Math.abs(lens - fov)).toBeLessThan(0.1);
    eye = next;
    target = focus;
    fov = lens;
  }
});

it('chooses the tightest free row first and rejects oversized blocks', () => {
  expect(pack([2, 5, 6, 3]).map((b) => [b.size, b.row, b.start])).toEqual([
    [6, 0, 0],
    [5, 1, 0],
    [3, 1, 5],
    [2, 0, 6],
  ]);
  expect(() => pack([9])).toThrow(RangeError);
});

function mount() {
  vi.stubGlobal('document', {
    createElement: () => {
      const canvas = {
        text: '',
        getContext: () => ({
          createRadialGradient: () => ({ addColorStop() {} }),
          fillRect() {},
          fillText(text: string) {
            canvas.text += text;
          },
        }),
      };
      return canvas;
    },
  });
  const scene = new Scene(),
    palette = createPalette();
  const world = tour.mount(scene, palette);
  return { scene, palette, world };
}

it('locks visible labels and moving hardware to their narration, including backward seeks', () => {
  const { scene, palette, world } = mount();
  try {
    function frame(t: number) {
      world.draw(t);
      const labels: string[] = [];
      const instances: {
        mesh: InstancedMesh;
        pose: Matrix4;
        text?: string;
        x: number;
        y: number;
        z: number;
      }[] = [];
      scene.traverseVisible((mesh) => {
        if (!(mesh instanceof InstancedMesh) || !mesh.count) return;
        const text = mesh.material.map?.image?.text;
        if (text) labels.push(text);
        for (let i = 0; i < mesh.count; i++) {
          const pose = new Matrix4();
          mesh.getMatrixAt(i, pose);
          instances.push({
            mesh,
            pose,
            text,
            x: pose.elements[12],
            y: pose.elements[13],
            z: pose.elements[14],
          });
        }
      });
      return { labels, instances };
    }
    for (const [at, label] of [
      [2.018, '100,000 WEB PAGES'],
      [11.138, 'URLs'],
      [12.898, 'IDs'],
      [13.618, 'quality scores'],
      [16.698, 'text'],
      [19.538, 'PARQUET'],
      [21.138, '16 CPU CORES'],
      [28.978, '1,767 rows/s · 83.7 s'],
      [32.618, 'PYTHON GIL'],
      [37.698, '15 LOCKED'],
      [52.098, 'READ TEXT ONLY'],
      [53.858, '90% BYTES SKIPPED'],
      [66.658, '1 BYTE / TICK'],
      [71.058, '64 BYTES / TICK'],
      [73.178, 'AVX2 SIMD'],
      [88.178, '3 MERGE PASSES'],
      [94.178, 'the'],
      [94.658, 'and'],
      [95.378, 'ing'],
      [102.898, 'NANOSECOND LOOKUP'],
      [111.378, '64.593×'],
      [116.84, 'NO PYTHON COPY'],
      [124.68, 'ARROW IPC · SHARED MEMORY BUFFER'],
      [152.52, '72.255×'],
      [155.4, '1,767 → 127,714 rows/s · 72.255× · BIT-IDENTICAL'],
      [157.24, '83.7 s'],
      [158.68, '83.7 s → 27.1 s'],
    ] as const) {
      expect(frame(at).labels, label).toContain(label);
      expect(frame(at - 0.001).labels, label).not.toContain(label);
    }
    const baseline = 'BASELINE · 1,767 rows/s';
    const optimized = 'OPTIMIZED · 127,714 rows/s';
    const camera = new PerspectiveCamera(34, 16 / 9);
    function gauges(t: number) {
      const { labels, instances } = frame(t);
      expect(labels).toEqual(expect.arrayContaining([baseline, optimized]));
      scene.updateMatrixWorld();
      camera.position.copy(tour.rail.position(t));
      camera.lookAt(tour.rail.lookAt(t));
      camera.updateMatrixWorld();
      const group = instances.find(({ text }) => text === baseline)!.mesh.parent;
      const parts = instances.filter(({ mesh }) => mesh.parent === group);
      const titles: Box3[] = [];
      for (const { mesh, pose, text } of parts) {
        const projection = camera.projectionMatrix.clone()
          .multiply(camera.matrixWorldInverse)
          .multiply(mesh.matrixWorld)
          .multiply(pose);
        mesh.geometry.computeBoundingBox();
        const bounds = mesh.geometry.boundingBox!.clone().applyMatrix4(projection);
        expect(Math.max(-bounds.min.x, bounds.max.x, -bounds.min.y, bounds.max.y)).toBeLessThan(0.8);
        if (text) {
          expect(titles.some((title) => title.intersectsBox(bounds))).toBe(false);
          titles.push(bounds);
        }
      }
      const tick = parts.find(({ mesh }) => mesh.material === palette.terracotta)!;
      const fill = parts.find(({ x, z, text }) => x > 0 && z === 0 && !text)!;
      expect(fill.pose.elements[0] / tick.pose.elements[0]).toBeCloseTo(72.255);
      const pulses = parts.filter(({ mesh }) => mesh.material === palette.strip);
      return { tick: tick.x, pulse: pulses[1].x };
    }
    const first = gauges(146);
    const next = gauges(146.02);
    expect((next.pulse - first.pulse) / (next.tick - first.tick)).toBeCloseTo(72.255, 1);
    gauges(153);
    gauges(155.25);
    expect(frame(155.4).labels).not.toContain(optimized);
    expect(gauges(146)).toEqual(first);
    expect(frame(120).labels).not.toContain(baseline);
    expect(frame(144.84).labels).not.toContain(baseline);
    const gateHeight = (t: number) =>
      frame(t).instances.find(({ mesh }) => mesh.material === palette.redGlass)?.y;
    expect(gateHeight(32.617)).toBeUndefined();
    expect(gateHeight(32.618)).toBeGreaterThan(gateHeight(32.898)!);
    const spheres = (t: number, material: unknown) =>
      frame(t).instances.filter(
        ({ mesh }) => mesh.geometry instanceof SphereGeometry && mesh.material === material,
      );
    expect(spheres(23, palette.pearl)).toHaveLength(16);
    expect(spheres(35, palette.obsidian)).toHaveLength(15);
    expect(spheres(37.698, palette.pearl)[0].z).toBeLessThan(spheres(33.938, palette.pearl)[0].z);
    const layers = [
      'meta',
      'lang',
      'date',
      'hash',
      'type',
      'text',
      'source',
      'quality scores',
      'IDs',
      'URLs',
    ];
    expect(frame(52.097).labels).toEqual(expect.arrayContaining(layers));
    expect(frame(55.058).labels.filter((s) => layers.includes(s))).toEqual(['text']);
    expect(gateHeight(61.858)).toBeDefined();
    expect(gateHeight(63.218)).toBeUndefined();
    expect(spheres(63.217, palette.strip)).toHaveLength(0);
    expect(spheres(63.6, palette.strip).length).toBeGreaterThan(0);
    expect(spheres(63.6, palette.strip).length).toBeLessThan(16);
    expect(spheres(64.338, palette.strip)).toHaveLength(16);
    const cursorX = (t: number) =>
      frame(t).instances.find(({ mesh, x }) => x < -18 && mesh.material === palette.terracotta)?.x;
    expect(cursorX(67.2)).toBeGreaterThan(cursorX(66.658)!);
    const grid = frame(71.058).instances.filter(({ text }) => text?.length === 64);
    expect(grid).toHaveLength(16);
    expect(new Set(grid.map(({ x }) => x)).size).toBe(16);
    const scannerZ = (t: number) =>
      frame(t).instances.find(
        ({ mesh, x, y }) => mesh.material === palette.silver && x > 17 && y > 1,
      )?.z;
    expect(scannerZ(71.058)).toBe(scannerZ(71.057));
    expect(scannerZ(71.558)).toBeLessThan(scannerZ(71.058)!);
    for (const [t, gate, output] of [
      [82.578, -8, 'th'],
      [85.058, 0, 'the'],
      [87.018, 8, 'ID 279'],
    ] as const) {
      const atGate = (time: number) =>
        frame(time).instances.some(
          ({ mesh, x, y, z }) =>
            x === gate &&
            Math.abs(Math.abs(z + 151) - 2.56) < 0.001 &&
            y < 0 &&
            mesh.material === palette.mint,
        );
      expect(atGate(t - 0.001)).toBe(false);
      expect(atGate(t)).toBe(true);
      expect(frame(t - 0.001).labels).not.toContain(output);
      expect(frame(t).labels).toContain(output);
    }
    function bounds({ mesh, pose }: { mesh: InstancedMesh; pose: Matrix4 }) {
      mesh.geometry.computeBoundingBox();
      return mesh.geometry.boundingBox!.clone().applyMatrix4(pose);
    }
    const recap = frame(99).instances;
    const title = recap.find(({ text }) => text === '3 MERGE PASSES')!;
    const gates = recap.filter(({ z }) => z === -190);
    expect(gates).toHaveLength(3);
    for (const gate of gates) expect(bounds(title).min.y - bounds(gate).max.y).toBeGreaterThan(1);
    expect(frame(102.897).labels).not.toContain('279');
    const hardware = frame(104).instances;
    const die = hardware.find(({ text }) => text === 'CPU CORE')!;
    const socket = hardware.find(
      ({ mesh, x, z }) => mesh.material === palette.aluminum && x === die.x && z === die.z,
    )!;
    const cache = hardware.find(
      ({ mesh, x, y }) => mesh.material === palette.brass && x === 0 && y > 0.5,
    )!;
    const chip = hardware.find(({ mesh, z }) => mesh.material === palette.jadeGlass && z === -177)!;
    expect(bounds(socket).min.x).toBeGreaterThan(bounds(cache).max.x);
    expect(bounds(socket).min.z).toBeGreaterThan(bounds(chip).max.z);
    expect(spheres(104, palette.strip)).toHaveLength(0);
    expect(spheres(104, palette.jadeGlass)).toHaveLength(0);
    for (const t of [104, 106.658, 110, 113.618])
      expect(frame(t).labels).toEqual(expect.arrayContaining(['279', '323', '287']));
    const cells = (t: number) =>
      frame(t)
        .instances.filter(
          ({ text, x, z }) => Math.abs(x) < 9 && z === -212 && text?.match(/^\d{3}$/),
        )
        .map(({ text, x }) => [text, x]);
    expect(cells(123.239)).toHaveLength(0);
    expect(cells(123.74)).toHaveLength(2);
    expect(cells(127.64)).toHaveLength(16);
    expect(cells(129.64)).toEqual(cells(127.64));
    const head = (t: number) =>
      frame(t).instances.find(({ mesh, z }) => mesh.material === palette.glass && z === -212)?.x;
    expect(head(127.639)).toBeUndefined();
    expect(head(128.64)).toBeGreaterThan(head(127.64)!);
    const pads = (t: number) => frame(t).labels.includes('PAD');
    expect(pads(135.039)).toBe(false);
    expect(pads(135.1)).toBe(true);
    const short = (t: number) =>
      frame(t).instances.filter(
        ({ mesh, x, z }) => mesh.material === palette.emerald && x > 0 && z <= -243,
      );
    expect(short(140.439)).toHaveLength(0);
    expect(short(140.5)).toHaveLength(1);
    expect(short(tour.duration)).toHaveLength(10);
    const rows = new Map<number, number>();
    for (const { mesh, x, z } of frame(tour.duration).instances) {
      if (x <= 0 || z > -243 || mesh.material !== palette.mint) continue;
      rows.set(z, (rows.get(z) ?? 0) + 1);
    }
    expect(rows.size).toBe(6);
    expect([...rows.values()].reduce((sum, count) => sum + count, 0)).toBe(15);
  } finally {
    world.dispose();
    palette.dispose();
    vi.unstubAllGlobals();
  }
});

it('reconstructs the same instances on reverse seek, and releases only resources it owns', () => {
  const { scene, palette, world } = mount();
  try {
    const snapshot = (t: number) => {
      world.draw(t);
      const matrices: number[][] = [];
      scene.traverse((o) => {
        if (!(o instanceof InstancedMesh) || !o.count) return;
        if (o.material instanceof MeshBasicMaterial)
          expect(o.material.blending).not.toBe(AdditiveBlending);
        expect(o.count).toBeLessThanOrEqual(o.instanceMatrix.count);
        matrices.push(Array.from(o.instanceMatrix.array.slice(0, o.count * 16)));
      });
      expect(matrices.flat().every(Number.isFinite)).toBe(true);
      return matrices;
    };
    const intake = snapshot(tour.beats[7].start);
    snapshot(tour.duration);
    for (const { start, captions } of [...tour.beats].reverse()) {
      for (const [offset] of captions) snapshot(start + offset + DT);
      snapshot(start);
    }
    expect(snapshot(tour.beats[7].start)).toEqual(intake);
    const outlets: Vector3[] = [];
    const trays: Box3[] = [];
    const resources = new Set<{ dispose(): void }>();
    scene.traverse((o) => {
      if (!(o instanceof InstancedMesh)) return;
      if (o.material === palette.brass && o.geometry instanceof ExtrudeGeometry) {
        const path = o.geometry.parameters.options.extrudePath!;
        outlets.push(path.getPoint(1));
      }
      if (o.material === palette.steel) {
        o.geometry.computeBoundingBox();
        const matrix = new Matrix4();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, matrix);
          const bounds = o.geometry.boundingBox.clone().applyMatrix4(matrix);
          if (bounds.max.z < -240) trays.push(bounds);
        }
      }
      resources.add(o);
      resources.add(o.geometry);
      if (!Object.values(palette).includes(o.material)) resources.add(o.material);
      if (o.material instanceof MeshBasicMaterial && o.material.map instanceof Texture)
        resources.add(o.material.map);
    });
    expect(outlets).toHaveLength(2);
    expect(trays).toHaveLength(2);
    for (const tray of trays) {
      const inside = outlets.filter(
        ({ x, y, z }) =>
          x > tray.min.x &&
          x < tray.max.x &&
          z > tray.min.z &&
          z < tray.max.z &&
          Math.abs(y - tray.max.y) < 0.02,
      );
      expect(inside).toHaveLength(1);
    }
    expect(resources.size).toBeGreaterThan(20);
    const shared = vi.spyOn(palette.steel, 'dispose');
    const disposals = [...resources].map((r) => vi.spyOn(r, 'dispose'));
    world.dispose();
    expect(scene.children).toHaveLength(0);
    expect(scene.background).toBeNull();
    expect(shared).not.toHaveBeenCalled();
    for (const dispose of disposals) expect(dispose).toHaveBeenCalledOnce();
  } finally {
    palette.dispose();
    vi.unstubAllGlobals();
  }
});
