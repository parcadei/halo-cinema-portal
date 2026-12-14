import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/jetbrains-mono';
import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { batches } from '../engine/batches';
import { CameraRail } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

// Scribe word onsets in milliseconds. Keep the transcript independent of local production files.
const beats: CinemaBeat[] = [];
function chapter(title: string, paragraph: string, lines: [number, string][]) {
  const start = beats.length ? lines[0][0] / 1000 : 0;
  beats.push({
    start,
    title,
    paragraph,
    captions: lines.map(([ms, line]) => [ms / 1000 - start, line]),
  });
}
chapter(
  'Three kinds of work',
  'Each [token] can look back through earlier text, visit a specialist, or update a fixed-size memory. Nemotron combines all three.',
  [
    [168, 'Nemotron 3.5 Lightning runs on'],
    [2648, 'eight AI chips, called H200 GPUs,'],
    [5928, 'blending three layers.'],
    [7608, 'One compares every word piece, or token,'],
    [10115, 'to past ones, called attention.'],
    [12248, 'One routes tokens to specialist teams,'],
    [14328, 'called Mixture of Experts.'],
    [16008, 'And one updates a tiny scratchpad'],
    [18088, 'chunk by chunk, called Mamba-2.'],
  ],
);
chapter(
  'The register ceiling',
  'Each worker has just 255 [registers]. Beyond that limit it has to fetch temporary values from [HBM].',
  [
    [20568, 'Inside each chip, every tiny worker gets at most'],
    [23368, '255 fast desk slots,'],
    [25888, 'called registers.'],
    [27128, 'The catch is that standard Mamba-2 needs'],
    [29368, 'more than 255,'],
    [31048, 'so live numbers spill down a long hall to'],
    [33368, 'slow warehouse memory, called HBM.'],
  ],
);
chapter(
  'Splitting the work',
  'The built-in [cuBLAS] library takes the big multiplies. A smaller [Triton] program can now update the scratchpad without spilling.',
  [
    [36068, 'To stop that spill, we split the job in two.'],
    [39008, "Heavy number grid math moves to the chip's"],
    [41008, 'built-in math library, called cuBLAS.'],
    [43448, 'That leaves the light scratchpad update to a'],
    [45568, 'custom chip program, written in Triton,'],
    [47688, 'fitting cleanly under 255 slots.'],
  ],
);
chapter(
  'Replaying instructions',
  'Instead of waiting for Python to issue each order, the chip replays a recorded sequence called a [CUDA Graph].',
  [
    [50568, 'Even then, the main control script in Python'],
    [52968, 'still sends each chunk one by one,'],
    [55088, 'leaving the chip idle between orders.'],
    [57368, 'Instead, we pack those steps onto a'],
    [59208, 'replayable hardware tape, called a CUDA Graph,'],
    [61888, 'so every waiting gap disappears.'],
  ],
);
chapter(
  'Eight chips in sync',
  'With [EP8], specialists live on eight chips. Merging tiny transfers lets [NVLink] carry messages while computation continues.',
  [
    [64508, 'Next, those specialist teams live on'],
    [66668, 'separate chips, called EP8.'],
    [69148, 'The catch is that scattered mini messages'],
    [71308, 'and host pauses stalled every chip.'],
    [73828, 'So we merge them into background waves over the'],
    [76068, 'fast chip bridge, NVLink,'],
    [77948, 'keeping all eight in sync.'],
  ],
);
chapter(
  'What to remember',
  'Saving every intermediate takes space. Recomputing everything takes time. [TapeSAC] chooses separately for the three layer types.',
  [
    [79968, 'While learning, each layer saves notes at'],
    [82108, 'different memory costs, so'],
    [83468, 'one blanket rule wastes speed or space.'],
    [86428, 'Instead, a smart planner picks what to keep'],
    [88508, 'or re-figure, called TapeSAC,'],
    [90988, 'holding peak memory to 45.5'],
    [93148, 'gigabytes, under a third of each chip.'],
  ],
);
chapter(
  'Smaller numbers',
  'One [grouped GEMM] handles many specialists. Guarded [FP8] halves the bytes per number with only a 0.06% mean training loss difference.',
  [
    [95548, 'Inside each expert layer, we'],
    [97388, 'bundle routed tokens into one unified grid'],
    [99788, 'multiply, a grouped GEMM.'],
    [101868, 'Then we shrink 16-bit decimals,'],
    [104028, 'BF16, to guarded 8-bit math,'],
    [106588, 'FP8, halving memory traffic'],
    [108588, 'while keeping training error within'],
    [110028, '0.06%, matching the original.'],
  ],
);
chapter(
  'Live throughput',
  'The eight chips process about a novel each second. The separate [LoRA] result measures tuning small adapters rather than the whole model.',
  [
    [113528, 'Together, these fixes double speed to'],
    [115468, '12,971.2'],
    [117948, 'tokens per second per chip,'],
    [119628, '103.8 thousand'],
    [121148, 'across all eight, a full novel every second.'],
    [124628, 'That is 2.035× faster,'],
    [127468, 'and 2.265×'],
    [129108, 'on adapter tuning, LoRA,'],
    [130828, 'at 45.5 gigabytes peak.'],
  ],
);

const duration = 133.5;
// Interpolate the viewing direction independently of the dolly. A chord between
// two orbit keys would otherwise pull the lens in and then back out.
class Dolly extends CameraRail {
  override position(t: number) {
    const focus = this.lookAt(t);
    return super
      .position(t)
      .sub(focus)
      .setLength(19.4 - (0.83 * t) / duration)
      .add(focus);
  }
}
const rail = new Dolly(
  [
    [0, -19, 22],
    [2.648, -14, 27],
    [5.928, -10, 32],
    [7.608, -8, 36],
    [12.248, -5, 41],
    [16.008, -3, 42],
    [20.568, 0, 44],
    [23.368, 2, 49],
    [31.848, 4, 43],
    [37.408, 5, 47],
    [42.408, 6, 49],
    [47.688, 7, 44],
    [50.568, 8, 38],
    [58.008, 9, 34],
    [64.508, 10, 39],
    [70.108, 6, 47],
    [74.308, 0, 48],
    [79.968, -7, 34],
    [83.468, -6, 27],
    [90.988, -2, 24],
    [95.548, 0, 37],
    [99.548, 2, 46],
    [102.388, 3, 34],
    [108.588, 5, 29],
    [113.528, 7, 32],
    [119.628, 10, 30],
    [125.068, 13, 27],
    [132.508, 16, 24],
    [duration, 16, 24],
  ].map(([t, yaw, pitch]) => {
    const v = new Vector3().setFromSphericalCoords(
      18,
      ((90 - pitch) * Math.PI) / 180,
      (yaw * Math.PI) / 180,
    );
    return { t, position: [v.x, v.y + 0.18, v.z], lookAt: [0, 0.18, 0], fov: 33 };
  }),
);

