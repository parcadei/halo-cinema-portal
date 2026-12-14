import {
  BoxGeometry,
  Group,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  SpotLight,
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

function chapter(title: string, paragraph: string, cues: CinemaBeat['captions']): CinemaBeat {
  const start = cues[0][0];
  return { start, title, paragraph, captions: cues.map(([time, line]) => [time - start, line]) };
}
const beats = [
  chapter(
    'From source to silicon',
    'The compiler turns one expression into [PTX]. Its rounding instructions matter when the GPU runs the compiled machine code.',
    [
      [0, 'When engineers write GPU code'],
      [1.96, 'in Python and Triton, the math looks clear.'],
      [5.12, 'Before anything runs, a compiler translates'],
      [7.84, 'that source down into low-level GPU'],
      [10.24, 'virtual assembly instructions called PTX.'],
      [13.52, 'That PTX code is the exact instruction stream'],
      [16.48, 'the silicon executes,'],
      [18.04, 'exposing rounding choices Python hides.'],
    ],
  ),
  chapter(
    'What random tests miss',
    'A sample can miss an overflow or a difference of one [ULP]. [Z3] searches the modeled inputs for a counterexample.',
    [
      [21.52, 'Testing it with random inputs'],
      [23.12, 'works like sweeping flashlights across a dark grid.'],
      [26.32, 'Each beam checks one tile,'],
      [28.24, 'not the billions around it,'],
      [29.76, 'so an overflow on one weird matrix size,'],
      [32.52, 'or a single-tick rounding split called one ULP,'],
      [35.92, 'stays hidden.'],
      [37.2, 'Instead of testing points one by one,'],
      [39.28, 'an automated math constraint solver'],
      [41.4, 'turns PTX rules into equations.'],
      [44, 'On a CPU, it searches billions of inputs at once'],
      [47.12, 'to hunt for counterexamples,'],
      [48.96, 'a tool called Z3.'],
    ],
  ),
  chapter(
    'Beyond a finite search',
    '[Lean] checks each step of a proof that an algebraic rule holds for every valid input size.',
    [
      [51.44, 'Yet finite searches cannot check every valid dimension.'],
      [55.12, 'To certify algebraic rules'],
      [56.84, 'for every valid input size,'],
      [58.8, 'not just sampled tests,'],
      [60.4, 'a mathematical proof checker'],
      [61.84, 'verifies each step,'],
      [63.48, 'a system called Lean.'],
    ],
  ),
  chapter(
    'A receipt for the verified build',
    'Compare the build against its trusted [SHA-256] receipt before renting GPU time. A changed instruction breaks the match.',
    [
      [65.88, 'Once both checks pass,'],
      [67.28, 'you still need proof nothing changed.'],
      [69.76, 'Before renting expensive GPU time,'],
      [72.32, 'each verified build is stamped'],
      [73.96, 'with a tamper-evident digital fingerprint'],
      [76.16, 'called a SHA-256 receipt.'],
      [79.28, 'Change one instruction,'],
      [80.64, 'and that seal breaks'],
      [81.76, 'before code touches silicon.'],
    ],
  ),
];
const duration = 84.8;
function ease(t: number, a: number, b: number) {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
// Sample the arc in polar coordinates so the crane never reverses the dolly.
const keys: CameraKey[] = Array.from({ length: duration * 20 + 1 }, (_, i) => {
  const t = i / 20,
    move = (a: number, b: number) => ease(t, a, b);
  const high = move(17.04, 21.52) - move(46.8, 49.84);
  const yaw =
    ((-7 +
      12 * move(0, 17.04) -
      5 * move(17.04, 21.52) +
      5 * move(37.2, 45.32) -
      5 * move(45.32, 49.84) +
      10 * move(51.44, 61.84) -
      10 * move(61.84, 64.28)) *
      Math.PI) /
    180;
  const pitch = 0.14 + 0.39 * high,
    r = 20 + 0.006 * t,
    y = 2.45 - high - 0.4 * (move(46.8, 49.84) - move(65.88, 66.72));
  return {
    t,
    position: [
      r * Math.cos(pitch) * Math.sin(yaw),
      y + r * Math.sin(pitch),
      r * Math.cos(pitch) * Math.cos(yaw),
    ],
    lookAt: [0, y, 0],
    fov: 26 - 1.5 * (t / duration) - 0.5 * move(65.88, 83.6),
  };
});
// Translate after interpolation so the bay glide cannot perturb the lens arc.
function offset(t: number) {
  return 17 * (ease(t, 19.92, 21.52) + ease(t, 49.84, 51.44) + ease(t, 64.28, 65.88));
}
class BayRail extends CameraRail {
  position(t: number) {
    const eye = super.position(t);
    eye.x += offset(t);
    return eye;
  }
  lookAt(t: number) {
    return super.lookAt(t).setX(offset(t));
  }
}
const rail = new BayRail(keys);

export const foundation10Cinema: CinemaTourSpec = {
  id: 'foundations-f10',
  track: 20,
  title: 'Proof Before Silicon: PTX, Z3 & Lean',
  duration,
  audio: { voiceover: '/audio/f10-vo.mp3', music: '/audio/f10-score.mp3', musicVolume: 0.16 },
  beats,
  rail,
  mount,
  glossary: {
    PTX: 'The virtual assembly language compiled into machine instructions for NVIDIA GPUs.',
    ULP: 'Unit in the last place. One step between neighboring floating-point values at a given precision.',
    Z3: 'A solver that can find inputs that make a set of mathematical constraints true.',
    Lean: 'A proof assistant that checks a mathematical argument against formal rules.',
    'SHA-256': 'A function that maps the bytes of a build to a 256-bit fingerprint.',
  },
};

function mount(scene: Scene, p: ReturnType<typeof createPalette>) {
  const old = scene.background;
  const background = (scene.background = new Color('#f5f4f0')),
    day = background.clone();
  const stages = beats.map(() => batches());
  stages.forEach(({ root }, i) => {
    root.position.x = i * 17;
    scene.add(root);
  });
  let { root, put } = stages[0];
  const facing = new Group();
  let alpha = 1;
  const tile = new RoundedBoxGeometry(1, 1, 1, 2, 0.055),
    box = new BoxGeometry(),
    plane = new PlaneGeometry(),
    disk = new CylinderGeometry(1, 1, 1, 48),
    prism = new CylinderGeometry(1, 1, 1, 3),
    orb = new SphereGeometry(1, 16, 12),
    ring = new TorusGeometry(1, 0.018, 8, 80),
    hex = new TorusGeometry(1, 0.055, 8, 3, Math.PI),
    cone = new ConeGeometry(1, 1, 24, 1, true);
  const shaft = p.glass.clone();
  shaft.opacity = 0.13;
  shaft.color.set('#caffed');
  const spots = Array.from({ length: 3 }, () => {
    const light = new SpotLight(0xcaffea, 14, 5, 0.115, 0.5);
    stages[1].root.add(light, light.target);
    return light;
  });
  const labels = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>();
  function label(
    line: string,
    x: number,
    y: number,
    z: number,
    max: number,
    size = 0.36,
    light = false,
    mono = false,
  ) {
    if (!alpha) return;
    let mesh = labels.get(line);
    if (!mesh) {
      const canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d')!;
      const font = mono
        ? "600 72px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "600 72px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      ctx.font = font;
      const width = Math.ceil(ctx.measureText(line).width) + 100;
      canvas.width = width * 2;
      canvas.height = 240;
      ctx.scale?.(2, 2);
      ctx.font = font;
      if (light) {
        ctx.fillStyle = 'rgba(15, 21, 28, 0.98)';
        ctx.beginPath?.();
        ctx.roundRect?.(0, 0, width, 120, 60);
        ctx.fill?.();
      }
      ctx.shadowColor = light ? '#10151c' : 'rgba(248, 246, 240, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = light ? '#fffbef' : '#19212b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, width / 2, 62);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      map.generateMipmaps = true;
      map.minFilter = LinearMipmapLinearFilter;
      mesh = new Mesh(
        plane,
        new MeshBasicMaterial({
          map,
          transparent: true,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        }),
      );

      mesh.name = line;
      mesh.renderOrder = 6;
      root.add(mesh);
      labels.set(line, mesh);
    }
    const width = mesh.material.map!.image.width / 2;
    const scale = Math.min(size / 72, max / width);
    mesh.scale.set(width * scale, 120 * scale, 1);
    if (mesh.parent !== root) root.add(mesh);
    mesh.material.opacity = alpha;
    mesh.visible = true;
    mesh.position.set(x, y, z);
    mesh.quaternion.copy(facing.quaternion);
  }
  function block(m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    put(tile, m, x, y, z, w, h, d);
  }
  function base(x: number, w: number, d: number) {
    block(p.steel, x, 0.16, 0, w, 0.32, d);
    block(p.brass, x, 0.335, 0, w - 0.12, 0.05, d - 0.12);
    block(p.aluminum, x, 0.47, 0, w - 0.2, 0.22, d - 0.2);
  }
  function source(t: number) {
    base(0, 10.6, 2);
    block(p.aluminum, -3.65, 0.99, 0, 0.55, 0.82, 0.5);
    block(p.glass, -3.65, 2.68, -0.12, 3.25, 2.55, 0.24);
    block(p.ceramic, -3.65, 2.68, 0.11, 3.1, 2.4, 0.22);
    label('Python & Triton', -3.65, 3.15, 0.24, 2.9, 0.39);
    if (t >= 3.48) label('y = a * b + c', -3.65, 2.35, 0.24, 2.85, 0.35, true, true);
    block(p.steel, -0.85, 2.42, 0, 0.95, 3.7, 0.65);
    put(prism, p.glass, -0.85, 2.5, 0.64, 0.52, 3.1, 0.3, 0, Math.PI);
    for (const s of [-1, 1]) {
      block(p.brass, -0.85 + s * 0.53, 2.49, 0.56, 0.11, 3.36, 0.16);
      block(p.brass, -0.85, 2.49 + s * 1.66, 0.4, 1.2, 0.13, 1);
    }
    if (t >= 6.64) label('Compiler', -0.85, 4.68, 0, 1.95);
    if (t >= 7.2 && t < 13.52)
      for (let i = 0; i < 6; i++) {
        const u = ease(
          t,
          [7.2, 7.84, 8.08, 8.48, 8.76, 8.96][i],
          [10.24, 10.72, 11.2, 11.92, 12.24, 13.52][i],
        );
        block(p.warm, -2.32 + 2.35 * u, 2.84 - 0.72 * u, 1.06, 0.18, 0.11, 0.12);
      }
    block(p.obsidian, 4.18, 2.04, 0, 2.14, 2.94, 1.45);
    block(p.silver, 4.18, 2.15, 0.775, 1.92, 2.26, 0.1);
    block(p.steel, 4.18, 2.15, 0.885, 1.66, 2, 0.12);
    for (let i = 0; i < 16; i++)
      block(
        i === 5 && t >= 18.64 ? p.gold : t >= 17.04 ? p.emerald : p.obsidian,
        3.61 + (i % 4) * 0.38,
        1.46 + Math.floor(i / 4) * 0.46,
        1.035,
        0.33,
        0.41,
        0.18,
      );
    if (t >= 16.64)
      label(t >= 18.64 ? 'Rounding choice' : 'GPU silicon', 4.18, 3.96, 0, 2.55, 0.34);
    const slide = ease(t, 11.2, 16.08);
    if (t >= 8.48) {
      const x = 1.34 + 0.26 * slide;
      ['fma.rn.bf16', 'ld.global', 'st.shared'].forEach((line, i) => {
        const y = 3.08 - i * 0.64 + 0.7 * (1 - ease(t, 8.48, 10.72));
        block(p.steel, x, y, 0.36, 2.78, 0.61, 0.65);
        label(line, x, y, 0.71, 2.68, 0.32, true, true);
      });
      if (t >= 12.24) label('PTX', 1.7, 4, 0, 2, 0.45, false, true);
    }
  }
  function search(t: number) {
    const solver = ease(t, 37.2, 40.88),
      scan = ease(t, 45.32, 46.8);
    block(p.brass, -1.35, 0.29, -1.2, 8, 0.58, 8);
    block(p.obsidian, -1.35, 0.56, -1.2, 7.9, 0.18, 7.9);
    const tests = spots.map((light, i) => {
      const u = ease(t, 23.6, 27.6);
      const col = Math.round([2, 8, 13][i] + [4, -3, -4][i] * u),
        row = Math.round([4, 11, 3][i] + [3, -6, 7][i] * u);
      const x = -5.1 + col * 0.5,
        z = -4.95 + row * 0.5;
      light.visible = t >= 23.6 && solver < 1;
      if (light.visible) {
        light.intensity = 18 * (1 - solver);
        light.position.set(x, 3.18, z);
        light.target.position.set(x, 0.7, z);
        put(cone, shaft, x, 1.94, z, 0.26 * (1 - solver), 2.48, 0.26 * (1 - solver));
        block(p.silver, x, 3.26, z, 0.36, 0.2, 0.36);
      }
      return row * 16 + col;
    });
    for (let i = 0; i < 256; i++) {
      const col = i % 16,
        row = Math.floor(i / 16);
      const sampled = t >= 23.6 && t < 37.2 && tests.includes(i);
      const x = -5.1 + col * 0.5,
        z = -4.95 + row * 0.5;
      put(box, sampled ? p.mint : p.steel, x, 0.67, z, 0.478, 0.085, 0.478);
      if (col < 16 * scan) put(box, p.gold, x, 0.72, z, 0.14, 0.018, 0.06);
    }
    if (scan > 0 && scan < 1) block(p.gold, -5.28 + 7.8 * scan, 0.78, -1.2, 0.075, 0.08, 7.8);
    for (const s of [-1, 1]) {
      const overflow = s < 0,
        x = overflow ? -4.1 : 1.4,
        z = overflow ? -0.45 : 1.05;
      if (t < (overflow ? 30.08 : 32.88)) continue;
      const lock = ease(t, 47.12, 47.68);
      put(orb, p.laser, x, 0.86, z + 0.22, 0.115, 0.115, 0.115);
      for (let i = 0; i < 9; i++) {
        const h = overflow ? 0.1 + 0.065 * i : i % 4 ? 0.16 : 0.34;
        block(overflow ? p.redGlass : p.brass, x + (i - 4) * 0.12, 0.72 + h / 2, z, 0.07, h, 0.13);
      }
      if (!overflow) for (const dx of [0, 0.12]) block(p.laser, x + dx, 1.12, z, 0.04, 0.25, 0.09);
      else block(p.silver, x, 0.98, z - 0.18, 0.84, 0.045, 0.2);
      if (t >= 47.12)
        for (const side of [-1, 1]) {
          const edge = x + side * (1.1 - 0.47 * lock);
          block(p.laser, edge, 0.99, z, 0.05, 0.7, 0.06);
          for (const end of [-1, 1])
            block(p.laser, edge - side * 0.1, 0.99 + 0.33 * end, z, 0.25, 0.05, 0.06);
        }
      label(
        overflow ? 'Matrix size overflow' : '1 ULP rounding split',
        overflow ? x : x - 0.56,
        1.58,
        z,
        3.15,
        0.29,
        true,
      );
    }
    label(
      t < 37.2
        ? 'Random tests: isolated tiles'
        : t < 42.96
          ? 'Beyond random tests'
          : t < 45.76
            ? 'PTX rules into equations'
            : 'Billions of inputs at once',
      -1.35,
      3.94,
      -1.05,
      6.6,
      0.43,
      true,
    );
    base(4.07, 2.4, 2.4);
    block(p.obsidian, 4.07, 1.23, 0, 2.1, 1.3, 1.76);
    for (let i = 0; i < 7; i++) block(p.aluminum, 3.29 + i * 0.26, 1.24, 0.91, 0.08, 1, 0.14);
    label('GPU idle', 4.07, 1.19, 1.05, 1.95, 0.29, true);
    if (t < 37.2) return;
    block(p.silver, 4.07, 1.99, 0, 2.3, 0.22, 2);
    put(prism, p.brass, 4.07, 2.9, 0, 1.18, 1.6, 1, 0, Math.PI);
    block(p.glass, 4.07, 2.9, 0.58, 1.91, 1.5, 0.15);
    for (let i = 0; i < 10; i++) {
      const u = ease(t, 41.4, 42.96);
      block(
        p.gold,
        4.07 + Math.sin(i * 4) * 0.7 * (1 - u) + ((i % 5) - 2) * 0.25 * u,
        2.9 + Math.cos(i * 2) * 0.51 * (1 - u) + (i < 5 ? -0.16 : 0.16) * u,
        0.7,
        0.09 + 0.16 * u,
        0.09,
        0.07,
      );
    }
    if (t >= 41.4 && t < 42.96) {
      const x = 2.35 + 1.65 * ease(t, 41.4, 42.96);
      block(p.steel, x, 2.9, 0.82, 1.1, 0.51, 0.1);
      label('PTX rules', x, 2.9, 0.9, 1.08, 0.23, true, true);
    }
    label(
      t < 44.24 ? 'Constraint solver' : t < 49.76 ? 'CPU search' : 'Z3 solver on CPU',
      4.07,
      4.49,
      0,
      2.95,
      0.34,
    );
  }
  function proof(t: number) {
    base(-3.86, 2.42, 2.4);
    for (let i = 0; i < 36; i++)
      block(
        p.obsidian,
        -4.81 + (i % 6) * 0.38,
        0.68,
        Math.floor(i / 6) * 0.38 - 0.95,
        0.34,
        0.19,
        0.34,
      );
    block(p.steel, -2.68, 1.07, 0, 0.12, 1.18, 2.36);
    label('Finite bit search', -3.86, 2.1, 0, 2.93);
    for (let i = 0; i < 6; i++) {
      const r = 1.76 + i * 0.28;
      if (t >= [53.6, 54.16, 55.12, 56.84, 57.68, 58.96][i])
        put(
          ring,
          t >= 64.32 + (i * (64.773 - 64.32)) / 5 ? p.mint : p.pearl,
          1.43,
          0.12,
          0,
          r,
          r,
          r,
          Math.PI / 2,
        );
    }
    if (t >= 53.6) label('All valid input sizes: 1, 2, ... N', 1.43, 5.05, 0, 6, 0.41);
    for (const [y, r, h, m] of [
      [0.24, 1.66, 0.48, p.steel],
      [0.51, 1.55, 0.06, p.brass],
      [0.64, 1.42, 0.2, p.ceramic],
    ] as const)
      put(disk, m, 1.43, y, 0, r, h, r);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * (i + 0.5)) / 3;
      put(
        prism,
        p.jadeGlass,
        1.43 + Math.cos(a) * 1.18,
        2.48,
        Math.sin(a) * 1.18,
        0.23,
        3.1,
        0.23,
        0,
        a,
      );
    }
    for (const [i, start] of [61.84, 62.48, 62.92, 63.48].entries()) {
      const y = 1.31 + i * 0.75,
        u = ease(t, start, [62.48, 62.92, 63.48, 64.32][i]);
      for (const s of [-1, 1])
        put(
          tile,
          p.emerald,
          1.43 + s * 0.48,
          y,
          0,
          1.27,
          0.102,
          0.13,
          0,
          0,
          s * (i % 2 ? -0.58 : 0.58),
        );
      put(
        orb,
        u === 1 ? p.mint : p.silver,
        1.43 + (i % 2 ? -1 : 1) * 1.52 * (1 - u),
        y,
        0.02,
        0.17,
        0.17,
        0.17,
      );
    }
    put(
      prism,
      t >= 64.32 ? p.emerald : p.jadeGlass,
      1.43,
      4.36 - 0.39 * ease(t, 63.48, 64.32),
      0,
      0.78,
      0.43,
      0.78,
      0,
      Math.PI,
    );
    if (t >= 60.4)
      label(
        t >= 64.32 ? 'Lean: algebra proved' : 'Proof checker',
        1.43,
        1.06,
        1.55,
        4.15,
        0.32,
        true,
      );
  }
  function receipt(t: number) {
    const stamp = ease(t, 72.32, 73.6) - ease(t, 73.96, 75.12);
    const change = ease(t, 79.28, 79.84) - ease(t, 82.96, 83.6);
    const split = ease(t, 80.96, 81.36) - ease(t, 82.96, 83.6);
    base(0, 10.5, 2.6);
    block(p.steel, 0, 2.36, -1.32, 3.36, 3.56, 0.41);
    block(p.ceramic, 0, 4.39, 0, 3.65, 0.47, 3.06);
    for (const s of [-1, 1]) {
      block(p.brass, s * 1.58, 2.36, 0.22, 0.14, 3.6, 0.17);
      const y = s === -1 ? 2.53 : 1.37;
      block(p.steel, -3.57, y, 0, 3, 0.68, 0.82);
      const len = 3.7 * ease(t, 65.88, 66.72);
      if (len) block(s === -1 ? p.gold : p.mint, -5.05 + len / 2, y - 0.32, 0.49, len, 0.065, 0.09);
      label(s === -1 ? 'Z3: PTX checked' : 'Lean: algebra proved', -3.57, y, 0.47, 2.98, 0.3, true);
    }
    block(p.ceramic, 0, 1.65, 0, 2.68, 2.14, 1.7);
    block(p.obsidian, 0, 1.65, 0.91, 2.37, 1.9, 0.11);
    put(disk, p.silver, 0, 3.875 - 0.28 * stamp, 0, 0.52, 0.55 + 0.56 * stamp, 0.52);
    put(disk, p.brass, 0, 3.44 - 0.56 * stamp, 0, 1.04, 0.32, 1.04);
    block(p.obsidian, 4, 2.27, 0, 2.3, 3.38, 1.86);
    for (let i = 0; i < 8; i++) {
      const y = 0.9 + i * 0.39;
      block(p.silver, 4, y, 0.995, 2.1, 0.33, 0.13);
      block(p.steel, 3.87, y, 1.1, 1.65, 0.18, 0.08);
      block(p.brass, 4.9, y, 1.105, 0.08, 0.14, 0.09);
    }
    const open = ease(t, 83.6, duration);
    block(p.steel, 2.23, 1.43, 0, 0.19, 1.7, 0.3);
    put(
      tile,
      split > 0 ? p.laser : p.emerald,
      2.23 + 0.44 * Math.sin((open * Math.PI) / 2),
      2.27 + 0.44 * Math.cos((open * Math.PI) / 2),
      0,
      0.1,
      0.9,
      0.1,
      0,
      0,
      (-open * Math.PI) / 2,
    );
    if (t >= 69.76) label('GPU time rented: $0', 4, 2.3, 1.18, 2.87, 0.29, true, true);
    if (change > 0) {
      block(p.terracotta, -2.85 + 1.04 * change, 1.95, 1.15, 0.68, 0.66, 0.16);
      for (let i = 0; i < 4; i++)
        block(p.brass, -3.06 + 1.04 * change + i * 0.14, 1.94, 1.25, 0.055, 0.43, 0.06);
    }
    if (t >= 73.6)
      for (const s of [-1, 1])
        for (const r of [0.55, 0.78])
          put(
            hex,
            split > 0 ? p.laser : p.mint,
            s * split * 0.3,
            1.65,
            1.03,
            r,
            r,
            r,
            0,
            0,
            (s * Math.PI) / 2,
          );
    if (t >= 66.72)
      label(
        t < 73.6
          ? 'Z3 + Lean verified'
          : t < 76.64
            ? 'Digital fingerprint'
            : t < 79.28
              ? 'SHA-256 receipt'
              : t < 81.36
                ? '1 instruction changed'
                : t < 83.6
                  ? 'Seal broken: blocked before silicon'
                  : 'Verified & sealed: ready for silicon',
        0,
        5.18,
        0,
        8.8,
        0.43,
      );
  }
  const shots = [source, search, proof, receipt];
  return {
    draw(t: number) {
      labels.forEach((m) => (m.visible = false));
      spots.forEach((l) => (l.visible = false));
      const dim = 0.15 * (ease(t, 21.52, 23.6) - ease(t, 51.44, 53.6));
      background.copy(day).multiplyScalar(1 - (dim * 0.865) / day.g);
      const target = rail.lookAt(t);
      facing.lookAt(rail.position(t).sub(target));
      stages.forEach((stage, i) => {
        stage.begin();
        const distance = Math.abs(target.x - stage.root.position.x);
        if (distance < 16.9) {
          ({ root, put } = stage);
          alpha = 1 - clamp(distance / 0.8, 0, 1);
          shots[i](t);
        }
        stage.end();
      });
    },
    dispose() {
      scene.background = old;
      stages.forEach((stage) => stage.dispose());
      for (const g of [tile, box, plane, disk, prism, orb, ring, hex, cone]) g.dispose();
      shaft.dispose();
      spots.forEach((l) => l.dispose());
      labels.forEach((m) => {
        m.material.map!.dispose();
        m.material.dispose();
      });
      labels.clear();
    },
  };
}
