import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/jetbrains-mono';
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  LinearMipmapLinearFilter,
  Fog,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { batches } from '../engine/batches';
import { CameraRail } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

// Absolute Scribe onsets in seconds. Only the opening pre-roll starts before speech.
function chapter(
  title: string,
  paragraph: string,
  lines: CinemaBeat['captions'],
  start = lines[0][0],
): CinemaBeat {
  return {
    title,
    paragraph,
    dark: true,
    start,
    captions: lines.map(([t, line]) => [t - start, line]),
  };
}
const beats = [
  chapter(
    'A frozen model',
    'Keep the 30 billion weights fixed. Train only two thin strips beside each block. This is [LoRA].',
    [
      [0.106, 'Updating all thirty billion numbers in'],
      [2.466, 'Muse Glimmer thirty B'],
      [3.866, 'fills fifty-five point five gigabytes'],
      [6.106, 'of graphics chip memory before training starts.'],
      [8.986, 'Instead of changing that giant base weight block,'],
      [11.786, 'W, we freeze it and'],
      [13.146, 'bolt two thin strips, A and B, beside it.'],
      [16.506, 'That trains one hundred and twenty-eight'],
      [18.266, 'times fewer numbers, a shortcut called LoRA.'],
    ],
    0,
  ),
  chapter(
    'The memory limit',
    'Separate jobs send temporary results to main memory, or [HBM], and back. A 50-page document runs out of space.',
    [
      [21.426, 'The catch is, the default run crawls at'],
      [23.586, 'two thousand three hundred and nine point nine'],
      [25.706, 'word pieces, called tokens, per second.'],
      [28.586, 'Because A and B run separately,'],
      [30.346, 'they haul temporary math to slow main memory,'],
      [32.866, 'called H B M, and back,'],
      [34.786, 'while saved snapshots shatter the'],
      [36.506, 'one hundred and forty-one gigabyte ceiling'],
      [38.426, 'on a fifty-page, thirty-two-thousand-token document.'],
    ],
  ),
  chapter(
    'No round trip',
    'Merge both jobs on the fast workbench, or [SRAM]. The temporary result never leaves the chip.',
    [
      [42.206, 'Instead, we merge A and B'],
      [43.746, "on the chip's tiny fast workbench, called SRAM."],
      [47.106, 'Throwaway notes skip the cache,'],
      [48.666, 'and the next job overlaps the last.'],
      [50.786, 'So temporary math never crosses H B M,'],
      [53.226, 'lifting a short one-thousand-token article'],
      [55.386, 'by two point two one eight times.'],
    ],
  ),
  chapter(
    'Scoring in slices',
    'Cap extreme word scores with [softcap] and calculate prediction error a slice at a time.',
    [
      [57.706, 'Next, at the top, scoring'],
      [59.546, 'every word against the whole vocabulary'],
      [61.626, 'fills H B M with'],
      [62.666, 'raw word scores, called logits.'],
      [65.266, 'Instead, we stream tiny slices on-chip,'],
      [67.986, 'gently cap extreme scores, called softcap,'],
      [70.866, 'and measure prediction error with cross-entropy,'],
      [73.186, 'so that memory wall vanishes.'],
    ],
  ),
  chapter('One update wave', 'One [AdamW] update reaches all 728 strips using 16-bit numbers.', [
    [75.628, 'Once errors are measured, nudging all'],
    [77.868, 'seven hundred and twenty-eight adapter strips'],
    [79.948, 'one job at a time'],
    [81.028, 'leaves dead air between launches.'],
    [82.961, 'So we fuse them into one synchronized wave'],
    [85.108, 'in sixteen-bit math, called B F 16,'],
    [87.868, 'using one weight updater called AdamW,'],
    [90.295, 'pushing a six-page, four-thousand-token essay to'],
    [92.908, 'four thousand six hundred and forty-five point five'],
    [95.388, 'tokens per second.'],
  ]),
  chapter(
    'The hidden copies',
    'Randomly disabling connections during training is called [dropout]. With 8-bit numbers it costs 43 GiB in extra copies.',
    [
      [96.748, 'Then our audit caught a hidden trap.'],
      [99.148, 'We tried shrinking numbers to eight bits for speed,'],
      [101.588, 'called F P 8. The catch is,'],
      [103.788, 'randomly turning off five percent'],
      [105.348, 'of adapter connections during training,'],
      [107.268, 'called dropout, forces backup copies'],
      [109.468, 'adding forty-three gigabytes on a fifty-page document,'],
      [112.588, 'slamming into the one hundred and forty-one gigabyte ceiling.'],
      [115.588, 'So we cut that fragile path and'],
      [117.268, 'locked in clean, exact, pure B F 16.'],
    ],
  ),
  chapter(
    'Room for 50 pages',
    'Keep expensive snapshots and rebuild cheap ones with [TapeSAC]. All seven checks pass.',
    [
      [120.968, 'Finally, to fit that fifty-page,'],
      [122.748, 'thirty-two-thousand-token document,'],
      [124.748, 'a smart memory planner keeps slow attention snapshots'],
      [127.548, 'and rebuilds cheap layers on the fly, called TapeSAC.'],
      [130.788, 'So it fits safely at one hundred and one point eight gigabytes,'],
      [133.908, 'leaving thirty-nine point two gigabytes spare,'],
      [136.428, 'lifting Muse Glimmer to'],
      [137.388, 'four thousand one hundred and nineteen point two'],
      [139.628, 'tokens per second,'],
      [140.828, 'one point seven eight three times faster,'],
      [143.068, 'with all seven out of seven'],
      [144.508, 'exact math match checks passing green.'],
    ],
  ),
];