const ink = '#1c1f24',
  green = '#004d36',
  blue = '#184863',
  red = '#8c2d10',
  gold = '#684409',
  gray = '#333b45';
const unit = (u: number) => clamp(u, 0, 1);
const smooth = (u: number) => unit(u) ** 2 * (3 - 2 * unit(u));
const cycle = (x: number) => x - Math.floor(x);
// Invert the time coordinate of cubic-bezier(.22,1,.36,1).
function settle(x: number) {
  let u = unit(x);
  for (let i = 0; i < 4; i++)
    u -= ((0.58 * u * u - 0.24 * u + 0.66) * u - unit(x)) / (1.74 * u * u - 0.48 * u + 0.66);
  return 1 - (1 - u) ** 3;
}

export const nemotronCinema: CinemaTourSpec = {
  id: 'opt-nemotron',
  track: 3,
  title: 'Nemotron 3.5 Lightning',
  duration,
  beats,
  rail,
  audio: {
    voiceover: '/audio/opt-nemotron-vo.mp3',
    music: '/audio/nemotron-score.mp3',
    musicVolume: 0.16,
  },
  glossary: {
    token: 'A piece of text the model processes as one unit.',
    registers: 'The closest temporary storage available to a chip worker.',
    HBM: 'High-bandwidth memory shared across a chip. A round trip takes much longer than a register access.',
    cuBLAS: 'NVIDIA’s library of optimized matrix operations.',
    Triton: 'A language for writing custom GPU programs.',
    'CUDA Graph': 'A sequence of GPU operations recorded once and launched together.',
    EP8: 'Expert parallelism across eight chips, each hosting a different set of specialists.',
    NVLink: 'A high-speed connection between GPUs.',
    TapeSAC:
      'A dynamic program that balances saving intermediate results against computing them again.',
    'grouped GEMM':
      'One launch for multiple matrix multiplications, even when groups have different sizes.',
    FP8: 'An eight-bit floating-point format used here for selected expert calculations.',
    LoRA: 'Low-rank adaptation trains small additions to the model instead of updating all its weights.',
  },
  mount(scene, m) {
    const background = scene.background;
    const floor = new MeshStandardMaterial({
      color: '#cac4b9',
      roughness: 0.96,
      emissive: '#48413b',
    });
    // Diffuse contact penumbra on the ceramic itself, not a transparent shadow card.
    floor.userData.stageFloor = true;
    floor.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
 vec2 edge=max(abs((vUv-.5)*200.0)-vec2(5.08,2.12),0.0);
 float r2=dot(edge,edge);
 outgoingLight*=1.0-.43*exp(-9.0*r2)-.14*exp(-.8*r2);
 #include <opaque_fragment>`,
      );
    };
    Object.assign(floor, { defines: { STANDARD: '', USE_UV: '' } });
    scene.background = floor.color.clone().set(0xf5f3ee);
    const deck = batches(),
      rig = batches(),
      hud = batches();
    rig.root.name = 'Nemotron hardware';
    scene.add(deck.root, rig.root, hud.root);
    const box = new BoxGeometry(),
      round = new RoundedBoxGeometry(1, 1, 1, 1, 0.065),
      plate = new RoundedBoxGeometry(1, 1, 1, 1, 0.022),
      plane = new PlaneGeometry(),
      disc = new CylinderGeometry(0.5, 0.5, 1, 40),
      ball = new SphereGeometry(0.5, 16, 10),
      ring = new TorusGeometry(0.48, 0.02, 8, 64);
    const paint = (color: string) =>
      new MeshStandardMaterial({ color, metalness: 0.37, roughness: 0.33 });
    const frost = m.glass.clone();
    frost.opacity = 0.26;
    const jade = paint('#0f9d6e'),
      ocean = paint('#3b6e8c'),
      brass = paint('#c59b38'),
      rust = paint('#d65a31');
    // StageHost uses the HDR alpha channel to isolate emitters for Gaussian bloom.
    const emit = (color: string) => {
      const mat = paint(color);
      mat.emissive.set(color);
      mat.emissiveIntensity = 2;
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          '#include <opaque_fragment>\ngl_FragColor.a = 0.0;',
        );
      };
      return mat;
    };
    const glow = emit('#11da94'),
      amber = emit('#ffaf38'),
      hot = emit('#ff5020');
    const d = deck.put,
      p = rig.put;
    d(plane, floor, 0, -0.01, 0, 200, 200, 1, -Math.PI / 2);
    d(plate, m.obsidian, 0, 0.13, 0, 10.35, 0.26, 4.42);
    d(plate, m.silver, 0, 0.26, 0, 10.42, 0.08, 4.46);
    d(plate, m.steel, 0, 0.34, 0, 10.4, 0.12, 4.44);
    d(plate, m.obsidian, 0, 0.395, 0, 9.84, 0.03, 4.04);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const z = (i - 1.5) * 1.28;
        d(disc, m.silver, side * 5.05, 0.416, z, 0.17, 0.04, 0.17);
        d(box, m.obsidian, side * 5.05, 0.439, z, 0.107, 0.008, 0.026, 0, 0.77);
      }
      for (let i = 0; i < 80; i++)
        d(
          box,
          i % 10 ? m.aluminum : m.brass,
          (i - 39.5) * 0.12,
          0.405,
          side * 2.115,
          0.022,
          0.012,
          i % 10 ? 0.067 : 0.14,
        );
    }
    for (let i = 0; i < 58; i++)
      d(box, m.aluminum, (i - 28.5) * 0.158, 0.135, 2.21, 0.055, 0.125, 0.03);
    deck.end();
    const labels = new Map<string, MeshBasicMaterial>();
    function type(text: string, color: string, weight = 600) {
      const key = text + color + weight;
      let mat = labels.get(key);
      if (!mat) {
        const canvas = document.createElement('canvas'),
          ctx = canvas.getContext('2d')!;
        // Preserve the original plane bounds independently of the painted glyphs.
        ctx.font = weight + ' 80px "SF Pro Display", Inter, "Helvetica Neue", Arial, sans-serif';
        const width = Math.ceil(ctx.measureText(text).width) + 16;
        const hardware = color === '#ffffff';
        const mono = /^(?:[0-9/]|[A-Z]+\d)|^tok\/s/.test(text);
        const font = mono
          ? `${Math.min(weight, 600)} 160px 'JetBrains Mono Variable', ui-monospace, monospace`
          : `${Math.min(weight, 600)} 160px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif`;
        canvas.width = width * 2;
        const map = new CanvasTexture(canvas);
        map.colorSpace = SRGBColorSpace;
        map.anisotropy = 8;
        map.generateMipmaps = true;
        map.minFilter = LinearMipmapLinearFilter;
        const paint = () => {
          canvas.height = 112 * 2;
          ctx.font = font;
          if ('letterSpacing' in ctx) ctx.letterSpacing = '0.025em';
          if (!hardware) {
            ctx.shadowColor = 'rgba(248, 246, 240, 0.75)';
            ctx.shadowBlur = 8;
          } else {
            if (ctx.roundRect) {
              ctx.beginPath();
              ctx.roundRect(0, 10, canvas.width, canvas.height - 20, 44);
              ctx.fillStyle = 'rgba(10, 12, 18, 0.68)';
              ctx.fill();
            }
            ctx.shadowColor = 'rgba(8, 10, 16, 0.78)';
            ctx.shadowBlur = 14;
            ctx.shadowOffsetY = 3;
          }
          ctx.fillStyle = color;
          ctx.textAlign = 'center';
          ctx.fillText(text, width, 168, canvas.width - 32);
          map.needsUpdate = true;
        };
        paint();
        if (document.fonts && !document.fonts.check(font, text))
          document.fonts.load(font, text).then(paint, () => {}); // Keep the fallback on load failure.
        mat = new MeshBasicMaterial({
          map,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        });
        labels.set(key, mat);
      }
      return mat;
    }
    function print(text: string, x: number, z: number, width: number, y = 0.86, size = 0.26) {
      const mat = type(text, '#ffffff');
      const logicalWidth = mat.map!.image.width / 2;
      const w = Math.min(width, (logicalWidth * size) / 80);
      p(plane, mat, x, y, z, w, (w * 112) / logicalWidth, 1, -Math.PI / 2);
    }
    let t = 0;
    let entrance = 1;
    const rise = (start: number, length = 0.85) => settle((t - start) / length);
    const move = (start: number, end: number) => smooth((t - start) / (end - start));
    function line(
      text: string,
      x: number,
      y: number,
      size: number,
      max: number,
      color = ink,
      weight = 600,
    ) {
      const mat = type(text, color, weight);
      const width = mat.map!.image.width / 2;
      const w = Math.min(max, (width * size) / 80);
      mat.opacity = entrance;
      hud.put(plane, mat, x, y - 0.06 * (1 - entrance), 0, w, (w * 112) / width);
    }
    function legend(x: number, a: string, b: string, color = green, width = 3.85) {
      line(a, x, -2.19, 0.337, width, color, 700);
      line(b, x, -2.62, 0.25, width, gray, 500);
    }
    function pair(a: string, b: string, c: string, e: string, left = blue, right = green) {
      legend(-3, a, b, left, 5.65);
      legend(3, c, e, right, 5.65);
    }
    function title(text: string, color = ink) {
      line(text, 0, 2.76, t >= 125.068 ? 0.65 : 0.55, 12.2, color, 700);
    }
    function sled(network = false, final = false) {
      const wave = network ? move(74.308, 75.308) : final ? rise(119.628) : 0;
      const freeze = network ? rise(71.508, 0.68) * (1 - rise(73.828, 0.6)) : 0;
      const time = network ? t - clamp(t - 72.188, 0, 73.828 - 72.188) : t;
      const pulse = 0.5 + 0.5 * Math.cos(6 * (time - (network ? 79.068 : 121.868)));
      glow.emissiveIntensity = 1.35 + wave * pulse * 1.9;
      for (let i = 0; i < 8; i++) {
        const side = i < 4 ? -1 : 1,
          x = ((i < 4 ? i : 7 - i) - 1.5) * 2.4,
          z = side * 1.035;
        const live = final
          ? rise(114.588 + i * 0.12)
          : network
            ? rise(65.388 + i * 0.149)
            : rise(2.648 + i * 0.16);
        p(round, m.aluminum, x, 0.48, z, 2.24, 0.14, 1.66);
        p(round, m.steel, x, 0.56, z, 2.14, 0.08, 1.57);
        p(plate, brass, x, 0.61, z, 1.46, 0.055, 1.29);
        p(plate, m.obsidian, x, 0.684, z, 1.39, 0.1, 1.23);
        for (const s of [-1, 1]) {
          for (let j = -2; j <= 2; j++) {
            p(box, m.silver, x + s * 0.89, 0.63, z + j * 0.265, 0.245, 0.105, 0.201);
            p(box, m.steel, x + s * 0.89, 0.69, z + j * 0.265, 0.194, 0.026, 0.156);
          }
          for (let j = -5; j <= 5; j++)
            p(box, m.brass, x + j * 0.117, 0.615, z + s * 0.707, 0.055, 0.035, 0.097);
        }
        const on = live * (1 - freeze);
        p(plate, network ? brass : jade, x, 0.75, z, 1.27, 0.06, 1.1);
        p(plate, m.steel, x, 0.79, z, 1.19, 0.04, 1.02);
        if (on > 0)
          p(box, network && !wave ? amber : glow, x, 0.82, z + 0.354, 1.01 * on, 0.03, 0.059);
        print(
          network && t >= 65.388 ? 'E' + 8 * i + '–' + (8 * i + 7) : t >= 4.408 ? 'H200' : 'AI',
          x,
          z - 0.04,
          1.13,
          0.818,
          0.31,
        );
      }
      if (!network) return;
      // A closed racetrack with two straight lanes and semicircular end caps.
      const radius = 0.123,
        length = 9.32,
        total = 2 * (length + Math.PI * radius);
      for (const side of [-1, 1]) {
        p(box, m.silver, 0, 0.5, side * radius, length, 0.08, 0.135);
        p(disc, m.silver, (side * length) / 2, 0.5, 0, 0.373, 0.08, 0.373);
      }
      const scattered = rise(70.108, 0.58);
      for (let i = 0; i < 64 && scattered > 0; i++) {
        const elapsed = time - 70.108;
        const drift = Math.sin(i * 13.2) * 0.028 * Math.sin(elapsed * 3 + i);
        const distance =
          total *
          cycle(i / 64 + elapsed * 0.147 + drift * (1 - wave) + Math.max(0, t - 75.308) * 0.086);
        const side = distance < total / 2 ? 1 : -1;
        const u = distance % (total / 2);
        const bend = Math.max(0, u - length) / radius;
        const x = side * (Math.min(u, length) - length / 2 + radius * Math.sin(bend));
        const z = -side * radius * Math.cos(bend);
        const size = 0.107 * scattered * (1 - wave);
        if (size > 0) p(round, hot, x, 0.61, z, size, size, size);
        if (wave > 0)
          p(box, glow, x, 0.6, z, (i % 16 === 0 ? 0.12 : 0.311) * wave, 0.055, 0.127, 0, -bend);
      }
      if (freeze > 0) {
        p(round, m.redGlass, 0, 0.55 + freeze * 0.6, 0, 0.14, 1.35 * freeze, 3.83);
        p(box, hot, 0, 0.55 + freeze * 1.275, 0, 0.15, 0.063, 3.83);
      }
    }
    function hybrid() {
      if (t < 7.608) {
        sled();
        title(
          t < 2.648 ? 'Nemotron 3.5 Lightning' : t < 4.408 ? 'Eight AI chips' : '8× NVIDIA H200',
        );
        if (t < 5.928)
          line(
            t < 4.408 ? 'Hybrid language model' : '141 GiB of memory per chip',
            0,
            -2.5,
            0.34,
            11,
            gray,
          );
        else {
          const r = rise(5.928, 1.3);
          [ocean, brass, jade].forEach((mat, i) =>
            p(round, mat, -3.6, 0.86 + (0.32 + i * 0.47) * r, -1.035, 1.93 * r, 0.18, 1.42),
          );
          legend(-3.9, 'Compare', 'Past words', blue);
          legend(0, 'Route', 'Specialists', gold);
          legend(3.9, 'Update', 'Scratchpad');
        }
      } else if (t < 12.248) {
        title(t < 11.608 ? 'Compare each word with its past' : 'Every-word grid  ·  Attention');
        pair(
          t < 9.528 ? 'Word pieces' : 'Tokens',
          'One tile per word piece',
          'Comparisons',
          'One row per new piece',
          blue,
          blue,
        );
        const n = 4 + 4 * move(8.328, 10.488);
        for (let i = 0; i < 8; i++) {
          const s = unit(n - i),
            x = -4.35 + i * 0.58;
          if (s <= 0) continue;
          p(round, ocean, x, 0.62, 1.15, 0.51 * s, 0.32, 0.6);
          print(
            ['A', 'star', 'is', 'born', 'in', 'a', 'gas', 'cloud'][i],
            x,
            1.15,
            0.47 * s,
            0.79,
            0.2,
          );
          for (let j = 0; j <= i; j++) {
            const v = rise(7.848 + 0.25 * i + 0.036 * j, 0.53) * s;
            if (!v) continue;
            p(
              round,
              i === j ? m.silver : ocean,
              0.82 + j * 0.48,
              0.56,
              -1.55 + i * 0.44,
              0.435 * v,
              0.23,
              0.392 * v,
            );
            if (i === j) continue;
            const span = (i - j) * 0.58;
            for (let k = 0; k < 10; k++) {
              const a = (k * Math.PI) / 10,
                b = ((k + 1) * Math.PI) / 10;
              const dx = ((Math.cos(b) - Math.cos(a)) * span) / 2,
                dy = (Math.sin(b) - Math.sin(a)) * span * 0.39;
              p(
                box,
                m.silver,
                x - span / 2 + (span / 2) * Math.cos(a) + dx / 2,
                0.79 + span * 0.39 * Math.sin(a) + dy / 2,
                1.15 - i * 0.04,
                Math.hypot(dx, dy) + 0.01,
                0.024,
                0.024,
                0,
                0,
                Math.atan2(dy, dx),
              );
            }
          }
        }
      } else if (t < 16.008) {
        title(
          t < 14.648
            ? 'Send each token to a specialist'
            : 'Specialist router  ·  Mixture of Experts',
        );
        pair(
          'Incoming tokens',
          'Word pieces enter together',
          'Eight routes',
          'Each team handles a subset',
          blue,
          gold,
        );
        p(round, m.silver, -3.18, 0.52, 0, 2.76, 0.12, 0.42);
        p(disc, brass, -1.78, 0.72, 0, 1.28, 0.52, 1.28);
        p(disc, m.steel, -1.78, 1, 0, 1.05, 0.08, 1.05);
        p(round, amber, -1.78, 1.065, 0, 0.9, 0.054, 0.085, 0, (t - 12.488) * 3);
        for (let i = 0; i < 8; i++) {
          const z = (i - 3.5) * 0.47,
            angle = Math.atan2(z, 5.7);
          p(box, m.aluminum, 1.07, 0.56, z / 2, Math.hypot(z, 5.7), 0.095, 0.113, 0, -angle);
          p(round, brass, 4.15, 0.64, z, 0.94, 0.4, 0.39);
          const u = cycle((t - 12.488) * 0.57 + i * 0.375);
          if (u < 0.3) p(ball, ocean, -4.62 + u * 9, 0.82, 0, 0.245, 0.245, 0.245);
          else if (u >= 0.3)
            p(ball, amber, -1.78 + (u - 0.3) * 8.2, 0.777, (z * (u - 0.3)) / 0.7, 0.2, 0.2, 0.2);
        }
      } else {
        title(t < 19.368 ? 'Update one small scratchpad' : 'Fixed-size scratchpad  ·  Mamba-2');
        pair(
          '64 word pieces',
          'One chunk at a time',
          'Fixed memory',
          'Only the contents change',
          blue,
          green,
        );
        p(round, m.aluminum, 0, 0.48, 0, 9.15, 0.08, 2.18);
        p(round, jade, 0, 0.65, 0, 2.97, 0.39, 3.16);
        p(round, m.obsidian, 0, 0.85, 0, 2.76, 0.07, 2.94);
        for (let i = 0; i < 64; i++) {
          const x = (i % 8) - 3.5,
            z = (i >> 3) - 3.5;
          const active = cycle((t - 16.568) * 1.12 - x * 0.085);
          p(round, active < 0.14 ? glow : jade, x * 0.32, 0.958, z * 0.335, 0.279, 0.14, 0.294);
          for (let j = 0; j < 3; j++) {
            const u = cycle((t - 16.568) * 0.31 + j / 3),
              s = Math.min(1, Math.abs(u - 0.5) * 8, 10 * u, 10 * (1 - u));
            p(
              box,
              ocean,
              7.65 * u - 3.825 + x * 0.219,
              0.61,
              z * 0.219,
              0.189 * s,
              0.15,
              0.189 * s,
            );
          }
        }
      }
    }
    function desk() {
      const split = move(37.408, 38.168),
        overflow = move(29.368, 30.528) * (1 - rise(36.168));
      const count = Math.round(211 * move(22.408, 26.288) + 44 * move(28.008, 29.368));
      const filled = count * (1 - split) + 238 * move(44.248, 47.008);
      const x = -2.52 + 5.04 * split;
      p(round, m.steel, x, 0.56, 0, 4.54, 0.27, 3.83);
      p(plate, m.obsidian, x, 0.71, 0, 4.29, 0.06, 3.57);
      for (let i = 0; i < 255; i++) {
        const a = x + ((i % 17) - 8) * 0.245,
          b = (((i / 17) | 0) - 7) * 0.222,
          v = unit(filled - i);
        p(box, m.aluminum, a, 0.755, b, 0.21, 0.04, 0.19);
        if (v > 0)
          p(box, t >= 44.248 ? jade : m.pearl, a, 0.78 + 0.071 * v, b, 0.19, 0.142 * v, 0.172);
      }
      p(round, brass, x, 0.92, -1.8, 4.3, 0.264, 0.161);
      if ((t >= 23.368 && t < 36.068) || t >= 44.248) {
        const n = String(Math.round(filled)).padStart(3, '0');
        for (let i = 0; i < 3; i++)
          line(n[i], x + 0.212 * (i - 1) - 0.49, 2.165, 0.298, 0.21, ink, 700);
        line('/ 255', x + 0.335, 2.165, 0.298, 1, gray);
      }
      if (t < 37.808) {
        const s = 1 - move(37.208, 37.808);
        p(round, m.aluminum, 1.45, 0.52, 0, 3.52 * s, 0.11, 0.74);
        for (const side of [-1, 1])
          p(box, m.silver, 1.45, 0.62, side * 0.365, 3.52 * s, 0.1, 0.047);
        p(round, m.steel, 3.82, 0.41 + 0.38 * s, 0, 1.92, 0.75 * s, 3.02);
        for (let i = 0; i < 6; i++)
          p(plate, m.aluminum, 3.82, 0.41 + (0.24 + i * 0.127) * s, 0, 2, 0.054 * s, 3.08);
        p(plate, m.obsidian, 3.82, 0.41 + 0.984 * s, 0, 1.96, 0.052 * s, 3.04);
        print(t < 35.008 ? 'Memory' : 'HBM3e', 3.82, 0, 1.63 * s, 0.41 + 1.02 * s, 0.4);
        for (let i = 0; i < 9 && overflow > 0; i++) {
          const u = cycle(Math.max(0, t - 31.848) * 0.39 + i / 9);
          const travel = move(31.848, 32.808);
          const a = overflow * 0.228;
          p(
            round,
            rust,
            -0.49 + travel * (0.28 + 2.94 * (1 - Math.cos(u * Math.PI * 2)) * 0.5),
            1.06 + 0.23 * Math.sin(u * Math.PI * 2),
            (0.5 - u) * 2.92 * (1 - travel) + travel * 0.177 * Math.sin(2 * Math.PI * u),
            a,
            a,
            a,
          );
        }
      }
      const engine = rise(38.168);
      if (engine > 0) {
        for (let i = 0; i < 4; i++) {
          const a = -2.52 + ((i % 2) - 0.5) * 2.13,
            b = (i < 2 ? -1 : 1) * 0.91;
          p(disc, m.aluminum, a, 0.58, b, 1.8 * engine, 0.28, 1.8 * engine);
          p(disc, m.steel, a, 0.73, b, 1.67 * engine, 0.08, 1.67 * engine);
          for (let j = 0; j < 16; j++) {
            const angle = (j * Math.PI) / 8 + (t - 39.008) * (0.48 + 1.14 * rise(40.088));
            p(
              round,
              brass,
              a + 0.54 * Math.cos(angle) * engine,
              0.84,
              b + 0.54 * Math.sin(angle) * engine,
              0.49 * engine,
              0.14,
              0.112 * engine,
              0,
              0.42 - angle,
            );
          }
          p(disc, amber, a, 0.87, b, 0.55 * engine, 0.17, 0.55 * engine);
          p(disc, m.steel, a, 0.98, b, 0.4 * engine, 0.11, 0.4 * engine);
          for (let j = 0; j < 5 && t >= 40.088; j++) {
            const u = cycle((t - 40.088) * 0.9 + j * 0.2),
              s = 0.25 * Math.sin(Math.PI * u) * (1 - rise(43.448));
            if (s > 0) p(box, m.pearl, a + 0.52 * (1 - u), 2 - u, b, s, s, s);
          }
        }
      }
      if (t < 36.068) {
        title(
          t < 23.368
            ? 'One worker’s desk'
            : t < 29.368
              ? '255 fast slots per worker'
              : t < 31.848
                ? 'Mamba-2 needs more than 255 slots'
                : 'Overflow travels to slower memory',
          overflow ? red : ink,
        );
        pair(
          t < 23.368
            ? 'One chip core'
            : t < 26.288
              ? '255 desk slots'
              : overflow
                ? 'Overflow  ·  288+ needed'
                : '255 registers',
          t < 26.288 ? 'Hopper streaming multiprocessor' : 'Private storage per worker',
          t < 33.368 ? 'Warehouse memory' : '6,374.6 tok/s/GPU',
          t < 31.848
            ? 'Further from the worker'
            : t < 35.008
              ? 'Slow warehouse round trips'
              : 'Baseline with spills to HBM3e',
          overflow ? red : blue,
          gray,
        );
      } else {
        title(
          t < 37.408
            ? 'Stop the spill'
            : t < 43.448
              ? 'Split the job in two'
              : t < 47.688
                ? 'Only the light update stays'
                : 'Zero-spill Mamba-2',
        );
        if (t < 37.408)
          pair('Full desk', '255 registers', 'Warehouse memory', 'No more round trips');
        else
          pair(
            t < 42.408 ? 'Heavy grid math' : 'cuBLAS  ·  WGMMA',
            t < 47.688 ? 'Built-in matrix engine' : '0 bytes spilled to warehouse memory',
            t < 47.008 ? 'Scratchpad update' : '238 / 255 slots',
            t < 47.008 ? 'Custom chip program' : 'Triton  ·  17 slots free',
            gold,
          );
      }
    }
    function replay() {
      const pack = move(58.008, 60.248),
        tape = rise(59.208, 1.45);
      const tick = 7 * unit((t - 53.288) / (57.368 - 53.288));
      const cursor = Math.floor(tick) + smooth(cycle(tick) * 2);
      const run = cycle((t - 60.968) * 0.78);
      title(
        t < 55.088
          ? 'One order at a time'
          : t < 57.368
            ? 'The chip waits between orders'
            : t < 60.968
              ? 'Record the steps on hardware'
              : 'CUDA Graph  ·  Replay without gaps',
      );
      pair(
        t < 59.208 ? 'Control script' : 'One launch trigger',
        t < 52.488
          ? 'Computer sends orders'
          : t < 59.208
            ? 'Python on the CPU'
            : 'Replayable hardware tape',
        'Chip queue',
        t < 55.088
          ? 'Work runs on the GPU'
          : t < 58.008
            ? 'Red spaces are idle waits'
            : t < 60.968
              ? 'Pack the steps together'
              : 'No waiting between steps',
        tape ? gold : blue,
        t >= 55.088 && t < 58.008 ? red : green,
      );
      for (const s of [-1, 1]) {
        p(round, m.aluminum, 0, 0.57, s * 1.08, 9.48, 0.23, 1.06);
        p(plate, m.obsidian, 0, 0.708, s * 1.08, 9.24, 0.069, 0.89);
      }
      for (let i = 0; i < 8; i++) {
        const x = (i - 3.5) * 1.12;
        p(
          round,
          i === 0 && pack ? brass : ocean,
          x,
          0.82,
          -1.08,
          0.77 * (i ? 1 - 0.88 * pack : 1),
          0.18,
          0.57,
        );
        const a = x - 0.26 * (1 - pack);
        p(round, jade, a, 0.93, 1.08, 0.58 + 0.51 * pack, 0.38, 0.793);
        if (t >= 60.968) {
          const light = unit(run * 8 - i);
          if (light > 0)
            p(box, glow, a - 0.52 * (1 - light), 1.13, 1.08, 1.04 * light, 0.034, 0.135);
        }
        if (i < 7 && pack < 1) {
          const s = rise(55.088) * (1 - pack);
          if (s > 0)
            for (const side of [-1, 1]) {
              p(box, hot, x + 0.3, 0.76, 1.08 + side * 0.374, 0.48 * s, 0.04, 0.04);
              p(box, rust, x + 0.3 + side * 0.22 * s, 0.77, 1.08, 0.039, 0.045, 0.76);
            }
        }
      }
      const x = -3.92 + 1.12 * Math.min(cursor, 7) * (1 - pack);
      p(round, tape ? amber : m.pearl, x, 1.046, -1.08, 0.69, 0.28, 0.54);
      if (t >= 53.288 && t < 57.368) {
        const u = cycle(tick);
        const size = 0.215 * Math.sin(u * Math.PI);
        p(ball, amber, x, 0.965, -1.08 + 2.16 * u, size, size, size);
      }
      if (tape > 0) p(plate, m.glass, 0, 2.16 - 0.966 * tape, 1.08, 9.3 * tape, 0.119, 1.023);
      if (t >= 60.968) p(round, glow, 8.96 * (run - 0.5), 1.33, 1.08, 0.102, 0.112, 1.01);
    }
    function fabric() {
      sled(true);
      title(
        t < 67.948
          ? 'Specialists live on separate chips'
          : t < 70.108
            ? 'Eight-way expert split  ·  EP8'
            : t < 71.508
              ? 'Scattered messages'
              : t < 73.828
                ? 'A host pause stalls every chip'
                : t < 77.148
                  ? 'Merge messages into a single wave'
                  : 'NVLink  ·  Eight chips in sync',
      );
      pair(
        '8× H200',
        'Eight specialists per chip',
        t < 70.108 ? 'Chip bridge' : t < 73.828 ? 'Small transfers' : 'Background transfers',
        t < 71.508
          ? 'Messages between teams'
          : t < 73.828
            ? 'Host computer pause'
            : 'No host pause stalls',
        gold,
        t >= 70.108 && t < 73.828 ? red : green,
      );
    }
    function memory() {
      const cut = rise(83.708),
        plan = move(86.428, 88.668),
        tank = move(90.988, 91.548);
      title(
        t < 83.468
          ? 'What should each layer save?'
          : t < 86.428
            ? 'One rule wastes time or space'
            : t < 89.708
              ? 'Keep expensive work. Redo cheap work.'
              : t < 92.148
                ? 'TapeSAC  ·  Three-way memory planning'
                : '45.5 GiB peak  ·  Under one third',
      );
      const heights = [0.72, 1.72, 2.23],
        costs = [0.43, 2.32, 1.25];
      const names = ['Mamba-2', 'Attention', 'Experts'],
        actions = ['Recompute', 'Keep in memory', 'Keep selectively'];
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * (3.22 - 1.03 * tank) - 1.29 * tank;
        const mat = [jade, ocean, brass][i];
        p(round, m.aluminum, x, 0.57, 0, 2.14, 0.24, 2.39);
        p(round, m.obsidian, x, 0.714, 0, 2.01, 0.08, 2.25);
        for (let j = 0; j < 2; j++) {
          const h = (j ? costs : heights)[i] * 0.76 * rise(80.668 + 0.38 * i, 1.24);
          p(round, frost, x + (j - 0.5) * 0.88, 1.69, 0, 0.814, 1.86, 1.46);
          if (h > 0) {
            const v = h * (j ? 1 : 1 - plan * [0.86, 0, 0.52][i]);
            p(round, j ? m.silver : mat, x + (j - 0.5) * 0.88, 0.764 + v / 2, 0, 0.739, v, 1.38);
            for (let k = 1; k < v / 0.23; k++)
              p(box, m.steel, x + (j - 0.5) * 0.88, 0.764 + k * 0.23, 0.001, 0.748, 0.019, 1.39);
          }
        }
        if (cut > 0) {
          const y = 1.6 + [-0.7, 0.5, -0.03][i] * plan;
          p(round, plan ? mat : rust, x, y, 0.846, 3.22 * cut * (1 - 0.37 * tank), 0.096, 0.106);
          if (i < 2 && plan > 0) {
            const dh = [1.2, -0.53][i] * plan;
            p(box, mat, x + (3.22 - 1.03 * tank) / 2, y + dh / 2, 0.846, 0.07, Math.abs(dh), 0.106);
          }
        }
        if (t < 90.988)
          legend(
            (i - 1) * 3.64,
            names[i],
            t < 86.428 ? ['Small notes', 'Costly to repeat', 'Large notes'][i] : actions[i],
            [green, blue, gold][i],
          );
      }
      if (t < 90.988)
        line(
          t < 83.708
            ? 'Layer notes   /   Memory in color, recompute cost in silver'
            : t < 86.428
              ? 'Uniform cutoff'
              : 'Dynamic programming   /   One choice per layer type',
          0,
          2.19,
          0.218,
          10,
          gray,
        );
      else {
        const h = 1.91 * move(91.308, 91.868),
          level = h * (1 - (1 - 45.5 / 141) * move(91.868, 92.908));
        if (h > 0) {
          p(disc, m.aluminum, 3.64, 0.625, 0, 1.87, 0.39, 1.87);
          p(disc, m.jadeGlass, 3.64, 0.82 + h / 2, 0, 1.62, h, 1.62);
          p(disc, jade, 3.64, 0.82 + level / 2, 0, 1.56, level, 1.56);
          for (const frac of [49.1 / 141, 1])
            p(disc, frac === 1 ? m.silver : brass, 3.64, 0.82 + h * frac, 0, 1.694, 0.049, 1.694);
        }
        if (t < 92.148)
          pair(
            'Selective saving',
            'Three layer types',
            'Chip memory',
            '141 GiB total capacity',
            green,
            blue,
          );
        else
          pair(
            '4k × 1   ·   45.5 GiB',
            '6 pages   /   16k × 1: 49.1 GiB for 25 pages',
            '141 GiB per chip',
            '95.5 GiB free at the 4k peak',
            green,
            blue,
          );
      }
    }
    function experts() {
      if (t < 101.868) {
        title(
          t < 97.388
            ? 'Separate specialist jobs'
            : t < 100.788
              ? 'Bundle the tokens into one grid'
              : 'One multiply  ·  Grouped GEMM',
        );
        pair(
          'Routed tokens',
          'One group per specialist',
          'Shared matrix engine',
          'SonicMoE  /  QuACK',
          gold,
          blue,
        );
        for (let i = 0; i < 16; i++)
          for (let j = 0; j < 8; j++) {
            const u = move(97.388 + 0.057 * i, 99.788 + 0.049 * i);
            const x = (i - 7.5) * 0.487 + (1 - u) * ((i >> 2) - 1.5) * 0.48;
            const z = (j - 3.5) * 0.394 + (1 - u) * (j < 4 ? -0.26 : 0.26);
            const a = rise(98.988 + i * 0.092, 0.54);
            p(
              round,
              [brass, m.brass, brass, ocean][i >> 2],
              x,
              0.69 + (1 - u) * (0.34 + 0.32 * Math.sin(i * 6 + j)),
              z,
              0.452,
              0.39,
              0.362,
            );
            if (a > 0) p(box, amber, x, 0.895, z, 0.34 * a, 0.026, 0.057);
          }
      } else if (t < 108.588) {
        const gate = rise(105.348);
        title(
          t < 105.348
            ? 'Sixteen bits per number'
            : t < 107.548
              ? 'Guarded eight-bit math'
              : 'Half the memory traffic',
        );
        pair(
          t < 104.028 ? '16-bit decimals' : 'BF16  ·  16 bits',
          'From warehouse memory',
          t < 106.588 ? 'Precision guard' : 'SM90 FP8  ·  8 bits',
          'Into the matrix engine',
          blue,
          green,
        );
        p(round, m.aluminum, 0, 0.62, 0, 9.55, 0.31, 2.34);
        p(round, m.steel, 0, 0.79, 0, 9.33, 0.061, 2.17);
        for (const s of [-1, 1]) p(round, brass, 0, 1.38, s * 1.12, 0.57, 1.82, 0.28);
        p(round, brass, 0, 2.21, 0, 0.57, 0.25, 2.49);
        p(box, amber, 0, 2.14, 1.245, 0.42, 0.062, 0.05);
        for (let i = 0; i < 10; i++) {
          const u = cycle(i / 10 + (t - 101.868 + Math.max(0, t - 107.548)) * 0.24),
            x = (u - 0.5) * 9.08;
          const half = gate * smooth(0.5 + x * 2);
          const h = 0.804 * (1 - 0.5 * half) * Math.min(1, u * 19, (1 - u) * 19);
          if (h > 0) {
            p(round, half > 0.5 ? jade : ocean, x, 0.85 + h / 2, 0, 0.706, h, 1.78);
            p(box, m.pearl, x, 0.86 + h, 0, 0.062, 0.017, 1.56);
          }
        }
      } else {
        title(
          t < 110.028 ? 'Compare training error over 25 steps' : '0.06% mean loss difference',
          green,
        );
        pair(
          '16-bit original  ·  BF16',
          '25 steps   /   schematic trace',
          'Guarded 8-bit  ·  FP8',
          'Nearly identical training loss',
          blue,
          green,
        );
        // The receipt supplies a mean difference, not individual loss samples.
        const y = (i: number) => 0.905 + 1.75 * Math.exp(-i / 9) + 0.071 * Math.sin(2 * i);
        for (let i = 0; i < 25; i++) {
          const x = (i - 12) * 0.346;
          p(box, m.aluminum, x, 0.5, 0, 0.04, 0.12, i % 6 ? 0.32 : 0.81);
          if (i % 6 === 0) print(String(i + 1), x, 0.83, 0.6, 0.426, 0.297);
          if (t >= 108.588 && i <= 24 * move(108.588, 111.228)) {
            p(box, m.aluminum, x, (0.56 + y(i)) / 2, 0, 0.014, y(i) - 0.56, 0.017);
            p(ball, jade, x, y(i) + 0.049, 0.055, 0.079, 0.079, 0.079);
          }
          if (i === 24) continue;
          const u = unit(24 * move(108.588, 111.228) - i);
          if (!u) continue;
          const dy = y(i + 1) - y(i);
          for (let j = 0; j < 2; j++)
            p(
              box,
              j ? jade : ocean,
              x + 0.173 * u,
              y(i) + (dy * u) / 2 + j * 0.049,
              j * 0.055,
              Math.hypot(0.346, dy) * u + 0.01,
              0.052,
              0.063,
              0,
              0,
              Math.atan2(dy, 0.346),
            );
        }
        const a = rise(110.028);
        if (a > 0) {
          p(ring, m.silver, 3.08, 1.78, 0.68, 1.88 * a, 1.88 * a, 1.88 * a, -0.39);
          p(disc, frost, 3.08, 1.78, 0.68, 1.79 * a, 0.061, 1.79 * a, 1.18);
          for (const sign of [-1, 1])
            p(
              box,
              sign > 0 ? jade : ocean,
              3.08,
              1.78 + sign * 0.085,
              0.79,
              1.72 * a,
              0.052,
              0.038,
              0,
              0,
              -0.09,
            );
        }
      }
    }
    function hero() {
      sled(false, true);
      const win = move(114.588, 117.708);
      if (t < 119.628) {
        title(
          t < 115.468 ? 'Twice the training throughput' : '12,971.2 tokens per second per chip',
        );
        pair(
          '6,374.6 tok/s/GPU',
          'Baseline',
          t < 115.468 ? 'Optimized' : '12,971.2 tok/s/GPU',
          'Live training  ·  4k × 1',
          gray,
        );
        for (let i = 0; i < 2; i++) {
          const w = 4 * (i ? win : 6374.6 / 12971.2);
          const fade = 1 - move(118.508, 119.628);
          if (fade > 0) {
            const left = -4.24 + i * 4.5;
            p(round, frost, left + 2, 1.84, -1.22, 4.09 * fade, 0.325, 0.31);
            if (w > 0)
              p(
                round,
                i ? jade : m.aluminum,
                left + 2 + (w / 2 - 2) * fade,
                1.84,
                -1.22,
                w * fade,
                0.265,
                0.23,
              );
          }
        }
      } else {
        entrance = rise(t < 125.068 ? 119.628 : 125.068, 0.62);
        title(t < 125.068 ? '103.8k cluster tok/s' : '2.035× faster', green);
        if (t < 125.068)
          pair(
            '12,971.2 tok/s/GPU',
            'Live training',
            'Eight H200 GPUs',
            t < 122.588 ? 'Combined throughput' : 'A full novel every second',
          );
        else {
          legend(-4.48, '12,971.2', 'tok/s/GPU', ink, 2.9);
          legend(-1.49, '103.8k', 'cluster tok/s', ink, 2.9);
          legend(1.49, '2.035×', 'live speedup', green, 2.9);
          if (t >= 130.988) {
            entrance = rise(130.988, 0.55);
            legend(4.48, '45.5 GiB', 'peak memory', green, 2.9);
          } else legend(4.48, '8× H200', 'expert parallel', ink, 2.9);
          entrance = rise(127.628, 0.46);
          if (t >= 127.628)
            line(
              (t >= 130.188 ? 'LoRA' : 'Adapter tuning') +
                '   ·   2.265×   /   15,399.2 tok/s/GPU   /   40.4 GiB',
              0,
              2.085,
              0.28,
              11,
              gray,
            );
        }
      }
    }
    const scenes = [hybrid, desk, desk, replay, fabric, memory, experts, hero];
    const changes = [
      7.608, 12.248, 16.008, 20.568, 50.568, 64.508, 79.968, 95.548, 101.868, 108.588, 113.528,
    ];
    return {
      draw(time) {
        t = time;
        rig.begin();
        hud.begin();
        const chapter = beats.reduce((i, b, j) => (b.start <= t ? j : i), 0);
        entrance = rise(beats[chapter].start || 0.168, 0.45);
        const eye = rail.position(t),
          target = rail.lookAt(t);
        hud.root.position.copy(target).lerp(eye, 0.34);
        hud.root.lookAt(eye);
        hud.root.scale.setScalar(
          (0.66 * eye.distanceTo(target) * Math.tan((rail.fov(t) * Math.PI) / 360)) / 4.5,
        );
        line(
          t >= 125.068
            ? '8× H200 SXM   /   EP8     ·     0.06% LOSS DIFFERENCE     ·     LEAN 4.34 + Z3 VERIFIED'
            : '0' + (chapter + 1) + '    /    ' + beats[chapter].title.toUpperCase(),
          0,
          3.389,
          0.219,
          12,
          green,
          700,
        );
        // All subassemblies fold into the same socket. Lower the entire rig, including engravings.
        const at = changes.find((c) => Math.abs(t - c) < 0.55);
        const scale = at === undefined ? 1 : t < at ? smooth((at - t) / 0.42) : rise(at, 0.55);
        if (at !== undefined && t >= at) entrance = rise(at, 0.43);
        rig.root.position.y = 0.385 * (1 - scale);
        rig.root.scale.set(1, Math.max(0.0001, scale), 1);
        glow.emissiveIntensity = 2;
        scenes[chapter]();
        rig.end();
        hud.end();
      },
      dispose() {
        scene.background = background;
        for (const group of [deck, rig, hud]) group.dispose();
        for (const mat of labels.values()) {
          mat.map!.dispose();
          mat.dispose();
        }
        for (const resource of [
          floor,
          frost,
          box,
          round,
          plate,
          plane,
          disc,
          ball,
          ring,
          jade,
          ocean,
          brass,
          rust,
          glow,
          amber,
          hot,
        ])
          resource.dispose();
      },
    };
  },
};
