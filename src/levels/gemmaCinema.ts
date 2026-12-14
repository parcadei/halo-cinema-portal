import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  type Material,
  type Scene,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { batches } from '../engine/batches';
import { CameraRail, type CameraKey } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import type { createPalette } from '../engine/materials';
import { clamp } from '../engine/physics';

// Absolute Scribe seconds. Only the player uses chapter-relative offsets.
function chapter(
  start: number,
  title: string,
  paragraph: string,
  lines: CinemaBeat['captions'],
): CinemaBeat {
  return { start, title, paragraph, captions: lines.map(([time, line]) => [time - start, line]) };
}
const beats = [
  chapter(
    0,
    'Gemma 4 and the three walls',
    'Each layer combines an always-on dense block with eight specialist lanes. Two linked H200 GPUs face idle time, memory limits and a strict accuracy check.',
    [
      [0.12, 'Gemma 4 is a 26-billion-parameter language model'],
      [3.78, 'that splits every layer into two parts:'],
      [6.48, 'an always-on dense block'],
      [8.2, 'and a bank of specialist lanes called experts.'],
      [11.3, 'Training it across two linked H200 GPUs'],
      [14.32, 'hits three hard walls:'],
      [16.379, 'idle chips waiting on transfers,'],
      [18.44, 'memory crashes on long books,'],
      [20.36, 'and a hair-trigger accuracy check.'],
    ],
  ),
  chapter(
    23.2,
    'Speed first: Phase Split',
    '[Phase Split] runs dense math while [DeepEP] moves each [token] between chips. Both jobs use the same work queue.',
    [
      [23.4, "Let's fix speed first."],
      [25.28, 'Normally, both chips sit idle'],
      [27.34, 'while word pieces, called tokens,'],
      [29.66, 'cross the bridge between GPUs'],
      [31.5, 'in a shuffle called DeepEP.'],
      [33.92, 'Instead, we run that always-on dense block'],
      [36.74, 'while the transfer is still in flight'],
      [38.7, 'on the exact same work queue,'],
      [40.62, 'a schedule called Phase Split.'],
    ],
  ),
  chapter(
    42.76,
    'The memory wall',
    'At 512 numbers per slice, attention takes twice the usual space. Moving data to main memory over [PCIe] cuts speed by 41%.',
    [
      [42.96, 'Next comes the memory wall.'],
      [45.02, "Gemma 4's attention layers use slices"],
      [47.36, '512 numbers wide,'],
      [49.44, 'twice the normal size.'],
      [51.26, 'That crowds on-chip memory,'],
      [53.16, 'crashing long 8,000, 16,000,'],
      [56.02, 'and 32,000-token book-length documents.'],
      [59.42, 'Spilling those numbers'],
      [60.34, 'over the slow link to main computer memory,'],
      [62.68, 'called PCIe,'],
      [64.459, 'cuts speed by 41%.'],
    ],
  ),
  chapter(
    67.5,
    'Making room for books',
    'A [sliding window] limits reads to nearby tokens. [TapeSAC] keeps costly results and rebuilds cheap ones. All three books fit under 141 [GiB].',
    [
      [67.7, 'So we make room on the chip instead.'],
      [70.26, 'First, we reuse a compact grid,'],
      [72.56, 'so most layers read only nearby tokens,'],
      [75.28, 'called sliding window attention.'],
      [77.44, 'Then we save only the heavy attention results'],
      [79.94, 'and recalculate the cheap math on chip,'],
      [82.5, 'a technique called TapeSAC.'],
      [84.48, 'That trims 16.5 gigabytes off'],
      [87.1, 'five short 1,000-token documents'],
      [89.7, 'and 14.1 gigabytes off'],
      [91.72, 'one medium 4,000-token document,'],
      [94.34, 'fitting all three crashed book sizes'],
      [96.5, 'safely under the 141-gigabyte ceiling.'],
    ],
  ),
  chapter(
    99.76,
    'The surprise: one tick',
    'The faster kernels failed [Step-2]. Between one and two, [BF16] has 128 equal intervals. One interval is 0.0078125, or one [ULP].',
    [
      [99.96, 'Now comes the surprise.'],
      [101.8, 'Even with speed and memory solved,'],
      [104.1, 'fast GPU kernels failed'],
      [106.02, 'the strict second-step accuracy check.'],
      [108.82, 'To see why, picture numbers from one to two'],
      [111.52, 'on a coarse sixteen-bit steel ruler called BF16.'],
      [115.78, 'It holds only 128 ticks'],
      [118.36, 'spaced 0.0078125 apart.'],
      [122.66, 'So any number snaps to the nearest tick,'],
      [125.32, 'one smallest rounding step called one ULP.'],
    ],
  ),
  chapter(
    129.2,
    'One tick flips the router',
    'PyTorch rounds twice. An [FMA] rounds once. [Z3] found a one-tick difference that can change the [router] choice. [Inline PTX] restores both rounds in [fused RoPE]. The shortcut mixer avoids order-sensitive sums.',
    [
      [129.4, 'Computing a × b + c,'],
      [131.78, 'PyTorch rounds twice,'],
      [133.44, 'while the GPU compiler merges both'],
      [135.62, 'into a single round called FMA.'],
      [138.26, 'A math verifier called Z3'],
      [140.5, 'proved that one ULP difference'],
      [142.36, 'can tip a borderline token'],
      [144.0, 'into the wrong specialist lane,'],
      [145.96, 'sparking a domino cascade'],
      [147.42, 'across thirty layers.'],
      [149.34, 'So we used raw GPU instructions,'],
      [151.9, 'called inline PTX,'],
      [153.62, 'to force separate multiply and add rounds'],
      [156.08, 'inside the word position encoder,'],
      [158.02, 'called fused RoPE,'],
      [159.42, 'and kept the layer shortcut mixer'],
      [161.22, 'free of order-sensitive sums.'],
      [163.42, 'Both lock to 0.0 ULP dead center,'],
      [166.86, 'so the router never flips.'],
    ],
  ),
  chapter(
    168.68,
    'Gemma 4  /  The verdict',
    'The speed [geomean] is 1.072×. All three book sizes fit without manual switches. All seven accuracy checks pass, including [Step-2], with no exceptions.',
    [
      [168.88, 'Put all three fixes together'],
      [170.6, 'and two H200 GPUs hit'],
      [173.04, '1.072× overall speed,'],
      [176.16, 'rescue all three book-length document sizes,'],
      [179.04, 'need zero manual setup switches,'],
      [181.26, 'and pass all seven accuracy checks,'],
      [183.48, 'including the strict second-step check'],
      [185.68, 'with zero special exceptions.'],
    ],
  ),
];
const duration = 188.0;
// Each move finishes on the first word of the incoming shot.
const stations = [
  [0, 'chips'],
  [42.96, 'scratch'],
  [51.26, 'books'],
  [59.42, 'link'],
  [70.26, 'grid'],
  [84.48, 'gauges'],
  [94.34, 'rescue'],
  [99.96, 'ruler'],
  [129.4, 'rounds'],
  [138.26, 'witness'],
  [142.36, 'router'],
  [145.96, 'dominoes'],
  [149.34, 'gears'],
  [163.42, 'lock'],
  [166.86, 'correctRoute'],
  [168.88, 'verdict'],
  [176.16, 'checks'],
] as const;
const pitch = 5.74,
  move = 0.72;
