import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Material,
} from 'three';
import { batches } from '../engine/batches';
import { CameraRail, type CameraKey } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

function chapter(title: string, paragraph: string, cues: CinemaBeat['captions']): CinemaBeat {
  const start = cues[0][0];
  return { title, paragraph, start, captions: cues.map(([t, line]) => [t - start, line]) };
}

const beats = [
  chapter(
    'Training two thin plates',
    '[LoRA] keeps the original weights fixed. A narrows the signal and B expands it. Their correction adds to the original output.',
    [
      [0, 'Updating every single weight in a'],
      [2.24, '30-billion-parameter model takes massive'],
      [4.88, 'memory, because the chip tracks edits'],
      [6.88, 'across a giant base matrix.'],
      [9.28, 'Instead, we freeze that base matrix'],
      [11.68, 'and attach two thin trainable'],
      [13.6, 'side-plates, A and B.'],
      [15.92, 'Plate A narrows the signal'],
      [17.68, 'and plate B expands it to capture the change,'],
      [20.64, 'forming a Low-Rank Adapter, or LoRA.'],
    ],
  ),
  chapter(
    'Choosing eight experts',
    'A [router] selects eight of 128 [experts] for each [token]. This [Mixture of Experts] keeps all 128 in memory but runs only eight.',
    [
      [24.88, 'LoRA trims updates, yet running every word'],
      [28.2, 'through one giant block still takes'],
      [30.28, 'heavy compute.'],
      [31.44, 'To hold more knowledge, we split that block'],
      [33.68, 'into specialist sub-networks, called experts.'],
      [36.88, 'For each word piece, or token, a lightweight'],
      [39.84, 'traffic controller called a router'],
      [41.68, 'picks just a few experts,'],
      [43.44, 'like the top 8 out of 128.'],
      [46, 'Because the rest stay asleep, capacity scales'],
      [48.88, 'without multiplying compute, a design called'],
      [51.6, 'Mixture of Experts, or MoE.'],
    ],
  ),
  chapter(
    'Waiting for the busiest chip',
    'One chip gets 18 tokens while each neighbor gets two. At the [regroup barrier], all four wait for the longest queue to clear.',
    [
      [55.504, 'The catch is that live routing'],
      [57.16, 'makes hardware tricky.'],
      [58.72, 'First, when experts sit on separate chips'],
      [61.36, 'and tokens crowd popular lanes,'],
      [63.76, 'overloaded chips bog down while neighbors'],
      [66.16, 'stall waiting to regroup.'],
    ],
  ),
  chapter(
    'When rounding changes the route',
    'Near the [routing threshold], rounding can swap two scores in the ranking. A different expert changes the signal that later layers receive.',
    [
      [69.12, 'Second, the router scores borderline tokens'],
      [71.84, 'on a tight edge, so a tiny rounding flip'],
      [74.56, 'can send one down the wrong lane'],
      [76.16, 'and alter later layers.'],
      [77.92, 'Fast, reliable AI needs lean adapters'],
      [80.88, 'and balanced, exact routing.'],
    ],
  ),
];

const duration = 82.88 + 1.2;
const glossary = {
  LoRA: 'Low-rank adaptation trains two small matrices instead of updating the full weight matrix.',
  router: 'A small network that scores experts for each input.',
  experts: 'Specialist networks inside a model layer.',
  token: 'A piece of text the model processes as one unit.',
  'Mixture of Experts': 'A model design that activates a subset of its specialists for each token.',
  'regroup barrier': 'The point where chips need all the results before they can continue.',
  'routing threshold':
    'The score boundary between the last selected expert and the first one left out.',
};
function key(t: number, i: number): CameraKey {
  const x = i * 16,
    u = t / duration;
  return { t, position: [x, 14.4 - 0.3 * u, 17.6 - 0.7 * u], lookAt: [x, 1.4, 0], fov: 25.5 };
}
const rail = new CameraRail([
  key(0, 0),
  ...beats.slice(1).flatMap(({ start }, i) => [key(start - 1.6, i), key(start, i + 1)]),
  key(duration, 3),
]);