// Interpolate azimuth, elevation and radius independently so the crane never
// cuts the chord of an orbit and then has to zoom back out.
const duration = 147.5;
const keys = [
  [0, -26, 29, 0.72],
  [8.986, -18, 21, 1.4],
  [16.506, -10, 17, 1.75],
  [21.426, -8, 21, 1.6],
  [28.586, -5, 30, 1.5],
  [34.786, -2, 26, 1.55],
  [38.706, 1, 16, 1.95],
  [42.206, 2, 18, 1.9],
  [46.106, 5, 38, 0.85],
  [53.226, 9, 41, 0.75],
  [57.706, 10, 36, 0.85],
  [61.626, 11, 23, 1.55],
  [65.266, 12, 19, 1.75],
  [70.026, 13, 26, 1.25],
  [75.628, 14, 32, 1],
  [79.948, 15, 52, 0.55],
  [84.188, 16, 48, 0.6],
  [90.295, 17, 41, 0.7],
  [96.748, 18, 36, 0.7],
  [99.508, 19, 20, 1.8],
  [112.588, 21, 16, 1.95],
  [120.968, 22, 19, 1.8],
  [129.868, 23, 17, 1.85],
  [136.428, 24, 16, 1.9],
  [143.068, 25, 15, 1.85],
  [duration, 25.2, 15, 1.85],
].map<import('../engine/cameraRail').CameraKey>(([t, yaw, pitch, y]) => ({
  t,
  position: [(yaw - 25.2) * 0.62, pitch, 26 - (2 * t) / duration],
  lookAt: [0, y, 0],
  fov: 30.5,
}));
class Orbit extends CameraRail {
  position(t: number) {
    const { x, y, z } = super.position(t);
    return new Vector3()
      .setFromSphericalCoords(z, ((90 - y) * Math.PI) / 180, (x * Math.PI) / 180)
      .add(this.lookAt(t));
  }
}

const rail = new Orbit(keys);
export const metaCinema: CinemaTourSpec = {
  id: 'opt-meta',
  track: 4,
  title: 'Muse Glimmer 30B: Training the strips',
  duration,
  audio: {
    voiceover: '/audio/opt-meta-vo.mp3',
    music: '/audio/meta-score.mp3',
    musicVolume: 0.16,
  },
  beats,
  rail,
  mount,
  glossary: {
    LoRA: 'Low-rank adaptation trains two small matrices while the original weights stay fixed.',
    HBM: 'High-bandwidth memory is the large pool of memory beside the processor.',
    SRAM: 'Fast working memory inside the processor.',
    softcap: 'A smooth limit on extreme word scores.',
    AdamW: 'An optimizer that updates weights using recent gradients and separate weight decay.',
    dropout: 'Temporarily switching off random connections while training.',
    TapeSAC: 'A planner that saves expensive results and recomputes cheaper ones when needed.',
  },
};
const ivory = '#f3f4f6',
  mint = '#54efbd',
  gold = '#ffcb75',
  red = '#ff766e',
  slate = '#afc1d3';