function cameraKey(t: number, i: number): CameraKey {
  const u = Math.min(t / 185.96, 1),
    x = i * pitch;
  return {
    t,
    position: [x - 0.76, 14.6 + 1.4 * u, 17.4 + 1.2 * u],
    lookAt: [x, 0.36, 0],
    fov: 25.5,
  };
}
const rail = new CameraRail([
  cameraKey(0, 0),
  ...stations.slice(1).flatMap(([t], i) => [cameraKey(t - move, i), cameraKey(t, i + 1)]),
  cameraKey(185.96, stations.length - 1),
  cameraKey(duration, stations.length - 1),
]);
export const gemmaCinema: CinemaTourSpec = {
  id: 'opt-gemma',
  track: 7,
  title: 'Gemma 4: Speed, Memory, and the 0.0 ULP Knife-Edge',
  duration,
  audio: {
    voiceover: '/audio/opt-gemma-vo.mp3',
    music: '/audio/gemma-score.mp3',
    musicVolume: 0.16,
  },
  beats,
  rail,
  mount,
  glossary: {
    BF16: 'A 16-bit floating-point format with seven stored fraction bits.',
    ULP: 'Unit in the last place: the spacing between neighboring representable numbers.',
    router: 'The part of a mixture of experts model that chooses specialists.',
    token: 'One piece of text processed by the model.',
    FMA: 'Fused multiply-add: multiply and add before rounding once.',
    Z3: 'A solver that can find inputs proving two calculations disagree.',
    'Inline PTX': 'GPU instructions written directly into a kernel to specify rounding.',
    'fused RoPE': 'A combined operation that encodes word positions by rotating pairs of numbers.',
    'Phase Split': 'Schedule useful computation while data is in flight.',
    DeepEP: 'The library that exchanges tokens between chips for specialist processing.',
    PCIe: 'The link between the GPU and the main computer.',
    'sliding window': 'A moving range of nearby tokens used for attention.',
    TapeSAC: 'Selective activation checkpointing: keep costly results and recompute cheap ones.',
    GiB: 'A gibibyte is 1,073,741,824 bytes.',
    geomean: 'The geometric mean multiplies speed ratios and takes the corresponding root.',
    'Step-2': 'A strict comparison against the reference on the second training step.',
  },
};
const ink = '#141619',
  slate = '#37404b',
  blue = '#153f84',
  rust = '#932b15',
  green = '#0e5034',
  ochre = '#683c0a';
