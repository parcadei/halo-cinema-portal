import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Material,
} from 'three';
import { batches } from '../engine/batches';
import { CameraRail, type CameraKey } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

function chapter(title: string, paragraph: string, cues: CinemaBeat['captions']): CinemaBeat {
  const start = cues[0][0];
  return { title, paragraph, start, captions: cues.map(([at, line]) => [at - start, line]) };
}

const beats = [
  chapter(
    'Thousands of Threads, One Kernel',
    'One tiny program runs simultaneously across thousands of GPU threads. This is a [kernel].',
    [
      [0.0, 'Why can a graphics chip, or GPU,'],
      [2.92, 'outpace a standard processor?'],
      [5.2, 'Instead of one worker'],
      [6.4, 'stepping through a long list,'],
      [8.16, 'the chip wakes thousands of'],
      [9.76, 'parallel workers, called GPU threads.'],
      [12.96, 'Every thread runs the same tiny,'],
      [15.28, 'specialized program simultaneously,'],
      [17.52, 'called a kernel.'],
    ],
  ),
  chapter(
    'GEMM and Tensor Cores',
    'Multiplying huge number grids on [Tensor Cores] is a [GEMM]. Packing uneven expert batches together is a [grouped GEMM].',
    [
      [20.0, 'The heaviest kernel in AI'],
      [21.68, 'multiplies two huge grids of numbers together,'],
      [24.68, 'called General Matrix Multiply,'],
      [26.8, 'or GEMM.'],
      [28.56, 'To finish that math fast,'],
      [30.24, 'the chip uses'],
      [31.04, 'dedicated grid-multiplying hardware'],
      [33.2, 'called Tensor Cores.'],
      [34.8, 'And when a model runs'],
      [35.84, 'many specialist experts in one batch,'],
      [38.32, 'it packs their uneven'],
      [39.52, 'grid multiplies into one sweep,'],
      [41.76, 'called a grouped GEMM.'],
    ],
  ),
  chapter(
    'Kernel Fusion on SRAM',
    'Separate kernels haul temporary results back and forth to [HBM]. Combining them on fast on-chip [SRAM] is [kernel fusion].',
    [
      [44.56, 'Yet running three small kernels in a row'],
      [46.88, 'wastes time shipping temporary data'],
      [49.2, 'back and forth to slow main memory,'],
      [51.36, 'called HBM.'],
      [52.88, 'Instead, we hold that temporary data'],
      [55.2, "on the chip's tiny fast workbench,"],
      [57.64, 'called SRAM.'],
      [59.0, 'Combining those three kernels'],
      [60.4, 'into one trip on SRAM'],
      [62.08, 'is called kernel fusion.'],
    ],
  ),
  chapter(
    'CUDA Graph Replay',
    'Instead of waiting on Python for every step, a [CUDA Graph] records the fixed sequence once for direct GPU replay.',
    [
      [65.16, 'Even fast kernels stall'],
      [66.8, 'if Python on the host computer'],
      [68.32, 'has to dispatch them one by one.'],
      [70.56, 'Between orders, the chip sits idle'],
      [72.64, 'waiting for the next launch.'],
      [74.44, 'Instead, recording the whole'],
      [76.0, 'fixed sequence once'],
      [77.28, 'so the GPU replays it directly'],
      [79.44, 'is called a CUDA Graph.'],
    ],
  ),
];
const glossary = {
  'GPU thread': 'One of thousands of lightweight parallel workers executing a GPU program.',
  kernel: 'A small specialized program launched across thousands of GPU threads at once.',
  GEMM: 'General Matrix Multiply, the core operation multiplying two huge grids of numbers.',
  'Tensor Cores': 'Dedicated matrix-multiplying hardware units inside modern AI chips.',
  'grouped GEMM':
    'One combined launch that executes many uneven expert matrix multiplies together.',
  HBM: "High-bandwidth memory, the large main memory pool outside the chip's compute cores.",
  SRAM: 'Fast, tiny on-chip working memory sitting right beside the math units.',
  'kernel fusion': 'Combining consecutive small kernels into a single pass using on-chip SRAM.',
  'CUDA Graph':
    'A recorded fixed sequence of GPU operations replayed directly without per-step host launches.',
};