const flat = -Math.PI / 2;
function smooth(u: number) {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

function mount(...[scene, m]: Parameters<CinemaTourSpec['mount']>) {
  const stage = batches(),
    type = batches(),
    p = stage.put;
  const before = scene.background;
  scene.background = new Color('#0b0d10');
  const previousFog = scene.fog;
  scene.fog = new Fog(scene.background, 31, 73);
  const bounce = new PointLight(0x10ffb2, 0, 6, 2);
  scene.add(stage.root, type.root, bounce);
  const box = new BoxGeometry(),
    plate = new RoundedBoxGeometry(1, 1, 1, 2, 0.035),
    pin = new CylinderGeometry(1, 1, 1, 24),
    ring = new TorusGeometry(1, 0.055, 10, 64),
    plane = new PlaneGeometry();
  const steel = m.silver.clone(),
    brass = m.brass.clone(),
    ice = m.silver.clone(),
    floor = m.obsidian.clone();
  steel.color.set('#7c8794');
  steel.metalness = 0.9;
  steel.roughness = 0.42;
  brass.color.set('#d4a853');
  brass.metalness = 0.85;
  brass.roughness = 0.25;
  ice.color.set('#bddef4');
  floor.color.set('#0b0d10');
  floor.userData.stageFloor = true;
  floor.roughness = 0.65;
  floor.envMapIntensity = 0.04;
  floor.emissive.set('#0c111a');
  function filament(color: string) {
    const material = m.emerald.clone();
    material.color.set(color);
    material.emissive.set(color);
    material.emissiveIntensity = 1.8;
    // StageHost reserves zero HDR alpha for the Gaussian bloom source.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a = 0.0;',
      );
    };
    return material;
  }
  const green = filament('#10b981'),
    amber = filament('#f59e0b'),
    crimson = filament('#ef4444');
  const fade = new MeshBasicMaterial({
    color: '#0b0d10',
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const owned: { dispose(): void }[] = [
    box,
    plate,
    pin,
    ring,
    plane,
    steel,
    brass,
    ice,
    floor,
    green,
    amber,
    crimson,
    fade,
  ];
  const letters = new Map<string, { mat: MeshBasicMaterial; aspect: number }>();
  function label(text: string, color: string, mono: boolean, hardware = false) {
    const key = color + mono + hardware + text;
    const found = letters.get(key);
    if (found) return found;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    // Preserve the original plane bounds independently of the painted glyphs.
    ctx.font = mono && !hardware
      ? '600 76px Menlo, monospace'
      : '600 80px "Helvetica Neue", Arial, sans-serif';
    const width = Math.ceil(ctx.measureText(text).width) + 12;
    const font = mono
      ? "600 152px 'JetBrains Mono Variable', ui-monospace, monospace"
      : "600 160px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
    canvas.width = width * 2;
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    map.generateMipmaps = true;
    map.minFilter = LinearMipmapLinearFilter;
    const paint = () => {
      canvas.height = 110 * 2;
      ctx.font = font;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0.025em';
      if (color === '#081411') {
        ctx.shadowColor = 'rgba(248, 246, 240, 0.75)';
        ctx.shadowBlur = 8;
      } else {
        if (hardware && ctx.roundRect) {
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
      ctx.textBaseline = 'middle';
      ctx.fillText(text, width, 110, canvas.width - 32);
      map.needsUpdate = true;
    };
    paint();
    if (document.fonts && !document.fonts.check(font, text))
      document.fonts.load(font, text).then(paint, () => {}); // Keep the fallback on load failure.
    const mat = new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    owned.push(map, mat);
    const result = { mat, aspect: canvas.width / canvas.height };
    letters.set(key, result);
    return result;
  }
  function engrave(
    text: string,
    x: number,
    y: number,
    z: number,
    h: number,
    color = ivory,
    rx = 0,
  ) {
    const { mat, aspect } = label(text, color, /^[AB]$|\d|^W +\//.test(text), true);
    p(plane, mat, x, y, z, h * aspect, h, 1, rx);
  }
  // 1600 by 900 optical reference, at half the focus distance like the Inkling titles.
  function title(
    text: string,
    x: number,
    y: number,
    h: number,
    color = ivory,
    right = false,
    mono = false,
    max = 750,
  ) {
    const { mat, aspect } = label(text, color, mono);
    const w = Math.min(max, h * aspect);
    type.put(plane, mat, x - 800 + (right ? -w : w) / 2, 450 - y, 0, w, w / aspect);
  }
  const rule = new MeshBasicMaterial({ color: '#506173', transparent: true, depthWrite: false });
  owned.push(rule);
  function header(section: string, headline: string, metric: string, accent = mint) {
    title(section, 170, 119, 26, accent, false, true);
    title('04   /   MUSE GLIMMER 30B', 1430, 119, 26, slate, true, true);
    title(headline, 168, time >= 140.828 ? 180 : 172, time >= 140.828 ? 88 : 65);
    title(metric, 1432, 172, 53, accent, true, true, 485);
  }
  function footer(left: string, right: string, accent = mint, progress = 0) {
    type.put(plane, rule, 0, -222, 0, 1260, 1.5);
    if (progress > 0)
      type.put(
        plane,
        accent === gold ? m.gold : m.mint,
        -630 + 630 * progress,
        -222,
        0,
        1260 * progress,
        3,
      );
    title(left, 170, 707, 35, ivory, false, false, 600);
    title(right, 1430, 707, 35, accent, true, true, 635);
  }
  function block(mat: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    if (h > 0.001 && w > 0.001 && d > 0.001) p(plate, mat, x, y, z, w, h, d);
  }
  function base() {
    p(plane, floor, 0, -0.53, 0, 760, 760, 1, flat);
    block(m.obsidian, 0, -0.32, 0, 12.6, 0.4, 4.8);
    block(steel, 0, -0.125, 0, 12.46, 0.055, 4.69);
    block(m.steel, 0, -0.055, 0, 12.4, 0.11, 4.62);
    for (const x of [-5.91, 5.91])
      for (const z of [-2, 2]) {
        p(pin, m.aluminum, x, 0.012, z, 0.095, 0.03, 0.095);
        p(box, m.obsidian, x, 0.03, z, 0.13, 0.01, 0.025, 0, 0.7);
      }
  }
  let time = 0;
  const cue = (a: number, b: number) => smooth((time - a) / (b - a));
  function weights() {
    const t = time,
      rise = 0.32 + 0.68 * cue(0.106, 3.866),
      down = 1 - cue(21.426, 22.226);
    const h = 3.95 * rise * down,
      freeze = cue(12.426, 13.786),
      shift = cue(8.986, 13.466);
    const x = -1.38 * shift;
    block(m.obsidian, x, h / 2, 0, 7.95, h, 3.45);
    for (let i = 0; i < 16; i++) {
      const row = (i + 0.5) / 16;
      block(row < freeze ? ice : steel, x, h * row, 0, 8, (h / 16) * 0.96, 3.5);
    }
    for (let i = -7; i <= 7; i++) p(box, m.steel, x + i * 0.5, h / 2, 1.752, 0.012, h, 0.008);
    if (freeze > 0 && freeze < 1) block(m.strip, x, freeze * h, 1.77, 8, 0.035, 0.02);
    block(m.steel, x, h * 0.53, 1.78, 4.8, Math.min(1.32, 2.7 * rise) * down, 0.1);
    engrave(
      t < 11.786 ? '30B weights' : t < 12.426 ? 'W   /   30B weights' : 'W   /   Frozen weights',
      x,
      h * 0.53,
      1.84,
      0.53 * down,
    );
    const fill = cue(3.866, 6.986);
    block(
      amber,
      x - 3.9 + (3.9 * fill * 55.5) / 141,
      0.25 * down,
      1.77,
      (7.8 * fill * 55.5) / 141,
      0.065 * down,
      0.04,
    );
    const light = cue(16.506, 18.586);
    for (let i = 0; i < 2; i++) {
      const join = i ? cue(13.786, 15.866) : cue(13.146, 15.466);
      if (!join) continue;
      const a = 3.39 + i * 1.17 + (1 - join) * 1.1,
        b = h * join;
      block(i ? m.emerald : brass, a, b / 2, 0, 0.94, b, 3.46);
      block(i ? green : amber, a, b / 2, 1.742, 0.055, b * (0.3 + 0.63 * light), 0.035);
      block(m.obsidian, a, b / 2, 1.78, 0.82, 0.91 * join * down, 0.1);
      engrave(i ? 'B' : 'A', a, b / 2, 1.84, 0.72 * join * down, i ? mint : gold);
      for (const side of [-1, 1])
        p(
          pin,
          m.silver,
          a,
          b + (0.04 + 0.32 * (1 - cue(15.466, 16.506))) * join * down,
          side * 1.32,
          0.13,
          0.11 * join * down,
          0.13,
        );
    }
    bounce.position.set(3, 2, 2.1);
    bounce.intensity = light * down * 3;
    if (t >= 21.426) return;
    header(
      '01   /   MODEL WEIGHTS',
      t < 8.986
        ? 'The cost of 30 billion'
        : t < 13.146
          ? 'Freeze the base'
          : t < 20.506
            ? 'Train only the strips'
            : 'LoRA adapters',
      t < 4.266 ? '30B' : t < 17.066 ? '55.5 GiB' : '128× fewer',
      t < 13.146 ? gold : mint,
    );
    footer(
      t < 13.146 ? 'One NVIDIA H200 SXM' : 'A  +  B    /    Trainable strips',
      t < 4.266
        ? 'Main memory   /   141 GiB'
        : t < 17.066
          ? 'Main memory   55.5 / 141 GiB'
          : '128× fewer numbers to train',
      gold,
      (fill * 55.5) / 141,
    );
  }

  // One physical ruler in all three memory sequences, including the 43 GiB ballast.
  function tower(scale: number, mode: 'baseline' | 'audit' | 'planner') {
    if (scale <= 0) return;
    const t = time,
      x = 3.43,
      unit = (4 * scale) / 141;
    const baseline = mode === 'baseline',
      plan = mode === 'planner';
    const fault = baseline
      ? cue(35.946, 38.026)
      : plan
        ? 0
        : cue(112.588, 113.388) * (1 - cue(115.908, 117.268));
    const backup = mode === 'audit' ? cue(108.668, 112.588) * (1 - cue(115.908, 117.268)) : 0;
    const scan = plan ? cue(124.988, 127.548) : 0;
    const rebuild = plan ? cue(127.788, 130.788) : 0;
    const extra = baseline
      ? 69.8 * cue(34.786, 35.946) + 27 * cue(35.946, 38.026)
      : 46.3 + 48 * cue(120.968, 124.028) * (1 - rebuild);
    for (const side of [-1, 1]) {
      block(steel, x + side * 2.14, 2 * scale, -1.38, 0.07, 4 * scale, 0.08);
      for (let i = 0; i <= 14; i++)
        block(
          m.silver,
          x + side * 2.14,
          i * 10 * unit,
          -1.3,
          i % 5 ? 0.1 : 0.24,
          0.024 * scale,
          0.04,
        );
    }
    for (let i = 0; i < 4; i++)
      block(crimson, x, (i + 0.5) * 10.75 * unit * backup, 0, 3.84, 10.2 * unit * backup, 2.46);
    let y = 43 * backup * unit;
    block(steel, x, y + 27.75 * unit, 0, 3.84, 55.5 * unit, 2.46);
    block(m.steel, x, y + 27.75 * unit, 1.24, 3.8, 0.63 * scale, 0.045);
    engrave('Base   55.5 GiB', x, y + 27.75 * unit, 1.27, 0.39 * scale);
    if (backup > 0.5) {
      block(m.steel, x, y * 0.5, 1.25, 3.12, 0.52 * scale, 0.03);
      engrave('Backup copies', x, y * 0.5, 1.28, 0.4 * scale);
    }
    y += 55.5 * unit;
    for (let i = 0; i < 8; i++) {
      const keep = ((plan ? 46.3 : extra) * unit) / 8;
      const cheap = plan ? ((extra - 46.3) * unit) / 8 : 0;
      block(
        baseline ? brass : scan * 8 > i || t < 120.968 ? m.emerald : steel,
        x,
        y + keep / 2,
        0,
        3.84,
        keep * 0.91,
        2.46,
      );
      if (scan * 8 > i) block(green, x, y + keep / 2, 1.24, 3.76, 0.025 * scale, 0.02);
      y += keep;
      block(ice, x, y + cheap / 2, 0, 3.84, cheap * 0.9, 2.46);
      y += cheap;
    }
    if (scan > 0 && scan < 1) block(m.strip, x, (55.5 + 94.3 * scan) * unit, 0, 4.25, 0.065, 2.85);
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.67;
      p(
        plate,
        m.glass,
        x + a * (1 + 0.2 * fault),
        scale * (4 + fault * (0.09 + 0.22 * Math.cos(i * 4))),
        0,
        0.67,
        0.095 * scale,
        2.98,
        0,
        0,
        fault * Math.sin(i) * 0.65,
      );
      block(fault > 0.2 ? crimson : m.pearl, x + a, 4 * scale, 1.5, 0.67, 0.045 * scale, 0.05);
    }
    if (plan && t >= 133.908) {
      const gap = 39.2 * unit * cue(133.908, 135.148);
      block(m.jadeGlass, x, 101.8 * unit + gap / 2, 0, 3.84, gap, 2.46);
      if (t >= 134.748) {
        block(m.steel, x, 121.4 * unit, 1.26, 3.46, 0.55, 0.03);
        engrave('39.2 GiB spare', x, 121.4 * unit, 1.29, 0.4, mint);
      }
    }
  }
  function bus() {
    const t = time,
      up = cue(22.226, 23.586) * (1 - cue(57.706, 58.506));
    if (!up) return;
    const merge = cue(42.826, 45.146);
    const left = -3.55 + merge * 3.55;
    const spacing = 1.48 - 0.58 * cue(42.826, 43.586) + 2.37 * cue(43.586, 46.106);
    const a = left - spacing,
      b = left + spacing;
    block(m.obsidian, left, 0.22 * up, 0, 4.42 + 5.75 * merge, 0.44 * up, 3.77);
    block(brass, left, 0.45 * up, 0, 4.28 + 5.75 * merge, 0.05 * up, 3.62);
    block(m.steel, left, 0.49 * up, 0, 4.17 + 5.75 * merge, 0.045 * up, 3.51);
    const traffic = cue(30.546, 32.266) - cue(33.986, 35.066);
    for (let i = 0; i < 2; i++) {
      const x = i ? b : a;
      const split = cue(28.586, 29.626) * (1 - merge);
      const z = (i ? 1 : -1) * split * 0.78;
      const active = i ? cue(34.266, 35.066) : cue(28.826, 29.626) - cue(30.546, 31.466);
      block(i ? m.emerald : brass, x, 0.83 * up, z, 1.12, 0.67 * up, 1.74);
      engrave(i ? 'B' : 'A', x, 1.18 * up, z, 0.86 * up, '#081411', flat);
      block(
        i ? green : amber,
        x,
        0.8 * up,
        z + 0.88,
        1,
        (0.035 + 0.22 * active * (1 - merge)) * up,
        0.03,
      );
    }
    const memory = 1 - cue(42.206, 43.746);
    if (memory > 0) {
      tower(up * memory, 'baseline');
      for (let i = -1; i <= 1; i++)
        block(steel, 0, 0.14 * up * memory, i * 0.51, 3.36, 0.12 * memory, 0.13);
      if (t >= 30.546 && t < 35.066) {
        const size = cue(30.546, 30.906) * (1 - cue(34.266, 35.066));
        const x = -4.85 + traffic * 8.28 + cue(33.986, 35.066) * 2.7;
        const y = 2.97 - traffic * 0.81;
        for (let i = 0; i < 3; i++)
          block(i === 1 ? amber : brass, x, y + i * 0.19, 0, 2 * size, 0.18 * size, 1.37);
        block(m.steel, x, y + 0.19, 0.7, 2 * size, 0.5 * size, 0.04);
        engrave('Temp math', x, y + 0.19, 0.735, 0.37 * size);
      }
    }
    if (merge > 0) {
      const flow = cue(43.586, 46.106);
      for (let i = 0; i < 80 * flow; i++) {
        const u = i / 80,
          dy = Math.PI * 2 * u;
        const y = (1.04 + 0.32 * Math.sin(dy)) * up;
        p(
          box,
          i < 40 ? amber : green,
          a + 0.5 + u * (b - a - 1),
          y,
          0,
          (b - a - 1) / 70,
          0.065 * up,
          0.68,
          0,
          0,
          Math.atan((2.01 * Math.cos(dy)) / (b - a - 1)),
        );
      }
      const pass = cue(50.906, 52.826);
      if (pass > 0 && pass < 1) {
        const x = a + 0.5 + pass * (b - a - 1);
        block(m.strip, x, 1.04 + 0.32 * Math.sin(2 * Math.PI * pass), 0, 0.13, 0.14, 0.75);
      }
      bounce.position.set(-2.8 + 5.6 * flow, 1.47, 0);
      bounce.intensity = 1.1 * merge * up;
      const skip = cue(47.106, 48.666);
      const lanes = cue(48.746, 49.466) * (1 - cue(50.786, 52.026));
      const cache = skip * (1 - cue(50.786, 52.026));
      if (cache) {
        p(ring, steel, -1.45, 0.6 * up, 1.13, 0.48 * cache, 0.48 * cache, 0.48 * cache, flat);
        block(m.pearl, -3 + skip * 3.5, 0.78 * up, 0.67, 0.51 * cache, 0.15 * cache, 0.41 * cache);
        const overlap = cue(48.906, 50.786);
        block(brass, 1.6, 0.57 * up, 1.38, 1.72 * lanes, 0.08 * lanes, 0.25);
        block(m.emerald, 3.68 - overlap * 1.37, 0.57 * up, 1.04, 1.72 * lanes, 0.08 * lanes, 0.25);
      }
    }
  }
  function memoryTitles() {
    const t = time;
    if (t < 42.206) {
      const warn = t >= 35.946;
      header(
        '02   /   DEFAULT RUN',
        t < 28.586
          ? 'The starting speed'
          : t < 34.786
            ? 'Two separate jobs'
            : !warn
              ? 'Saved snapshots'
              : 'Out of memory',
        t < 23.586
          ? 'H200 SXM'
          : t < 25.706
            ? '2,309.9'
            : t < 26.826
              ? '2,309.9 pieces/s'
              : t < 34.786
                ? '2,309.9 tok/s'
                : !warn
                  ? '125.3 GiB'
                  : '141 GiB limit',
        warn ? red : gold,
      );
      footer(
        t < 30.546
          ? 'Fast workbench'
          : t < 34.786
            ? 'Temporary math   /   A → memory → B'
            : !warn
              ? '5 essays   /   4K × 5'
              : '50-page document   /   32K × 1',
        t < 33.066
          ? 'Main memory   /   141 GiB'
          : warn
            ? 'HBM   /   Overflow'
            : 'Main memory   /   HBM',
        gold,
        0.56 * cue(23.586, 25.706),
      );
    } else {
      header(
        '03   /   FUSED ADAPTERS',
        t < 47.106
          ? 'Join A and B'
          : t < 48.906
            ? 'Skip the cache'
            : t < 50.786
              ? 'Overlap the jobs'
              : t < 53.226
                ? 'Keep the math on chip'
                : 'One short article',
        t < 46.106 ? 'A → B' : t < 50.786 ? 'SRAM' : t < 55.626 ? '0 HBM trips' : '2.218× faster',
      );
      footer(
        t < 47.106
          ? 'Fast on-chip workbench'
          : t < 50.786
            ? 'Shared cache   /   One-time data skips it'
            : t < 53.226
              ? 'No trip to main memory'
              : 'Short article   /   1K × 1',
        t < 48.906
          ? 'Temporary math   /   A → B'
          : t < 53.226
            ? 'Current job  +  next job'
            : '1,610.1 → 3,571.2 tok/s',
        mint,
        t < 53.226 ? 0 : 0.451 + 0.549 * cue(53.226, 56.746),
      );
    }
  }

  function scores() {
    const t = time,
      up = cue(58.506, 59.546) * (1 - cue(75.628, 76.388));
    const stream = cue(65.266, 66.666),
      cap = cue(67.986, 70.026),
      error = cue(70.986, 72.186);
    const wall = cue(61.626, 63.306) * (1 - stream);
    block(m.obsidian, 0, 0.26 * up, 0, 11, 0.52 * up, 3.7);
    for (let i = 0; i < 30; i++) {
      const u = i / 29,
        x = -4.85 + 9.7 * u;
      const reveal = smooth((cue(59.066, 61.626) * 1.3 - u) / 0.3);
      const h =
        up * reveal * (0.16 + (1.9 + Math.sin(27 * u) + Math.cos(51 * u)) * 0.45 + wall * 2.12);
      const collapse = 1 - smooth((stream * 1.4 - u) / 0.4);
      block(
        wall > 0.1 ? brass : steel,
        x,
        0.52 * up + (h * collapse) / 2,
        0,
        0.313,
        h * collapse,
        2.66,
      );
      block(amber, x, 0.52 * up + h * collapse, 0, 0.312, 0.055 * collapse * reveal * up, 2.67);
    }
    if (stream) {
      const vanish = 1 - cue(73.546, 74.266);
      for (let i = 0; i < 11; i++) {
        const u = (cue(66.026, 74.266) * 2 + i / 11) % 1;
        const x = -4.81 + 9.62 * u;
        const peak = 0.8 + 2.4 * Math.pow(Math.sin(i * 2.3), 4);
        const limit = cap * smooth((x + 1.9) / 3.8);
        const h =
          stream *
          vanish *
          peak *
          (1 - limit * 0.72) *
          (1 - error * smooth((x - 1) / 3)) *
          Math.sin(Math.PI * u) ** 0.45;
        block(m.emerald, x, 0.52 + h / 2, 0, 0.24, h, 2.35);
        block(green, x, 0.52 + h, 0, 0.25, 0.054 * h, 2.36);
      }
      for (let i = 0; i < 48 * cap * vanish; i++) {
        const x = -2.4 + i * 0.1,
          d = Math.tanh(x);
        p(
          box,
          m.strip,
          x,
          2.56 - 0.98 * d,
          1.26,
          0.15,
          0.048,
          0.035,
          0,
          0,
          Math.atan(-0.98 * (1 - d * d)),
        );
        p(
          box,
          m.glass,
          x,
          (2.56 - 0.98 * d) * up,
          0,
          0.15,
          0.048 * up,
          2.51,
          0,
          0,
          Math.atan(-0.98 * (1 - d * d)),
        );
      }
      if (error) {
        block(green, 4.65, 0.84 * up, 0, 0.68 * error, 0.64 * up, 0.68);
        engrave('Error', 4.65, 1.69 * up, 0, 0.42 * error * up);
      }
    }
    if (t >= 75.628) return;
    header(
      '04   /   WORD SCORES',
      t < 61.626
        ? 'Score every word'
        : t < 65.266
          ? 'A wall of scores'
          : t < 67.986
            ? 'Stream small slices'
            : t < 70.986
              ? 'Limit extreme scores'
              : 'Measure prediction error',
      t < 61.626
        ? 'Vocabulary'
        : t < 64.106
          ? 'HBM'
          : t < 65.266
            ? 'Logits'
            : t < 70.026
              ? 'On chip'
              : t < 72.186
                ? 'Softcap'
                : 'Cross-entropy',
    );
    footer(
      t < 65.266 ? 'Full vocabulary   /   Scoring deck' : 'On-chip slices   /   SRAM',
      t < 65.266
        ? 'Raw scores in main memory'
        : t < 67.986
          ? 'One slice at a time'
          : t < 70.986
            ? 'Smooth score cap'
            : 'Scores → prediction error',
      t < 65.266 ? gold : mint,
    );
  }
  function update() {
    const t = time,
      up = cue(76.388, 77.868) * (1 - cue(96.748, 98.188));
    const fuse = cue(83.348, 84.748),
      crest = cue(84.188, 89.308) * 1.26 - 0.13;
    // 52 columns by 14 rows. Two metals keep each instance buffer below 512.
    for (let i = 0; i < 52; i++) {
      const u = i / 51,
        x = (u - 0.5) * 10.98;
      const wave = fuse * Math.exp(-(((crest - u) / 0.081) ** 2));
      for (let j = 0; j < 14; j++) {
        const z = (j - 7) * 0.255 - 0.28;
        const n = i * 14 + j;
        const fire =
          Math.floor(cue(79.948, 82.961) * 24) === i / 2 && t >= 79.948 && t < 82.961 && j === 7;
        const h =
          up *
          (0.23 +
            wave * 0.89 +
            (fire ? 0.64 : 0) +
            0.36 * smooth((crest - u) * 16) +
            0.35 * cue(77.148, 79.468));
        const mat = fire || wave > 0.66 ? green : n % 2 ? m.emerald : brass;
        p(box, mat, x, h / 2, z, 0.133 + fuse * 0.047, h, 0.212);
      }
    }
    for (let i = 0; i < 24; i++) {
      const width = 0.065 + fuse * 0.393;
      block(i % 2 ? green : m.pearl, (i - 11.5) * 0.46, 0.09 * up, 1.86, width, 0.17 * up, 0.32);
    }
    bounce.position.set((crest - 0.5) * 11, 1.8, 0);
    bounce.intensity = 5 * fuse * (1 - cue(88.988, 90.295));
    if (t >= 96.748) return;
    header(
      '05   /   WEIGHT UPDATES',
      t < 79.948
        ? 'Adapter strips'
        : t < 83.348
          ? 'One launch at a time'
          : t < 89.308
            ? 'One synchronized wave'
            : 'One AdamW update',
      t < 77.868
        ? 'Correction'
        : t < 85.348
          ? '728 strips'
          : t < 86.708
            ? '16-bit math'
            : t < 92.908
              ? 'BF16'
              : '1.970× faster',
    );
    footer(
      t < 83.348
        ? 'Job timeline   /   Idle gaps'
        : t < 90.708
          ? 'Fused update   /   No gaps'
          : '6-page essay   /   4K × 1',
      t < 83.348
        ? 'Separate jobs'
        : t < 89.308
          ? 'One weight updater'
          : t < 90.708
            ? '728 / 728 updated'
            : '2,358.5 → 4,645.5 tok/s',
      mint,
      t < 90.708 ? 0 : 0.508 + 0.492 * cue(92.908, 95.388),
    );
  }
  function audit() {
    const t = time,
      up = cue(98.188, 99.148);
    const narrow = cue(99.508, 100.628) * (1 - cue(115.908, 117.268));
    const cut = cue(115.908, 116.668) * (1 - cue(116.668, 117.708));
    const off = cue(103.788, 104.988) * (1 - cue(115.908, 117.268));
    const warn = t >= 108.668 && t < 115.908;
    const height = up * (1 - cue(120.968, 122.748));
    if (height > 0) {
      block(m.obsidian, -2.55, 1.46 * height, 0, 6.31, 2.92 * height, 2.72);
      block(steel, -2.55, 1.45 * height, 1.37, 6.12, 2.75 * height, 0.08);
      block(m.steel, -2.55, 1.46 * height, 1.43, 5.95, 2.59 * height, 0.06);
      for (let i = 0; i < 20; i++) {
        const x = -5.22 + i * 0.281;
        const disabled = i === 13 ? off : 0;
        block(m.obsidian, x, 2.14 * height, 1.5, 0.218, 0.86 * height, 0.12);
        block(
          i % 2 ? brass : m.emerald,
          x,
          (2.14 - 0.32 * disabled) * height,
          1.59,
          0.182,
          0.76 * height * (1 - disabled),
          0.1,
        );
        block(green, x, 2.45 * height, 1.65, 0.165, 0.045 * height * (1 - disabled), 0.03);
      }
      const switchX = -4.38 + 1.36 * narrow;
      block(m.obsidian, -3.7, 0.92 * height, 1.5, 2.42, 0.92 * height, 0.12);
      block(m.pearl, switchX, 0.92 * height, 1.63, 0.89, 0.73 * height, 0.22);
      for (let i = 0; i < 2; i++)
        block(
          i ? green : amber,
          switchX + (i - 0.5) * 0.32 * (1 - narrow),
          0.92 * height,
          1.76,
          0.125,
          0.49 * height * (i ? 1 : 1 - narrow),
          0.02,
        );
      engrave(
        t < 100.348 ? '16 bit' : t < 101.788 ? '8 bit' : t < 117.268 ? 'FP8' : 'BF16',
        -0.96,
        0.92 * height,
        1.53,
        0.58 * height,
      );
      block(crimson, -0.96, 0.92, 1.56, 1.8 * cut, 0.065, 0.04);
    }
    tower(up, t >= 120.968 ? 'planner' : 'audit');
    if (t >= 120.968) return;
    header(
      '06   /   MEMORY AUDIT',
      t < 99.508
        ? 'A hidden cost'
        : t < 103.788
          ? 'Shrink each number'
          : t < 108.668
            ? 'Switch off connections'
            : t < 112.588
              ? 'Hidden backup copies'
              : warn
                ? 'Over the limit'
                : 'Remove the 8-bit path',
      t < 100.348
        ? '141 GiB limit'
        : t < 101.788
          ? '8 bits'
          : t < 104.748
            ? 'FP8'
            : t < 108.668
              ? '5% off'
              : warn
                ? '+43 GiB'
                : 'Pure BF16',
      warn ? red : mint,
    );
    footer(
      t < 103.788
        ? 'Adapter connections   /   Precision switch'
        : t < 107.468
          ? '1 in 20 connections off'
          : t < 115.908
            ? 'Dropout   /   0.05'
            : '16-bit weights   /   Exact math',
      warn ? '50 pages   /   141 GiB limit' : '50 pages   /   32K × 1',
      warn ? red : mint,
    );
  }

  function rescue() {
    const t = time,
      reveal = cue(122.748, 124.748) * (1 - cue(136.428, 136.868));
    const rebuild = cue(127.788, 130.788);
    if (reveal) {
      for (let i = 0; i < 2; i++) {
        const y = (2.52 - i * 1.56) * reveal;
        block(i ? steel : m.emerald, -2.62, y, 0, 5.85, 1.03 * reveal, 2.45);
        block(i ? m.pearl : green, -5.26, y, 1.24, 0.065, 0.75 * reveal, 0.03);
        engrave(
          i
            ? t < 127.788
              ? 'Cheap layers'
              : 'Rebuild cheap layers'
            : t < 125.868
              ? 'Attention snapshots'
              : 'Keep attention snapshots',
          -2.5,
          y,
          1.25,
          0.46 * reveal,
        );
        for (let j = 0; j < 8; j++) {
          const lift = i ? Math.sin(Math.PI * smooth(rebuild * 2 - j / 8)) : 0;
          block(
            i ? ice : green,
            -4.96 + j * 0.672,
            y + (0.56 + lift * 0.38) * reveal,
            0,
            0.61,
            0.08 * reveal,
            2.25,
          );
        }
      }
    }
    if (t >= 136.868) {
      const show = cue(136.868, 137.388);
      for (let i = 0; i < 2; i++) {
        const y = (2.92 - i * 1.49) * show,
          w = 6.04 * (i ? cue(137.388, 139.628) : 2309.9 / 4119.2) * show;
        block(i ? m.emerald : steel, -5.64 + w / 2, y, 0, w, 0.49 * show, 1.36);
        if (i) block(green, -5.64 + w / 2, y, 0.7, w, 0.054, 0.03);
        engrave(
          i ? 'Optimized   4,119.2' : 'Default   2,309.9',
          -3.87,
          y + 0.62 * show,
          0,
          0.417 * show,
        );
      }
      const checks = [143.628, 143.868, 144.028, 144.188, 144.508, 144.988, 145.308];
      for (let i = 0; i < 7; i++) {
        const on = cue(checks[i], checks[i + 1] ?? 145.948);
        if (on) {
          const x = -5.1 + i * 0.825;
          p(ring, green, x, 0.43, 1.17, 0.244 * on, 0.244 * on, 0.244 * on);
          p(box, m.pearl, x - 0.07, 0.406, 1.19, 0.122 * on, 0.042 * on, 0.04, 0, 0, -0.78);
          p(box, m.pearl, x + 0.047, 0.448, 1.19, 0.222 * on, 0.042 * on, 0.04, 0, 0, 0.84);
        }
      }
    }
    header(
      t < 136.428 ? '07   /   MEMORY PLANNER' : '07   /   GEOMEAN    ·    9 SHARED WORKLOADS',
      t < 124.748
        ? 'Fit a 50-page document'
        : t < 129.868
          ? 'Keep or rebuild?'
          : t < 136.428
            ? 'TapeSAC memory planner'
            : t < 140.828
              ? 'Pure BF16'
              : '1.783× faster',
      t < 131.868
        ? '141 GiB limit'
        : t < 134.228
          ? '101.8 GiB'
          : t < 136.428
            ? '39.2 GiB spare'
            : t < 137.388
              ? '9 workloads'
              : '4,119.2 tok/s/GPU',
    );
    footer(
      t < 127.788
        ? '50-page document   /   32K × 1'
        : t < 130.788
          ? '5 essays   /   4K × 5'
          : t < 131.868
            ? '50 pages   /   32K × 1'
            : t < 136.428
              ? '50 pages   /   32K × 1   ·   101.8 GiB'
              : '50 pages   /   32K × 1   ·   101.8 / 141 GiB',
      t < 127.788
        ? 'Saved snapshots'
        : t < 130.788
          ? '125.3 → 102.3 GiB   (−23.0)'
          : t < 136.428
            ? 'Rescued   /   3,340.4 tok/s'
            : t < 143.068
              ? 'Pure BF16   /   +78.33%'
              : t < 145.948
                ? 'Exact math checks'
                : 'Pure BF16   ·   7/7 MATH MATCH PASS',
    );
  }
  return {
    draw(t: number) {
      time = t;
      stage.begin();
      type.begin();
      const eye = rail.position(t),
        focus = rail.lookAt(t);
      type.root.position.lerpVectors(eye, focus, 0.5);
      type.root.scale.setScalar(
        (eye.distanceTo(focus) * Math.tan((rail.fov(t) * Math.PI) / 360)) / 900,
      );
      type.root.lookAt(eye);
      bounce.intensity = 0;
      base();
      if (t < 22.226) weights();
      if (t >= 21.426 && t < 58.506) bus();
      if (t >= 21.426 && t < 57.706) memoryTitles();
      if (t >= 57.706 && t < 76.388) scores();
      if (t >= 75.628 && t < 98.188) update();
      if (t >= 96.748) audit();
      if (t >= 120.968) rescue();
      fade.opacity = cue(146.908, duration);
      if (fade.opacity) type.put(plane, fade, 0, 0, 2, 1700, 1000);
      stage.end();
      type.end();
    },
    dispose() {
      scene.background = before;
      scene.fog = previousFog;
      bounce.removeFromParent();
      stage.dispose();
      type.dispose();
      for (const item of owned) item.dispose();
    },
  };
}