function ease(a: number, b: number, t: number) {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

const mount: CinemaTourSpec['mount'] = (scene, p) => {
  const old = scene.background;
  scene.background = new Color('#f5f4f0');
  const notes = new Group();
  scene.add(notes);
  const stages = beats.map(() => batches());
  stages.forEach(({ root }, i) => {
    root.position.x = i * 16;
    scene.add(root);
  });
  const cube = new BoxGeometry(),
    sphere = new SphereGeometry(1, 24, 16),
    hex = new CylinderGeometry(1, 1, 1, 6),
    plane = new PlaneGeometry();
  const labels = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>();
  let t = 0,
    alpha = 1,
    put = stages[0].put;
  const run = (a: number, b: number) => ease(a, b, t);
  function label(line: string, x: number, y: number, size = 0.39, badge = false, mono = false) {
    if (!alpha) return;
    let mesh = labels.get(line);
    if (!mesh) {
      const canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d')!;
      const font = mono
        ? "600 72px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "600 72px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      ctx.font = font;
      const w = Math.ceil(ctx.measureText(line).width) + 100;
      canvas.width = w * 2;
      canvas.height = 240;
      ctx.scale?.(2, 2);
      if (badge && ctx.roundRect) {
        ctx.fillStyle = 'rgba(21,24,28,0.97)';
        ctx.roundRect(0, 0, w, 120, 60);
        ctx.fill();
      }
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = badge ? '#15181c' : 'rgba(248, 246, 240, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = badge ? '#fffaf1' : '#18181b';
      ctx.fillText(line, w / 2, 62);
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
      notes.add(mesh);
      labels.set(line, mesh);
    }
    const width = mesh.material.map!.image.width / 2;
    const scale = Math.min(size / 72, 12 / width);
    mesh.scale.set(width * scale, 120 * scale, 1);
    mesh.position.set(x, y, 0);
    mesh.material.opacity = alpha;
    mesh.visible = alpha > 0;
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
    rz = 0,
  ) {
    put(cube, m, x, y, z, w, h, d, 0, ry, rz);
  }
  function ball(m: Material, x: number, y: number, z: number, r: number) {
    put(sphere, m, x, y, z, r, r, r);
  }
  const delta = new Vector3();
  function line(
    m: Material,
    x: number,
    y: number,
    z: number,
    X: number,
    Y: number,
    Z: number,
    w: number,
  ) {
    delta.set(X - x, Y - y, Z - z);
    put(
      cube,
      m,
      (x + X) / 2,
      (y + Y) / 2,
      (z + Z) / 2,
      w,
      w,
      delta.length(),
      -Math.atan2(delta.y, Math.hypot(delta.x, delta.z)),
      Math.atan2(delta.x, delta.z),
    );
  }

  function adapter() {
    const freeze = run(10.4, 11.6),
      x = -1.2 * run(9.28, 11.96);
    box(p.steel, 0, 0.14, 0, 11.2, 0.28, 4.2);
    box(p.brass, 0, 0.19, 2.1, 10.9, 0.024, 0.02);
    for (let i = 0; i < 16; i++) {
      const y = 0.3925 + i * 0.225;
      box(i < freeze * 16 ? p.ceramic : p.steel, x, y, 0, 7.2, 0.213, 2.6);
      if (i >= freeze * 16) box(p.gold, x + 6.8 * (run(0, 8.96) - 0.5), y, 1.31, 0.36, 0.15, 0.02);
      else if (i + 1 >= freeze * 16 && freeze < 1) box(p.strip, x, y, 1.31, 7.2, 0.08, 0.02);
    }
    for (let i = -8; i <= 8; i++) box(p.silver, x + i * 0.44, 2.08, 1.33, 0.032, 3.6, 0.05);
    for (const side of [-1, 1])
      for (const y of [0.51, 3.65])
        ball(p.brass, x + side * 3.33, y, 1.48 + 0.2 * (1 - freeze), 0.119);
    box(p.glass, -5.2, 2.08, 0, 0.5, 3.6, 0.6);
    const memory = 0.16 + 3.3 * run(0, 5.52) * (1 - 0.92 * freeze);
    box(p.gold, -5.2, 0.28 + memory / 2, 0, 0.28, memory, 0.36);
    for (let i = 0; i < 13; i++)
      box(p.brass, -5.3, 0.38 + i * 0.28, 0.32, i % 3 ? 0.13 : 0.25, 0.044, 0.035);
    label(t < 11.6 ? 'W  /  30B Base' : 'W  /  30B Frozen Base', x, 3.18, 0.46);
    if (t < 11.96) {
      label(t < 10.4 ? 'Memory for weight updates' : 'Freeze the base', 0, -2.18, 0.36, true);
      return;
    }
    for (let i = 0; i < 2; i++) {
      const h = 3.6 * run(i ? 12.64 : 11.96, i ? 14.56 : 13.6);
      if (h > 0) box(i ? p.emerald : p.brass, 3.12 + 1.62 * i, 0.28 + h / 2, 0, 0.78, h, 2.6);
      if (t >= (i ? 15.12 : 14.64)) label(i ? 'B' : 'A', 2.84 + 1.49 * i, 3.02, 0.36, true, true);
    }
    if (t < 14.56) return;
    box(p.silver, 3.93, 2.08, 0, 0.84, 0.32, 2.5);
    box(p.brass, 1.1, 0.46, 1.57, 8.2, 0.12, 0.14);
    const a = run(15.92, 17.52),
      b = run(18.16, 19.04),
      sum = run(19.52, 20.56);
    for (let i = -4; i <= 4; i++) {
      const y = 2.08 + i * 0.39;
      line(p.gold, 2.76, y, 1.39, 3.9, 2.08, 1.39, 0.035);
      line(p.mint, 3.9, 2.08, 1.39, 5.1, y, 1.39, 0.035);
      if (t >= 15.92 && !sum)
        ball(
          b ? p.mint : p.pearl,
          2.76 + 1.14 * a + 1.2 * b,
          2.08 + i * 0.39 * (1 - a + b),
          1.48,
          0.077,
        );
    }
    if (t >= 19.52) {
      box(p.mint, 5.1, 2.08, 1.57, 0.07, 3.24, 0.07);
      ball(p.mint, 5.1 - 5 * sum, 0.46, 1.67, 0.13);
      ball(p.warm, -3 + 3.1 * sum, 0.46, 1.67, 0.12);
    }
    if (t >= 19.84)
      label(
        t >= 22.88
          ? 'A + B  /  Low-Rank Adapter (LoRA)'
          : t >= 21.2
            ? 'A + B  /  Low-Rank Adapter'
            : 'W + BA',
        0,
        -2.18,
        0.36,
        true,
      );
    else if (t >= 16.56)
      label(t >= 18.48 ? 'A narrows, B expands' : 'A narrows the signal', 0, -2.18, 0.36, true);
  }

  const picks = [3, 73, 111, 52, 119, 26, 94, 45];
  function gallery() {
    const split = run(32.96, 35.52),
      rim = run(46.96, 48.8);
    box(p.ceramic, 0, 0.12, 0, 11.4, 0.24, 5.2);
    for (let row = 0; row < 4; row++) {
      const step = 0.29 * row * split;

      for (let j = 0; j < 32; j++) {
        const index = row * 32 + j,
          k = picks.indexOf(index);
        const lift = k < 0 ? 0 : ease(41.68 + k * 0.16, 42.24 + k * 0.16, t);
        const x = (j - 15.5) * (0.26 + 0.07 * split),
          z = 0.35 - row * 0.42 - split * (0.67 + row * 0.2 - 0.62 * (x / 5.2) ** 2);
        if (step)
          box(p.ceramic, x, 0.24 + step / 2, z, 0.26 + 0.07 * split, step, 0.42 + 0.2 * split);
        const top = 1.59 + step + 0.35 * lift;
        box(
          lift ? p.emerald : split ? (row % 2 ? p.silver : p.ceramic) : p.steel,
          x,
          top - 0.675,
          z,
          0.26,
          1.35,
          0.42,
        );
        box(
          lift ? p.mint : split ? p.obsidian : p.brass,
          x,
          top,
          z,
          0.25,
          0.028,
          split ? 0.38 : 0.035,
        );
        if (lift) box(p.jadeGlass, x, 0.24 + step + 0.175 * lift, z, 0.23, 0.35 * lift, 0.39);
        if (lift) line(p.mint, 0, 1.57, 1.75, x, top + 0.04, z, 0.043 * lift);
      }
    }
    if (t >= 27.04 && t < 31.04) {
      const scan = run(27.04, 31.04);
      box(p.gold, 8 * (scan - 0.5), 0.92, 0.58, 0.25, 1.35, 0.04);
      box(p.gold, 8 * (scan - 0.5), 1.62, -0.28, 0.25, 0.04, 1.72);
    }
    if (rim) {
      for (const side of [-1, 1]) {
        box(p.jadeGlass, side * (5.46 + 0.2 * (1 - rim)), 0.86, -0.88, 0.09, 1.22, 3.3);
        box(
          p.jadeGlass,
          0,
          side < 0 ? 1.36 : 0.36,
          -0.88 + side * (1.68 + 0.1 * (1 - rim)),
          10.8,
          0.22,
          0.09,
        );
      }
    }
    box(p.steel, 0, 0.43, 2.71, 0.85, 0.38, 0.32);
    put(hex, p.brass, 0, 0.43, 1.75, 0.79, 0.38, 0.79);
    put(hex, p.glass, 0, 0.96, 1.75, 0.68, 0.68, 0.68);
    for (let i = 0; i < 6; i++) {
      const theta = (i * Math.PI) / 3 + Math.PI * run(39.84, 41.92);
      box(
        p.brass,
        0.34 * Math.sin(theta),
        1.22,
        1.75 + 0.34 * Math.cos(theta),
        0.12,
        0.12,
        0.46,
        theta + 0.61,
      );
    }
    if (t >= 37.28)
      ball(
        t < 41.68 ? p.pearl : p.mint,
        0,
        0.86 + 0.71 * run(38.4, 39.64),
        2.74 - 0.99 * run(39.64, 41.12),
        0.23,
      );
    label(
      t < 28.4
        ? 'Compute per word'
        : t < 32.96
          ? 'One giant block'
          : t < 35.84
            ? 'Specialist networks'
            : '128 experts',
      0,
      3.21,
      0.44,
    );
    if (t >= 41.12) label(t < 44 ? 'Router' : 'Router  /  Top 8 of 128', 0, -1.85, 0.31, true);
    if (t >= 51.6) label('Mixture of Experts (MoE)  /  120 Experts Idle', 0, 2.42);
    else if (t >= 46.4) label('120 experts idle', 0, 2.42);
    else if (t >= 37.28 && t < 41.12) label('Token (word piece)', 0, 2.42);
  }

  function queues() {
    const skew = run(61.6, 62.48),
      stall = run(65.68, 66.56);
    for (const side of [-1, 1]) box(p.silver, side * 5.28, 1.34, -1.9, 0.27, 2.68, 0.36);
    box(p.brass, 0, 2.49 - 1.39 * stall, -1.9, 10.29, 0.24, 0.32);
    label('Regroup Barrier', 0, 3.18, 0.44);
    box(p.steel, 0, 0.11, 2.34, 10.8, 0.22, 0.56);
    for (let chip = 0; chip < 4; chip++) {
      const x = (chip - 1.5) * 2.75,
        busy = chip === 1;
      box(p.steel, x, 0.17, 0, 2.2, 0.34, 3.6);
      for (let i = 0; i < 32; i++) {
        box(
          !busy && stall ? p.aluminum : p.silver,
          x + ((i % 8) - 3.5) * 0.25,
          0.58,
          -1.21 + Math.floor(i / 8) * 0.47,
          0.19,
          0.48,
          0.32,
        );
      }
      const m =
        busy && t >= 63.76 ? p.laser : !busy && stall ? p.idle : t >= 56.4 ? p.gold : p.brass;
      box(m, x, 0.33, 1.73, 2, 0.07, 0.08);
      line(m, x, 0.38, 2.34, x, 0.44, 0.91, 0.073);
      if (skew && !busy)
        line(
          t < 63.76 ? p.gold : p.terracotta,
          x,
          0.38,
          2.34,
          x + (-1.375 - x) * skew,
          0.44,
          0.91,
          0.075,
        );
      const state = t < 63.76 ? '' : busy ? ' · Queue Stall' : t >= 65.68 ? ' · Idle' : '';
      label('Chip ' + chip + state, x, -1.63, 0.21, true, true);
    }
    // Two early jobs per neighbor. The other eighteen accumulate on chip 1.
    const served = 4 * clamp((t - 64.72) / (68.28 - 64.72), 0, 1);
    for (let i = 0; i < 24; i++) {
      const busy = i >= 6,
        n = i - 6;
      const target = busy ? -1.375 : ([0, 2, 3][i % 3] - 1.5) * 2.75;
      const enter = ease(56.4 + (i * 1.2) / 23, 57.04 + (i * 1.2) / 23, t);
      const route = ease(61.6 + (i * 1.28) / 23, 62.4 + (i * 1.28) / 23, t);
      if (!enter || (!busy && t >= 64.32) || (busy && n + 1 <= served)) continue;
      const x = (i - 11.5) * 0.426;
      const y = busy ? 0.51 + 0.214 * Math.max(0, n - served) : 0.47 + 0.24 * Math.floor(i / 3);
      ball(
        busy && route === 1 ? (n % 2 ? p.redGlass : p.terracotta) : p.pearl,
        x + (target - x) * route,
        0.36 + (y - 0.36) * route,
        2.75 - enter * 0.41 - route * 1.43,
        0.103 * enter * (busy ? clamp(n + 1 - served, 0, 1) : 1 - run(63.68, 64.32)),
      );
    }
    if (t >= 63.76) {
      const pulse = 0.5 + 0.5 * Math.cos((t - 63.76) * Math.PI * 3);
      box(p.redGlass, -1.375, 0.37, 0.91, 2.05, 0.04 + 0.02 * pulse, 1.04);
      label('Unbalanced Experts  /  Chips Wait for Slowest Queue', 0, 2.42, 0.35);
    }
  }

  function threshold() {
    const shift = run(73.76, 74.16),
      flip = run(74.24, 74.48),
      reset = run(77.92, 79.04);
    const tilt = (-flip * (1 - reset) * 2.5 * Math.PI) / 180;
    box(p.steel, 0, 0.13, 1.8, 6.4, 0.26, 1.26);
    box(p.obsidian, 0, 0.74, 1.8, 0.69, 0.69, 0.65, 0, Math.PI / 4);
    box(reset ? p.emerald : p.brass, 0, 1.33, 1.8, 5.65, 0.2, 0.46, 0, tilt);
    for (let i = -20; i <= 20; i++)
      box(p.silver, i * 0.135, 0.46, 2.27, 0.036, i % 5 ? 0.22 : 0.4, 0.08);
    box(reset ? p.mint : p.gold, 0.135 * shift * (1 - reset), 0.74, 2.27, 0.08, 0.23, 0.12);
    label(
      t >= 73.76 && !reset ? 'Router Threshold  /  Tiny Rounding Flip' : 'Router Threshold',
      0,
      3.16,
      0.43,
    );
    const travel =
      0.34 * run(75.52, 76.16) +
      0.29 * run(76.16, 76.8) +
      0.29 * run(76.8, 77.2) +
      0.08 * run(77.2, 77.68);
    if (reset > 0 && reset < 1) {
      const z = 2.6 - 6 * reset;
      box(p.gold, 0, 1.95, z, 10, 0.04, 0.05);
      box(p.mint, 0, 1.95, z + 0.12, 10, 0.04, 0.08);
    }
    if (t >= 70.8 && !reset) {
      const roll = run(74.72, 75.52);
      ball(
        p.pearl,
        2 * roll + 2.5 * travel,
        1.65 + 0.68 * (1 - run(70.8, 71.76)) - 0.9 * roll,
        1.8 - 0.7 * roll - 4 * travel,
        0.22,
      );
    }
    for (const side of [-1, 1]) {
      const wrong = side === 1 && !reset;
      const lane = wrong ? p.terracotta : p.emerald;
      const yaw = -side * Math.atan2(2.5, 4);
      box(p.steel, side * 3.25, 0.21, -0.9, 1.08, 0.42, 4.85, yaw);
      box(lane, side * 3.25, 0.45, -0.9, 0.78, 0.07, 4.85, yaw);
      for (const edge of [-1, 1])
        box(
          p.silver,
          side * 3.25 + edge * 0.4,
          0.49,
          -0.9 + edge * side * 0.25,
          0.09,
          0.15,
          4.85,
          yaw,
        );
      for (let i = 0; i < 3; i++) {
        const u = 0.34 + i * 0.29,
          x = side * (2 + 2.5 * u),
          z = 1.1 - 4 * u;
        const hit = t >= [76.16, 76.8, 77.2][i];
        for (const edge of [-1, 1])
          box(p.ceramic, x + edge * 0.47, 0.96, z + edge * side * 0.294, 0.13, 1.08, 0.22, yaw);
        box(
          reset ? p.jadeGlass : wrong && hit ? p.redGlass : p.glass,
          x,
          1.6,
          z,
          1.25,
          0.19,
          0.32,
          yaw,
        );
        if (reset || (wrong && hit))
          box(reset ? p.mint : p.gold, x, 1.72, z, 1.24, 0.04, 0.29, yaw);
        if (side === 1) label('L+' + (i + 1), x * 0.87, 0.41 + i * 0.62, 0.24, true, true);
      }
      if (t >= 79.92) {
        const h = 1.05 * run(79.92, 80.8);
        if (h) box(side < 0 ? p.brass : p.emerald, side * 0.62, 0.26 + h / 2, 2.18, 0.27, h, 0.24);
      }
      if (t >= 81.12) {
        for (let i = 0; i < 3; i++) {
          const u = (t - 81.12) * 0.65 - i / 3;
          if (u >= 0) ball(p.pearl, side * (2 + 2.5 * (u % 1)), 0.67, 1.1 - 4 * (u % 1), 0.17);
        }
      }
    }
    if (t >= 72.08 && !reset) {
      label('Correct Lane', -3.8, -0.52, 0.27, true);
      label('Wrong Lane', 3.8, -0.52, 0.27, true);
    }
    if (t >= 79.92)
      label(t >= 81.12 ? 'Lean Adapters  /  Balanced, Exact Routing' : 'Lean Adapters', 0, 2.42);
    else if (t >= 70.8 && !reset)
      label(
        t < 73.76 ? 'Margin ~ 0' : t < 75.52 ? '+1 tick' : 'A different expert',
        0,
        2.42,
        0.37,
        false,
        t < 75.52,
      );
  }

  const shots = [adapter, gallery, queues, threshold];
  return {
    draw(time) {
      t = time;
      labels.forEach((mesh) => (mesh.visible = false));
      const eye = rail.position(t),
        focus = rail.lookAt(t);
      notes.position.lerpVectors(eye, focus, 0.5);
      notes.lookAt(eye);
      notes.scale.setScalar((eye.distanceTo(focus) * Math.tan((rail.fov(t) * Math.PI) / 360)) / 9);
      stages.forEach((stage, i) => {
        stage.begin();
        const distance = Math.abs(stage.root.position.x - focus.x);
        if (distance < 16) {
          put = stage.put;
          alpha = 1 - ease(0, 2, distance);
          shots[i]();
        }
        stage.end();
      });
    },
    dispose() {
      scene.background = old;
      notes.removeFromParent();
      stages.forEach((stage) => stage.dispose());
      labels.forEach(({ material }) => {
        material.map!.dispose();
        material.dispose();
      });
      for (const geometry of [cube, plane, hex, sphere]) geometry.dispose();
    },
  };
};

export const foundation07Cinema: CinemaTourSpec = {
  id: 'foundations-f07',
  track: 17,
  title: 'LoRA & Mixture of Experts (MoE)',
  duration,
  audio: { voiceover: '/audio/f07-vo.mp3', music: '/audio/f07-score.mp3', musicVolume: 0.16 },
  beats,
  rail,
  mount,
  glossary,
};