const duration = 82.32;
function key(t: number, x: number, fov: number, y = 11.5, z = 16.5): CameraKey {
  return { t, position: [x, y, z], lookAt: [x, 0.7, 0], fov };
}
const rail = new CameraRail([
  key(0, -0.22, 26, 9.5, 17.5),
  key(4.92, -0.16, 25.5),
  key(10.8, 0, 25.5),
  key(18.44, 0, 25.5),
  key(20, 14, 25.5),
  key(28.56, 14, 25.5),
  key(33.52, 14, 24.4),
  key(43.16, 14, 24.4),
  key(44.56, 28, 24.4),
  key(52.88, 28, 24.4),
  key(57.92, 28, 23.5),
  key(63.653, 28, 23.5),
  key(65.16, 42, 23.5),
  key(78.16, 42, 23.5),
  { ...key(duration, 42, 22.9, 12), position: [42.865, 12, 16.477] },
]);

const mount: CinemaTourSpec['mount'] = (scene, p) => {
  const old = scene.background;
  scene.background = new Color('#f5f4f0');
  const cube = new BoxGeometry(),
    plane = new PlaneGeometry(),
    disc = new CylinderGeometry(0.5, 0.5, 1, 40);
  // Two banks per station keep each material below the 512 instance limit.
  const stages = beats.map(() => {
    const a = batches(),
      b = batches();
    a.root.add(b.root);
    scene.add(a.root);
    return [a, b];
  });
  let [stage, bank] = stages[0],
    t = 0;
  function run(start: number, end: number) {
    const u = clamp((t - start) / (end - start), 0, 1);
    return u * u * (3 - 2 * u);
  }
  function box(
    m: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
  ) {
    stage.put(cube, m, x, y, z, w, h, d, 0, ry);
  }
  function deck(x: number, w: number, d: number, top: Material) {
    box(p.obsidian, x, 0.11, 0, w - 0.24, 0.22, d - 0.24);
    box(p.steel, x, 0.37, 0, w, 0.3, d);
    box(p.brass, x, 0.535, 0, w, 0.03, d);
    box(top, x, 0.62, 0, w, 0.14, d);
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        stage.put(
          disc,
          p.silver,
          x + side * (w / 2 - 0.13),
          0.7,
          end * (d / 2 - 0.13),
          0.09,
          0.024,
          0.09,
        );
  }
  function frame(m: Material, x: number, y: number, z: number, w: number, d: number) {
    for (const s of [-1, 1]) {
      box(m, x, y, z + (s * d) / 2, w + 0.08, 0.085, 0.08);
      box(m, x + (s * w) / 2, y, z, 0.08, 0.085, d);
    }
  }
  const labels = new Map<string, Mesh<typeof plane, MeshBasicMaterial>>();
  function label(
    line: string,
    x: number,
    y: number,
    z: number,
    max: number,
    size = 0.32,
    light = false,
  ) {
    let mesh = labels.get(line);
    if (!mesh) {
      const canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d')!;
      const font = /^(GPU|SRAM|HBM|Grid .|Step .|\d+)$/.test(line)
        ? "500 72px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "600 72px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      ctx.font = font;
      const width = Math.ceil(ctx.measureText(line).width) + 64;
      canvas.width = width * 2;
      canvas.height = 224;
      ctx.scale?.(2, 2);
      ctx.font = font;
      if (light && ctx.roundRect) {
        ctx.fillStyle = 'rgba(15,20,27,.96)';
        ctx.roundRect(0, 0, width, 112, 42);
        ctx.fill();
      }
      ctx.shadowBlur = 8;
      ctx.shadowColor = light ? '#15181c' : 'rgba(248, 246, 240, 0.75)';
      ctx.fillStyle = light ? '#fffaf1' : '#19212b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, width / 2, 58);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      map.generateMipmaps = true;
      map.minFilter = LinearMipmapLinearFilter;
      mesh = new Mesh(
        plane,
        new MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false }),
      );
      mesh.name = line;
      mesh.renderOrder = 6;
      labels.set(line, mesh);
    }
    if (mesh.parent !== stage.root) stage.root.add(mesh);
    const width = mesh.material.map!.image.width / 2,
      scale = Math.min(size / 72, max / width);
    mesh.scale.set(width * scale, 112 * scale, 1);
    mesh.position.set(x, y, z);
    mesh.rotation.x = -0.54;
    mesh.material.opacity = opacity;
    mesh.visible = mesh.material.opacity > 0;
  }
  function title(line: string) {
    label(line, 0, 3.54, -0.23, 9.5, 0.45);
  }
  function threads() {
    deck(-3.52, 2.64, 4.5, p.aluminum);
    deck(1.65, 6.25, 4.5, p.obsidian);
    label('Standard Processor', -3.52, 2.18, -1.45, 3, 0.28);
    if (t < 12.96) label('GPU', 1.65, 2.18, -1.45, 1.2, 0.33);
    for (let i = 0; i < 9; i++) box(p.steel, -3.52, 0.72, -1.72 + i * 0.43, 1.7, 0.06, 0.33);
    const z = -1.72 + 0.43 * (run(6.4, 6.96) + run(7.12, 7.44) + run(7.44, 8.08));
    box(p.ceramic, -3.52, 0.91, z, 1.7, 0.32, 0.38);
    box(p.gold, -3.52, 1.08, z, 1.4, 0.02, 0.08);
    if (t >= 5.76) label('1 Worker', -3.52, 1.1, 1.6, 2, 0.27, true);
    const wake = run(8.6, 10.8) * 1.12,
      card = run(12.96, 15.04);
    const pulse = t >= 16.24 && t < 17.36;
    for (let r = 0; r < 32; r++)
      for (let c = 0; c < 32; c++) {
        const x = 1.65 + (c - 15.5) * 0.17 + (Math.floor(c / 8) - 1.5) * 0.16;
        const z = (r - 15.5) * 0.112 + (Math.floor(r / 8) - 1.5) * 0.112;
        const u = clamp((wake - (c + r) / 62) * 9, 0, 1),
          h = 0.12 + 0.42 * u;
        const batch = r < 16 ? stage : bank;
        batch.put(
          cube,
          pulse ? p.mint : u === 0 ? p.silver : u < 1 ? p.gold : p.emerald,
          x,
          0.69 + h / 2,
          z,
          0.127,
          h,
          0.082,
        );
        if (pulse) batch.put(cube, p.strip, x, 1.54, z, 0.009, 0.62, 0.009);
      }
    if (card > 0) {
      const y = 1.89 + 1.2 * (1 - card);
      box(p.glass, 1.65, y, 0, 5.94, 0.04, 4.04);
      frame(p.pearl, 1.65, y, 0, 5.94, 4.04);
      label('1 Tiny Program', 1.65, y + 0.08, 0.64, 3.6, 0.32, true);
    }
    if (t >= 17.92) title('Kernel · Shared Across All Threads');
    else if (t >= 11.28) title('GPU Threads · Parallel Workers');
  }
  function matrices() {
    deck(0, 9.8, 4.8, p.steel);
    const flash = (t >= 29.52 && t < 30.16) || (t >= 31.68 && t < 32.64) || (t >= 33.52 && t < 34);
    for (const x of [-0.92, 0.92])
      for (const z of [-0.92, 0.92]) {
        stage.put(disc, p.brass, x, 0.78, z, 1.71, 0.18, 1.71);
        for (let j = -3; j <= 3; j++) {
          box(flash ? p.gold : p.obsidian, x + 0.18 * j, 0.88, z, 0.055, 0.02, 1.26);
          box(flash ? p.gold : p.obsidian, x, 0.88, z + 0.18 * j, 1.26, 0.02, 0.055);
        }
      }
    if (t < 34.8) {
      const enter = run(21.68, 24),
        product = run(24, 26.72),
        lift = run(28.56, 31.04);
      const ax = -3.65 + 1.37 * enter,
        bz = -2 + 1.6 * enter;
      for (const side of [-1, 1]) {
        box(p.silver, -2.35, 0.92, side * 1.02, 4.54, 0.06, 0.06);
        box(p.silver, side * 1.02, 0.94, -0.6, 0.06, 0.06, 3.3);
      }
      for (let i = 0; i < 256; i++) {
        const col = i % 16,
          row = Math.floor(i / 16),
          x = (col - 7.5) * 0.116,
          z = (row - 7.5) * 0.116;

        box(
          row === Math.floor(product * 16) ? p.gold : p.ceramic,
          ax + x,
          1.04,
          z,
          0.104,
          0.14,
          0.104,
        );
        box(
          col === Math.floor(product * 256) % 16 && product < 1 ? p.gold : p.pearl,
          x,
          1.17 + lift * 0.58,
          bz + z,
          0.104,
          0.14,
          0.104,
        );
        if (i < 256 * product)
          bank.put(cube, flash ? p.gold : p.emerald, 2.34 + x, 1.05, z, 0.104, 0.16, 0.104);
      }
      label('Grid A', ax, 0.98, 1.74, 1.8, 0.28, true);
      label('Grid B', 0, 1.32 + lift * 0.58, bz - 1.56, 1.8, 0.28, true);
      if (product > 0) {
        frame(p.emerald, 2.34, 1.07, 0, 1.96, 1.96);
        label('Grid C', 2.34, 0.98, 1.74, 1.8, 0.28, true);
      }
      if (t >= 27.12) title('GEMM · General Matrix Multiply');
    } else {
      const pack = run(38.48, 40.4),
        sweep = run(40.8, 41.68);
      box(p.brass, 0, 1.52, -1.91, 0.58, 0.54, 0.58, Math.PI / 4);
      label('Router', 0, 1.85, -1.65, 2, 0.26, true);
      for (const [i, rows] of [7, 2, 11, 4].entries()) {
        const x = (i - 1.5) * (2.31 - 0.48 * pack);
        const flow = run(35.84, 37.68);
        if (flow < 1) box(p.gold, x * flow, 1.53, -1.91 + 1.38 * flow, 0.18, 0.18, 0.18);

        const z = 0.15 + 0.6 * sweep;
        const ready = [36.16, 36.8, 37.44, 37.68][i];
        if (pack < 1) frame(t < ready ? p.idle : p.silver, x, 1.04, z, 1.82, 2.28);
        if (t < ready) continue;
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < 8; c++) {
            const lit = sweep > 0 && sweep < 1 && r / rows < sweep;
            box(
              lit ? p.mint : c < 4 ? p.ceramic : p.emerald,
              x + (c - 3.5) * 0.177 + (c < 4 ? -0.06 : 0.06),
              1.21,
              z + 0.91 - r * 0.18,
              0.15,
              0.18,
              0.15,
            );
          }
        label('Expert ' + (i + 1), x, 1.28, z + 1.36, 1.64, 0.24, true);
      }
      if (pack > 0)
        frame(p.brass, 0, 1.35 + 1.4 * (1 - pack), 0.15 + 0.6 * sweep, 9.15 - 1.82 * pack, 2.29);
      if (t >= 42.24) title('Grouped GEMM · One Sweep');
      else if (t >= 36.8) title('Uneven Expert Batches');
    }
    if (t >= 33.52) label('Tensor Cores', 0, 0.43, 2.42, 3, 0.29, true);
  }
  function memory() {
    deck(-2.9, 4, 3, p.brass);
    deck(3.6, 2.36, 3.42, p.steel);
    box(p.emerald, -2.9, 0.84, 0, 3.8, 0.3, 2.7);
    for (let i = 0; i < 8; i++) {
      box(p.glass, 3.6, 0.82 + i * 0.24, 0, 2.16, 0.19, 3.13);
      box(p.silver, 3.6, 0.94 + i * 0.24, 0, 2.22, 0.04, 3.18);
    }
    for (const z of [-0.34, 0.34]) box(p.silver, 0.74, 1.06, z, 3.48, 0.11, 0.09);
    const fused = run(59, 60.32),
      local = run(60.72, 62);
    const trips = [
      [46.48, 47.28, 47.36, 48.08],
      [48.16, 49.04, 49.2, 49.92],
      [50, 50.8, 50.8, 51.6],
    ];
    for (let i = 0; i < 3; i++) {
      const x = -2.9 + (i - 1) * (1.2 - 0.22 * fused);
      const [a, b, c, d] = trips[i];
      const active =
        (t >= [45.04, 48.08, 49.92][i] && t < a) ||
        (t >= 60.72 && t < 62.08 && Math.round(2 * local) === i);
      box(fused === 1 ? p.emerald : p.terracotta, x, 1.34, 0, 1 - 0.06 * fused, 0.68, 1.38);
      box(active ? p.warm : p.brass, x, 1.7, 0, 0.79, 0.04, 0.1);
      label('Step ' + (i + 1), x, 1.42, 0.7, 0.97, 0.2, true);
      if (t >= a && t < d) {
        const u = run(a, b) - run(c, d);
        box(p.redGlass, -0.86 + 3.04 * u, 1.45, 0, 0.62, 0.63, 0.62);
        for (let j = 0; j < 7; j++)
          for (const s of [-1, 1])
            box(
              Math.abs(j / 6 - u) < 0.2 ? p.laser : p.brass,
              -0.65 + j * 0.45,
              1.13,
              0.09 * s,
              0.26,
              0.04,
              0.046,
              s * (t < c ? 1 : -1) * 0.76,
            );
      }
    }
    if (t >= 51.76) label('HBM', 3.6, 2.08, 1.78, 1.9, 0.38, true);
    if (t >= 57.92) label('SRAM', -2.9, 0.56, 1.56, 2, 0.32, true);
    if (fused > 0) {
      frame(p.jadeGlass, -2.9, 1.81 + 1.18 * (1 - fused), 0, 3.18, 1.72);
      box(p.jadeGlass, -2.9, 1.81 + 1.18 * (1 - fused), 0, 3.1, 0.06, 1.64);
    }
    if (t >= 52.88) {
      const x = 2.08 - 5.96 * run(52.88, 55.12) + 1.96 * local + 4 * run(62.08, 63.12);
      box(p.gold, x, 1.92, 0, 0.78, 0.12, 0.29);
      box(p.warm, x, 1.99, 0, 0.21, 0.04, 0.3);
    }
    if (t >= 62.64) title('Kernel Fusion · 1 Trip on SRAM');
    else if (t >= 55.96) title('Tiny On-Chip Workbench');
    else if (t >= 51.76 && t < 52.88) title('3 Round Trips to HBM');
    else if (t >= 46.88 && t < 52.88) title('3 Round Trips to Main Memory');
  }
  function replay() {
    deck(-3.92, 2.02, 3, p.ceramic);
    deck(2.02, 5.86, 3, p.obsidian);
    box(p.ceramic, -3.92, 1.05, 0, 1.8, 0.73, 2.68);
    for (let i = 0; i < 8; i++) box(p.aluminum, -4.55 + i * 0.18, 1.43, 0, 0.084, 0.03, 1.7);
    label('Host Computer (Python)', -3.68, 2.24, -0.44, 3.5, 0.29);
    label('GPU Execution Timeline', 2.02, 2.24, -0.44, 5, 0.31);
    for (const z of [-0.26, 0.26]) box(p.silver, -1.91, 0.83, z, 2.12, 0.1, 0.08);
    const capture = run(75.08, 76),
      compress = run(76, 77.2);
    const pitch = 1.39 - 0.6 * compress;
    if (capture > 0) {
      frame(p.brass, 2.02, 1.39 + 1.54 * (1 - capture), 0, 3 * pitch + 1.05, 1.95);
      frame(p.steel, 2.02, 1.32 + 1.54 * (1 - capture), 0, 3 * pitch + 1.05, 1.95);
      if (compress === 1) frame(p.strip, 2.02, 1.46, 0, 3 * pitch + 1.05, 1.95);
    }
    function ticket(u: number, line: string) {
      const x = -3 + 2.1 * u;
      box(p.gold, x, 1.07, 0, 0.34, 0.36, 0.46);
      label(line, x, 1.59, 0, 1.65, 0.25, true);
    }
    const orders = [
      [66.96, 67.84, 68.24],
      [68.64, 69.36, 69.68],
      [69.76, 70.56, 70.8],
      [73.04, 73.48, 74.16],
    ];
    for (const [i, [start, end, finish]] of orders.entries()) {
      if (t >= start && t < end) ticket(run(start, end), String(i + 1));
      const x = 2.02 + (i - 1.5) * pitch;
      const lit =
        (t >= end && t < finish) || (t >= 78.16 && Math.floor(4 * run(78.16, 79.36)) === i);
      box(lit ? p.mint : t >= end ? p.emerald : p.steel, x, 1, 0, 0.79, 0.61, 1.43);
      box(lit ? p.warm : p.brass, x, 1.32, 0, 0.59, 0.03, 0.1);
      if (i < 3 && compress < 1) box(p.obsidian, x + pitch / 2, 0.95, 0, pitch - 0.79, 0.48, 1.43);
    }
    if (t >= 77.28 && t < 78.16) ticket(run(77.28, 78.16), '1 Launch');
    if (t >= 80.08) title('CUDA Graph · Direct GPU Replay');
    else if (t >= 78.16) title('Direct GPU Replay');
    else if (t >= 76.88) title('Fixed Sequence Recorded');
    else if (t >= 66.32 && t < 75.08) title('Host Dispatch Gaps');
    if (t >= 72.08 && t < 73.48) label('Idle', 2.02, 0.64, 1.57, 1.4, 0.28, true);
  }
  let opacity = 1;
  const shots = [threads, matrices, memory, replay];
  return {
    draw(time) {
      t = time;
      labels.forEach((m) => (m.visible = false));
      const x = clamp(rail.lookAt(t).x, 0, 42);
      shots.forEach((draw, i) => {
        [stage, bank] = stages[i];
        const distance = Math.abs(14 * i - x);
        stage.root.visible = distance < 14;
        if (!stage.root.visible) return;
        stage.root.position.x = 14 * i;
        opacity = clamp((0.9 - distance) / 0.65, 0, 1);
        stage.begin();
        bank.begin();
        draw();
        stage.end();
        bank.end();
      });
    },
    dispose() {
      scene.background = old;
      stages.flat().forEach((batch) => batch.dispose());
      labels.forEach(({ material }) => {
        material.map!.dispose();
        material.dispose();
      });
      labels.clear();
      cube.dispose();
      plane.dispose();
      disc.dispose();
    },
  };
};

export const foundation06Cinema: CinemaTourSpec = {
  id: 'foundations-f06',
  track: 16,
  title: 'Kernels, GEMM, Fusion & CUDA Graphs',
  duration,
  audio: { voiceover: '/audio/f06-vo.mp3', music: '/audio/f06-score.mp3', musicVolume: 0.16 },
  beats,
  rail,
  mount,
  glossary,
};