const pi = Math.PI;
function ease(a: number, b: number, t: number) {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
function mount(scene: Scene, p: ReturnType<typeof createPalette>) {
  const old = scene.background,
    paper = (scene.background = new Color('#f5f4f0'));
  const box = new BoxGeometry(),
    tile = new RoundedBoxGeometry(1, 1, 1, 2, 0.055),
    sphere = new SphereGeometry(1, 48, 32),
    disk = new CylinderGeometry(1, 1, 1, 64),
    ring = new TorusGeometry(1, 0.055, 12, 80),
    plane = new PlaneGeometry();
  const profile = new Shape();
  for (let i = 0; i < 96; i++) {
    const a = (2 * pi * (i - 0.5)) / 96,
      r = i % 4 < 2 ? 1.35 : 1.17;
    if (i === 0) profile.moveTo(r * Math.cos(a), r * Math.sin(a));
    else profile.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  profile.closePath();
  const cog = new ExtrudeGeometry(profile, {
    depth: 0.25,
    bevelSize: 0.023,
    bevelThickness: 0.025,
    bevelSegments: 3,
  });
  const floor = new MeshBasicMaterial();
  floor.color = paper;
  const cobalt = new MeshStandardMaterial({ color: '#2558a8', roughness: 0.32, metalness: 0.32 }),
    sage = new MeshStandardMaterial({ color: '#2e7d5b', roughness: 0.31, metalness: 0.3 }),
    brass = p.brass.clone(),
    glass = p.glass.clone();
  brass.metalness = 0.85;
  glass.opacity = 0.19;
  // StageHost selects radiance for its Gaussian bloom by HDR target alpha.
  function emitter(color: string) {
    const m = new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 3.8 });
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a = 0.0;',
      );
    };
    return m;
  }
  const spark = emitter('#ff4823'),
    amber = emitter('#ffae38'),
    ice = emitter('#358bff'),
    led = emitter('#32dd91');
  const lamps = Array.from({ length: 7 }, () => new PointLight(0xffffff, 0, 2.6, 2));
  const stages = [batches(), batches()],
    notes = new Group(),
    ground = new Mesh(plane, floor);
  ground.rotation.x = -pi / 2;
  ground.scale.setScalar(300);
  scene.add(ground, notes, ...lamps, ...stages.map((s) => s.root));
  let batch = stages[0],
    alpha = 1,
    t = 0,
    lit = 0;
  function light(m: MeshStandardMaterial, x: number, y: number, z: number, power = 1) {
    const lamp = lamps[lit++];
    lamp.color.copy(m.emissive);
    lamp.intensity = power * alpha;
    lamp.position.set(x, y, z).multiplyScalar(batch.root.scale.x).add(batch.root.position);
  }
  const labels = new Map<string, Mesh<typeof plane, MeshBasicMaterial>>();
  function text(
    line: string,
    x: number,
    y: number,
    size = 0.32,
    color = ink,
    max = 12.2,
    mono = false,
  ) {
    if (alpha <= 0) return;
    let key = line + color + mono;
    while (labels.get(key)?.visible) key += '+';
    let mesh = labels.get(key);
    if (!mesh) {
      const canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d')!;
      // Preserve the original plane bounds independently of the new glyph metrics.
      ctx.font = mono
        ? '500 72px "JetBrains Mono", Menlo, monospace'
        : '600 72px "SF Pro Display", Inter, "Helvetica Neue", Arial, sans-serif';
      const width = Math.ceil(ctx.measureText(line).width) + 20;
      canvas.width = width * 2;
      canvas.height = 104 * 2;
      ctx.scale?.(2, 2);
      ctx.font = mono || /^(?:E?\d[\d.,/×]*|[-+]?\d[\d.,]* (?:GiB|ULP))$/.test(line)
        ? "500 72px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "600 72px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0.025em';
      ctx.shadowColor = 'rgba(248, 246, 240, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, width / 2, 54, width - 20);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      map.generateMipmaps = true;
      map.minFilter = LinearMipmapLinearFilter;
      mesh = new Mesh(
        plane,
        new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }),
      );
      mesh.renderOrder = 5;
      mesh.name = line;
      notes.add(mesh);
      labels.set(key, mesh);
    }
    const width = mesh.material.map!.image.width / 2,
      scale = Math.min(size / 72, max / width);
    mesh.visible = true;
    // Keep the lower readouts above captions when the transport is visible.
    mesh.position.set(x, y < 0 ? y * 0.82 : y, 0);
    mesh.scale.set(width * scale, 104 * scale, 1);
    mesh.material.opacity = alpha;
  }
  function block(m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    batch.put(tile, m, x, y, z, w, h, d);
  }
  function ball(m: Material, x: number, y: number, z: number, r = 0.28) {
    batch.put(sphere, m, x, y, z, r, r, r);
  }
  function wheel(m: Material, x: number, y: number, z: number, r: number, h: number) {
    batch.put(disk, m, x, y, z, r, h, r);
  }
  function hoop(m: Material, x: number, y: number, z: number, r: number) {
    batch.put(ring, m, x, y, z, r, r, r, -pi / 2);
  }
  function pin(x: number, y: number, z: number) {
    wheel(p.silver, x, y, z, 0.105, 0.046);
    batch.put(box, p.steel, x, y + 0.024, z, 0.14, 0.01, 0.024, 0, 0.62);
  }
  function foot(line: string, color = ink) {
    text(line, 0, -3.09, 0.405, color);
  }
  function run(a: number, b: number) {
    return ease(a, b, t);
  }
  function ruler(lock = false) {
    const zoom = lock ? 1 : run(118.36, 121.82),
      gap = 10.5 / 128 + zoom * 1.52;
    const snap = lock ? run(163.76, 166.24) : run(123.52, 124.62);
    block(p.steel, 0, 0.26, 0, 11.1, 0.48, 2.48);
    for (let i = -5; i <= 5; i++) batch.put(box, brass, i, 0.34, 1.245, 0.08, 0.16, 0.02);
    block(p.silver, 0, 0.54, 0, 11, 0.14, 2.36);
    for (let i = -64; i <= 64; i++) {
      const x = i * gap;
      if (Math.abs(x) > 5.3) continue;
      const length = i % 16 === 0 ? 1.6 : i % 4 === 0 ? 1.12 : 0.7;
      const reveal = lock ? 1 : ease(115.9, 116.56, t - ((i + 64) / 128) * (117.68 - 116.56));
      if (reveal > 0 || i % 64 === 0) {
        const d = length * (i % 64 === 0 ? 1 : reveal);
        batch.put(box, p.obsidian, x, 0.616, 1.1 - d / 2, 0.022 + 0.041 * zoom, 0.012, d);
      }
    }
    if (!lock && t < 118.36) {
      if (t >= 110.76) text('1.0', -5.16, -2.06, 0.42);
      if (t >= 111.16) text('2.0', 5.16, -2.06, 0.42);
      const travel = run(109.82, 113.42);
      block(brass, 0, 0.77, -1.15, 0.44 + 10.06 * travel, 0.17, 0.17);
      for (const side of [-1, 1]) {
        const x = side * (0.22 + 5.03 * travel);
        block(brass, x, 0.77, -0.58, 0.15, 0.34, 1.04);
        block(p.steel, x, 0.74, -1.15, 0.42, 0.51, 0.42);
        pin(x, 1.02, -1.15);
      }

      foot(
        t < 109.82
          ? t < 105.64
            ? 'Speed and memory solved'
            : 'Step-2 accuracy check failed'
          : t < 112.2
            ? 'Steel number ruler'
            : t < 115.78
              ? 'BF16   /   16-bit numbers'
              : '128 equal steps from 1 to 2',
      );
      return;
    }
    const jaw = lock
      ? 1.5 * (1 - snap) + 0.34
      : Math.max(0.32, gap) + (5.25 - Math.max(0.32, gap)) * (1 - run(118.36, 119.46));
    const left = lock ? -jaw : -5.25 * (1 - run(118.36, 119.46));
    block(brass, (jaw + left) / 2, 0.84, -1.52, jaw - left + 0.4, 0.19, 0.24);
    for (const x of [left, jaw]) {
      block(brass, x, 0.86, -0.92, 0.13, 0.34, 1.4);
      block(p.steel, x, 0.88, -1.51, 0.31, 0.42, 0.42);
      pin(x, 1.1, -1.51);
    }
    if (lock) {
      for (const sign of [-1, 1])
        ball(
          sign < 0 ? cobalt : sage,
          sign * 1.12 * (1 - snap),
          1.01 + sign * 0.32 * (1 - snap),
          0.42 + sign * 0.31,
          0.31,
        );
      text('PyTorch   /   Reference', -3.6, 1.72, 0.31, blue);
      text('Inline PTX   /   GPU', 3.6, 1.72, 0.31, green);
      foot(
        t < 164.22 ? 'Forward and backward differences' : '0.0 ULP   ·   Exact bit match',
        green,
      );
    } else {
      text('Tick spacing   ·   1 / 128', 0, 1.95, 0.35, ochre);
      if (t >= 122.66) {
        const x = gap * (0.5 + 0.5 * snap),
          y = 1.02 + (1 - snap) * (0.66 + 0.09 * Math.sin((t - 122.66) * 5));
        const appear = run(122.66, 123.08);
        if (appear) {
          ball(cobalt, x, y, 0.48, 0.39 * appear);
          ball(glass, x, y, 0.48, 0.43 * appear);
        }
        light(ice, x, y + 0.38, 0.57, run(123.52, 124.18) * (1 - run(124.18, 125.32)));
        text('64', 0, -1.8);
        text('65', gap, -1.8);
      }
      foot(
        t < 122.66
          ? 'One tick   =   0.0078125'
          : t < 123.52
            ? 'A number cannot stay between ticks'
            : t < 127.16
              ? 'One tick   ·   Smallest rounding step'
              : '1 ULP   =   one tick',
        blue,
      );
    }
  }
  function router(ok = false) {
    const roll = ok ? run(166.98, 167.82) : run(143.58, 145.28);
    const fail = !ok && t >= 142.36;
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 1.25;
      const m = i === 3 ? sage : i === 4 && fail ? p.terracotta : p.silver;
      block(p.steel, x, 0.18, 0.38, 1.19, 0.34, 2.78);
      block(m, x, 0.38, 0.38, 1, 0.13, 2.74);
      for (const dx of [-0.52, 0.52]) block(p.pearl, x + dx, 0.49, 0.38, 0.062, 0.16, 2.71);
      text('E' + i, x * 1.05, -2.36, 0.29, i === 3 ? green : i === 4 && fail ? rust : ink);
    }
    const tilt = fail ? -0.021 * run(143.58, 144) : 0;
    batch.put(tile, brass, 0, 0.86, -1.18, 10.5, 0.16, 0.55, 0, 0, tilt);
    batch.put(box, p.steel, 0, 0.5, -1.18, 0.58, 0.58, 0.44, 0, 0, pi / 4);
    const x = (ok ? -1 : 1) * 0.625 * roll;
    ball(p.pearl, x, 1.3 - 0.52 * roll, -1.18 + 2.48 * roll, 0.345);
    if (fail && t >= 142.6 && t < 144.22) {
      const pulse = run(142.6, 143.58) * (1 - run(143.58, 144.22));
      for (let i = 0; i < 12; i++)
        ball(spark, -0.35 - i * 0.06, 1.32 + 0.16 * Math.sin(i * 2.4) * pulse, -1.18, 0.06 * pulse);
      light(spark, -0.48, 1.36, -1.1, 2 * pulse);
    }
    text(
      ok ? 'Token stays on course' : fail ? 'Borderline token' : 'Token   /   one word piece',
      0,
      1.93,
      0.35,
    );
    foot(
      ok
        ? 'Specialist 3   ·   No router flip'
        : fail
          ? t < 144.36
            ? 'One tick tips the router'
            : 'Router flip   ·   Specialist 4 instead of 3'
          : 'Eight specialist lanes   /   E0 to E7',
      fail ? rust : green,
    );
  }
  function rounds() {
    for (const side of [-1, 1]) {
      const x = side * 2.7,
        merged = side < 0;
      block(p.steel, x, 0.21, 0, 3.65, 0.4, 4.18);
      block(p.ceramic, x, 0.43, 0, 3.49, 0.1, 4);
      for (const dx of [-0.68, 0.68]) block(p.silver, x + dx, 0.52, 0, 0.085, 0.12, 4);
      for (const z of merged ? [0] : [-0.91, 0.91]) {
        const m = merged ? p.terracotta : cobalt;
        for (const dx of [-0.8, 0.8]) block(m, x + dx, 0.87, z, 0.24, 0.86, 0.33);
        block(m, x, 1.34, z, 1.84, 0.25, 0.33);
      }
      ball(
        p.pearl,
        x,
        0.83,
        -1.72 + 3.48 * (merged ? run(134.78, 136.38) : run(131.78, 132.78)),
        0.34,
      );
      text(
        merged ? 'Compiler   /   one round' : 'PyTorch   /   two rounds',
        x,
        2.03,
        0.35,
        merged ? rust : blue,
      );
      text(merged ? 'fma.rn.bf16' : 'round(round(a × b) + c)', x, -2.41, 0.29, ink, 5, true);
    }
    foot(
      t < 133.44
        ? 'Same inputs   ·   a × b + c'
        : t < 137.18
          ? 'Multiply and add merge into one operation'
          : 'FMA   ·   Fused multiply-add',
      rust,
    );
  }
  function dominoes() {
    for (let i = 0; i < 30; i++) {
      const x = (i - 14.5) * 0.342,
        a = 1.36 * ease(145.96, 146.46, t - (i * (147.84 - 146.46)) / 29);
      batch.put(
        tile,
        a > 0 ? p.terracotta : p.steel,
        x + 0.76 * Math.sin(a),
        0.093 + 0.76 * Math.cos(a),
        0.78,
        0.17,
        1.52,
        0.94,
        0,
        0,
        -a,
      );
    }
    for (let i = 0; i < 42; i++) {
      const x = (i - 21) * 0.22;
      batch.put(box, sage, x, 0.085, -1.55, 0.22, 0.12, 0.09);
      batch.put(
        box,
        p.terracotta,
        x,
        0.19,
        -1.55 - 1.18 * run(146.9, 148.26) * Math.pow(i / 42, 3),
        0.23,
        0.09,
        0.11,
      );
    }
    text('Step 1   /   Same route', -3.65, 1.97, 0.31, green);
    text('Step 2   /   Routes diverge', 3.65, 1.97, 0.31, rust);
    text('30 model layers', 0, -1.86);
    foot(t < 147.84 ? 'One wrong choice propagates' : 'STEP-2   /   Accuracy check failed', rust);
  }
  // The product is halfway between ticks 193 and 194. Ties go to even:
  // round before adding one tick and the final tick is 195, not 194.
  function witness() {
    block(p.obsidian, 0, 0.22, 0, 10.8, 0.4, 3.58);
    for (const x of [-2.55, 2.55]) {
      block(p.silver, x, 0.47, 0, 4.72, 0.14, 2.98);
      const m = x < 0 ? p.terracotta : cobalt;
      for (let i = 0; i < 9; i++) block(p.steel, x + (i - 4) * 0.48, 0.56, 0.21, 0.032, 0.04, 1.34);
      const mark = x + (x < 0 ? 0 : 0.48 * run(140.5, 141.36));
      block(m, mark, 0.69, 0.16, 0.15, 0.24, 2.2);
      text(
        x < 0 ? 'Merged   ·   1.515625' : 'Separate   ·   1.5234375',
        x,
        -2.28,
        0.32,
        x < 0 ? rust : blue,
      );
    }
    text('a = 1.0078125      b = 1.5      c = 0.0078125', 0, 1.89, 0.32, ink, 11, true);
    if (t >= 140.5) {
      wheel(ice, 0, 0.57, 0, 0.18, 0.14);
      light(ice, 0, 0.92, 0);
    }
    foot(
      t < 139.62
        ? 'Math verifier   /   a × b + c'
        : t < 140.5
          ? 'Z3   /   Rounding witness'
          : 'Z3 SAT   ·   Proven difference: 1 ULP',
      blue,
    );
  }
  function gears() {
    const fit = run(156.08, 158.36);
    for (const side of [-1, 1]) {
      const x = side * (1.32 + 1.78 * fit),
        a =
          side *
            (run(150.24, 151.04) +
              run(152.24, 155.64) * 2 +
              run(156.72, 159.42) +
              run(159.98, 161.22)) *
            0.7854 +
          (side === 1 ? pi / 24 : 0);
      const assembly = side < 0 ? run(150.54, 151.04) : run(151.04, 151.9);
      wheel(p.obsidian, x, 0.19, 0, 1.26 + 0.33 * fit, 0.34);
      hoop(p.silver, x, 0.37, 0, 1.17 + 0.32 * fit);
      if (assembly > 0) {
        const y = 0.46 + 1.12 * (1 - assembly);
        batch.put(cog, brass, x, y, 0, 1, 1, 1, -pi / 2, 0, a);
        hoop(p.aluminum, x, y + 0.295, 0, 0.96);
        for (let i = 0; i < 6; i++) {
          const angle = a + (i * pi) / 3;
          wheel(
            p.steel,
            x + 0.686 * Math.cos(angle),
            y + 0.292,
            -0.686 * Math.sin(angle),
            0.18,
            0.026,
          );
        }
        wheel(brass, x, y + 0.33, 0, 0.42, 0.2);
        wheel(p.steel, x, y + 0.46, 0, 0.26, 0.08);
        pin(x, y + 0.52, 0);
        batch.put(
          tile,
          p.silver,
          x + side * 1.54,
          0.62,
          0.22,
          0.76,
          0.19,
          0.22,
          0,
          0.25 + 0.09 * Math.sin(24 * a),
        );
        pin(x + side * 1.78, 0.74, 0.27);
      }
      if (t < 156.08) {
        text(side < 0 ? '1   Multiply and round' : '2   Add and round', side * 3, 1.98, 0.34);
        text(side < 0 ? 'mul.rn.bf16' : 'add.rn.bf16', side * 2.15, -2.05, 0.33, ochre, 5, true);
      } else {
        text(side < 0 ? 'Word position encoder' : 'Layer shortcut mixer', side * 3.25, 2, 0.34);
        text(
          side < 0 ? 'Fused RoPE   ·   256 / 512' : 'Residual add scale',
          side * 3.25,
          -2.05,
          0.32,
          blue,
        );
      }
    }
    const eject = 1 - run(149.34, 150.24);
    if (eject > 0)
      block(
        p.terracotta,
        0,
        1.12 + (1 - eject) * 1.48,
        0,
        3.55 * eject,
        0.48 * eject,
        1.65 * eject,
      );
    if (fit > 0.55) {
      wheel(p.steel, 0, 0.24, 0, 0.79 * fit, 0.48);
      hoop(cobalt, 0, 0.55, 0, 0.61 * fit);
      text('Exact mean', 0, -1.46, 0.26, slate);
    }
    foot(
      t < 150.24
        ? 'Replace the merged operation'
        : t < 152.24
          ? 'Two raw GPU instructions'
          : t < 156.08
            ? 'Inline PTX   /   Two separate rounds'
            : t < 159.42
              ? 'Encode word order'
              : t < 161.22
                ? 'Mix the layer shortcut'
                : 'No order-sensitive sums',
      ochre,
    );
  }
  function chips(final = false) {
    const schedule = final ? 1 : run(23.4, 25.28),
      z = -1.28 * schedule;
    for (const side of [-1, 1]) {
      const x = side * 3.63;
      block(p.steel, x, 0.19, z, 3.45, 0.35, 3.03);
      block(p.obsidian, x, 0.45, z, 3.25, 0.27, 2.9);
      for (const dx of [-1.45, 1.45]) for (const dz of [-1.25, 1.25]) pin(x + dx, 0.6, z + dz);
      for (let i = 0; i < 24; i++)
        for (const sign of [-1, 1])
          batch.put(box, brass, x + (i - 11.5) * 0.105, 0.6, z + sign * 1.34, 0.064, 0.045, 0.17);
      block(p.silver, x, 0.65, z, 2.6, 0.19, 2.31);
      block(final || t >= 6.48 ? cobalt : p.steel, x, 0.81, z - 0.51, 2.38, 0.18, 0.99);
      for (let i = 0; i < 4; i++)
        block(t >= 8.9 ? brass : p.steel, x + (i - 1.5) * 0.6, 0.81, z + 0.59, 0.51, 0.17, 0.98);
      text('GPU ' + (side < 0 ? '0' : '1') + '   /   H200 SXM', x, 1.73 + 0.58 * schedule, 0.314);
    }
    for (let i = -3; i <= 3; i++) {
      const row = z + i * 0.115;
      block(brass, 0, 0.39, row, 4, 0.088, 0.093);
      const x = 3.72 * ((((t - 12.18) * 0.63 + i * 0.13 + 30) % 1) - 0.5);
      if (t >= 12.18) {
        block(amber, x, 0.46, row, 0.36, 0.08, 0.083);
        if (i === 0) light(amber, x, 0.74, row);
      }
    }
    text('NVLink', 0, 1.09 + 0.58 * schedule, 0.3, ochre);
    if (final) return;
    if (t < 24.28) {
      if (t >= 6.48) text('Always-on dense math', -3.6, -2.12, 0.316, blue);
      if (t >= 8.9) text('8 specialist lanes', 3.6, -2.12, 0.316, ochre);
      foot(
        t < 12.18
          ? '26B parameters   /   Dense math + experts'
          : t < 14.32
            ? 'Two linked H200 GPUs'
            : t < 16.379
              ? 'Three walls to training'
              : t < 18.44
                ? '1   /   Chips wait for transfers'
                : t < 20.36
                  ? '2   /   Long books exhaust memory'
                  : t < 23.4
                    ? '3   /   A strict accuracy check'
                    : 'Speed   /   Keep both chips busy',
      );
    } else {
      const overlap = run(34.78, 38.7);
      const start = -4.93 + 1.55 * overlap;
      block(p.idle, 0, 0.07, 1.71, 10.1, 0.13, 1.41);
      block(brass, start + 1.62, 0.24, 2.02, 3.21, 0.21, 0.56);
      block(cobalt, start + 1.62 + 3.26 * (1 - overlap), 0.25, 1.38, 3.21, 0.25, 0.58);
      block(p.steel, start + 4.88 + 3.26 * (1 - overlap), 0.25, 1.7, 3.21, 0.28, 1.21);
      const transfer = run(27.62, 32.5) + run(34.78, 38.7);
      if (transfer % 1)
        block(amber, start + 0.1 + 3 * (transfer % 1), 0.38, 2.02, 0.12, 0.08, 0.52);
      text('Token transfer', start + 1.62, -2.48, 0.29, ochre);
      text(t < 34.78 ? 'Dense math idle' : 'Dense math', 0, -0.25, 0.28, blue);
      text('Specialists', start + 4.88 + 3.26 * (1 - overlap), -2.48, 0.29);
      foot(
        t < 32.5
          ? 'Chip waiting   /   No dense math during transfer'
          : t < 33.92
            ? 'DeepEP   /   Inter-chip token shuffle'
            : t < 38.7
              ? 'Run dense math during transfer'
              : t < 41.54
                ? 'One work queue   /   No extra streams'
                : 'Phase Split   ·   Same queue   ·   0 extra streams',
        blue,
      );
    }
  }
  function scratch() {
    const width = run(47.36, 49.44);
    block(p.steel, 0, 0.28, 0, 10.68, 0.54, 3.71);
    block(p.obsidian, 0, 0.56, 0, 10.12, 0.06, 3.32);
    for (let i = 0; i < 64; i++) {
      const h = i < 32 ? 1 : clamp(width * 32 - i + 32, 0, 1);
      if (h > 0)
        block(
          i < 32 ? cobalt : brass,
          (i - 31.5) * 0.153,
          0.62 + h * 0.23,
          0,
          0.139,
          0.51 * h,
          3.04,
        );
    }
    for (const x of [-5.17, 5.17]) for (const z of [-1.68, 1.68]) pin(x, 0.58, z);
    text('Fast on-chip scratchpad   /   228 KB', 0, 1.98, 0.34);
    text(
      width === 1 ? 'head_dim = 512' : width ? 'head_dim = 256 → 512' : 'head_dim = 256',
      0,
      -2.22,
      0.34,
      blue,
      8,
      true,
    );
    foot(
      t < 47.36
        ? 'Attention slice   ·   256 numbers wide'
        : '512 numbers   ·   Twice the normal width',
      ochre,
    );
  }
  function books(rescue = false) {
    const save = rescue ? run(94.34, 97) : 0;
    const cap = 2.05,
      rim = 2.52,
      perGiB = (cap - 0.22) / 141;
    block(glass, 0, cap, 0, 10.8, 0.055, 2.7);
    for (const side of [-1, 1]) {
      const x = side * 5.4;
      wheel(p.steel, x, 0.06, 0, 0.24, 0.12);
      block(brass, x, cap / 2, 0, 0.13, cap, 0.13);
      for (let gib = 10; gib < 140; gib += 10)
        block(p.steel, x, 0.22 + gib * perGiB, 0.07, gib % 50 ? 0.06 : 0.12, 0.022, 0.01);
      block(brass, x, cap, 0, 0.08, 0.08, 2.7);
      block(brass, 0, cap, side * 1.35, 10.88, 0.08, 0.08);
    }
    text('141 GiB   /   Chip memory ceiling', 0, 2.32, 0.29, ochre);
    [106.8, 109.7, 116.5].forEach((used, i) => {
      const x = (i - 1) * 3.62,
        start = [54.14, 55.02, 56.22][i];
      const fill = rescue ? 1 : run(start, [55.02, 56.02, 57.82][i]);
      const height =
        ((cap - 0.22) * (1.13 + i * 0.035) * (1 - save) + used * perGiB * save) *
        (0.29 + 0.71 * fill);
      wheel(p.steel, x, 0.12, 0, 1.24, 0.22);
      for (let j = 0; j < 16; j++)
        wheel(
          save > 0.6 ? sage : fill > 0.8 ? p.terracotta : p.silver,
          x,
          0.22 + (height * (j + 0.5)) / 16,
          0,
          1.055,
          height / 18,
        );
      wheel(glass, x, (rim + 0.1) / 2, 0, 1.14, rim - 0.1);
      hoop(p.silver, x, 0.25, 0, 1.14);
      hoop(p.silver, x, rim, 0, 1.14);
      text(['8K', '16K', '32K'][i] + ' tokens', x, -1.71, 0.34);
      if (save > 0.6) text(used + ' GiB', x, -2.26, 0.335, green);
      else if (fill > 0.8) text('OUT OF MEMORY', x, -2.26, 0.255, rust);
    });
    foot(
      save > 0.6
        ? '3/3 rescued   ·   All books fit'
        : t >= 53.16
          ? 'Out of memory   /   Book-length documents'
          : 'Book-length documents   /   Memory demand',
      save > 0.6 ? green : rust,
    );
  }
  function link() {
    const back = run(67.7, 68.96),
      loss = run(64.459, 66.02);
    for (const side of [-1, 1]) {
      const x = side * 4;
      block(p.obsidian, x, 0.23, 0, 2.45, 0.43, 3.28);
      for (let j = 0; j < 6; j++)
        block(side < 0 ? cobalt : p.silver, x, 0.57, (j - 2.5) * 0.46, 2.19, 0.29, 0.36);
      text(side < 0 ? 'GPU memory' : 'Main computer memory', x, 1.94, 0.31);
    }
    block(cobalt, 0, 0.29, -0.8, 5.7, 0.27, 0.94);
    for (let j = 0; j < 12; j++)
      block(ice, ((t * 4 + j * 0.47) % 5.64) - 2.82, 0.46, -0.8, 0.17, 0.08, 0.73);
    if (back < 1) {
      block(brass, 0, 0.34, 0.91, 5.7 * (1 - back), 0.12, 0.11);
      for (let j = 0; j < 12; j++)
        ball(
          amber,
          (-2.6 + j * 0.19 + (((t - 59.42) * 0.22) % 1)) * (1 - back),
          0.46,
          0.91,
          0.081 * (1 - back),
        );
    }
    if (back > 0) {
      hoop(ice, -4, 0.82, 0, 0.91 * back);
      light(ice, -4, 1.13, 0, back);
    }
    text('On chip   /   4.8 TB/s', 0, 1.08, 0.29, blue);
    text(back === 1 ? 'Recalculate on chip' : 'PCIe   /   64 GB/s', 0, -1.29, 0.31, ochre);
    block(p.idle, 0, 0.11, 2.29, 6, 0.19, 0.2);
    block(
      back === 1 ? cobalt : p.terracotta,
      -1.23 * loss * (1 - back),
      0.24,
      2.29,
      6 - 2.46 * loss * (1 - back),
      0.1,
      0.19,
    );
    foot(
      t < 64.459
        ? 'The slow link   ·   75× less bandwidth'
        : t < 67.7
          ? '-41% speed   ·   Offload rejected'
          : 'Keep cheap math on the GPU',
      t < 67.7 ? rust : blue,
    );
  }
  function grid() {
    const band = run(72.56, 75.74),
      scan = run(77.96, 81.84);
    const row = Math.floor(16 * run(71.06, 77.44));
    block(p.steel, -2.84, 0.14, -0.32, 4.82, 0.26, 4.82);
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        const near = i >= j && i - j < 4;
        const h = 0.06 + 0.22 * (near ? 1 : 1 - band);
        block(
          near ? (i === row ? brass : cobalt) : p.silver,
          -2.84 + (j - 7.5) * 0.29,
          0.27 + h / 2,
          (i - 7.5) * 0.29 - 0.32,
          0.269,
          h,
          0.269,
        );
      }
    block(p.steel, 2.86, 0.11, 0, 4.07, 0.21, 2.43);
    for (let i = 0; i < 10; i++) {
      const keep = i % 2 === 0,
        s = keep ? 1 : 1 - run(80.16, 82.5);
      if (!s) continue;
      const y =
        0.38 + Math.floor(i / 2) * 0.25 * (1 + (1 - run(80.16, 82.5))) + (keep ? 0 : 0.28 * s);
      block(keep ? cobalt : p.idle, 2.86, y, 0, 3.82 * s, 0.217 * s, 2.17 * s);
      if (keep && t >= 77.96) for (const x of [1.32, 4.4]) ball(brass, x, y, 1.08, 0.074);
    }
    if (scan > 0 && scan < 1) {
      block(ice, 2.86, 3.16 - 2.92 * scan, 1.17, 4, 0.042, 0.055);
      light(ice, 2.86, 3.16 - 2.92 * scan, 1.39);
    }
    text('Nearby-token grid', -2.84, 2.29, 0.335);
    text('Memory planner', 2.86, 2.45, 0.305);
    text('1,024 nearby tokens', -2.84, -2.35, 0.3, blue);
    text(t < 77.96 ? 'Attention + cheap math' : 'Keep attention', 2.86, -1.92, 0.32, blue);
    foot(
      t < 75.74
        ? 'Reuse the grid across layers'
        : t < 77.44
          ? 'Sliding-window attention'
          : t < 79.94
            ? 'Save the heavy attention results'
            : t < 83.44
              ? 'Recalculate cheap math on chip'
              : 'TapeSAC   ·   Save only expensive results',
      blue,
    );
  }
  function gauges() {
    for (const side of [-1, 1]) {
      const x = side * 2.95,
        short = side < 0,
        u = short ? run(85.1, 86.2) : run(89.9, 90.84);
      const r = 1.86;
      wheel(p.steel, x, 0.24, 0, r + 0.16, 0.47);
      wheel(p.ceramic, x, 0.5, 0, r, 0.1);
      hoop(brass, x, 0.57, 0, r);
      for (let j = 0; j <= 40; j++) {
        const a = (j - 20) * 0.119;
        batch.put(
          box,
          j < 10 ? sage : p.steel,
          x + 1.54 * Math.sin(a),
          0.574,
          -1.54 * Math.cos(a),
          0.045,
          0.04,
          j % 5 ? 0.15 : 0.32,
          0,
          -a,
        );
      }
      const a = 1.78 - 3.42 * u;
      batch.put(
        tile,
        cobalt,
        x + 0.68 * Math.sin(a),
        0.65,
        -0.68 * Math.cos(a),
        0.12,
        0.09,
        1.51,
        0,
        -a,
      );
      wheel(brass, x, 0.71, 0, 0.21, 0.22);
      text(short ? '5 short documents' : '1 medium document', x, 2.03, 0.34);
      text(short ? '1,000 tokens each' : '4,000 tokens', x, 1.54, 0.286, slate);
      text(
        short ? (u === 1 ? '109.4 GiB' : '126.0 GiB') : u === 1 ? '107.8 GiB' : '122.0 GiB',
        x,
        -2.35,
        0.33,
      );
      text(u ? (short ? '-16.5 GiB' : '-14.1 GiB') : 'Before', x, -2.99, 0.49, u ? green : slate);
    }
  }
  function verdict() {
    chips(true);
    const u = run(173.04, 174.56);
    for (const side of [-1, 1]) {
      const z = side < 0 ? 1.09 : 2.07;
      const w = side < 0 ? 8.55 : 8.55 * (1 + 0.072 * u);
      block(side < 0 ? p.silver : cobalt, (w - 9.17) / 2, 0.18, z, w, 0.32, 0.66);
    }
    text('5,967.5   /   Baseline', 0, -0.55, 0.28);
    text('6,399.2   /   Optimized', 0, -2.42, 0.28, blue);
    foot(
      t < 173.04
        ? 'Tokens per second per GPU'
        : '1.072× geomean   ·   Peak 1.105× at 2 × 2,000 tokens',
      blue,
    );
  }
  function checks() {
    const onsets = [181.42, 181.84, 182.16, 182.54, 183.02, 183.48, 183.96, 184.52];
    const values = ['0.0 ULP', '3/3', '0', '1.072×'];
    const names = ['Exact math', 'Books rescued', 'Setup switches', 'Geomean'];
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 2.9;
      const u = i === 2 ? run(179.04, 179.78) : i === 1 ? run(176.16, 176.9) : 1;
      block(u === 1 ? sage : p.silver, x, 0.14, -1.13, 2.7, 0.27, 0.24);
      text(names[i], x, 2.05, 0.291, slate);
      if (u) text(values[i], x, 1.32, 0.535, i === 3 ? blue : ink);
    }
    block(p.obsidian, 0, 0.24, 0.56, 10.9, 0.46, 1.64);
    onsets.slice(0, 7).forEach((time, i) => {
      const x = (i - 3) * 1.46,
        v = run(time, onsets[i + 1]);
      wheel(p.silver, x, 0.48, 0.56, 0.481, 0.1);
      wheel(p.steel, x, 0.55, 0.56, 0.406, 0.1);
      wheel(sage, x, 0.625, 0.56, 0.315, 0.105);
      if (v) wheel(led, x, 0.68, 0.56, 0.315 * v, 0.025);
      if (v) light(led, x, 0.93, 0.56, 0.43 * v);
    });
    text(
      t < 184.52 ? 'Seven accuracy checks' : '7/7 accuracy checks passed',
      0,
      -1.97,
      0.36,
      t < 184.52 ? slate : green,
    );
    foot(
      t < 184.52
        ? '8K   /   16K   /   32K tokens'
        : t < 185.96
          ? 'STEP-2 PASS'
          : '1.072×   ·   3/3 RESCUED   ·   STEP-2 PASS   ·   0 WAIVERS',
      green,
    );
  }
  const shots = {
    ruler,
    router,
    rounds,
    dominoes,
    witness,
    gears,
    lock: () => ruler(true),
    correctRoute: () => router(true),
    chips,
    scratch,
    books,
    link,
    grid,
    gauges,
    rescue: () => books(true),
    verdict,
    checks,
  };
  return {
    draw(time: number) {
      t = time;
      labels.forEach((mesh) => (mesh.visible = false));
      lamps.forEach((l) => (l.intensity = 0));
      lit = 0;
      const eye = rail.position(t),
        focus = rail.lookAt(t);
      notes.position.lerpVectors(eye, focus, 0.5);
      notes.lookAt(eye);
      notes.scale.setScalar((eye.distanceTo(focus) * Math.tan((rail.fov(t) * pi) / 360)) / 9);
      alpha = 1;
      const index = beats.reduce((last, b, i) => (b.start <= t ? i : last), 0);
      text(beats[index].title, 0, 3.07, 0.53, ink, 9.6);
      text('07 / 0' + (index + 1), -5.61, 3.07, 0.252, ochre, 1.32, true);
      for (const s of stages) s.begin();
      // Matched tabletop handoffs: both machines share the floor and light through the move.
      stations.forEach(([start, name], i) => {
        const end = stations[i + 1]?.[0] ?? Infinity;
        if (t < start - move || t >= end) return;
        const enter = i ? run(start - move, start) : 1,
          leave = Number.isFinite(end) ? run(end - move, end) : 0;
        const size = enter - leave;
        if (size <= 0) return;
        batch = stages[i % 2];
        batch.root.position.set(pitch * i, 0, 0);
        batch.root.scale.setScalar(size);
        alpha = ease(0.85, 1, size);
        shots[name]();
      });
      for (const s of stages) s.end();
    },
    dispose() {
      scene.background = old;
      scene.remove(notes, ground, ...lamps);
      for (const s of stages) s.dispose();
      labels.forEach(({ material }) => {
        material.map!.dispose();
        material.dispose();
      });
      for (const item of [
        box,
        tile,
        sphere,
        disk,
        ring,
        plane,
        cog,
        floor,
        cobalt,
        sage,
        brass,
        glass,
        spark,
        amber,
        ice,
        led,
        ...lamps,
      ])
        item.dispose();
    },
  };
}
