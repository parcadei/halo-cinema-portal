import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { batches } from '../engine/batches';
import { CameraRail } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

function chapter(title: string, paragraph: string, lines: CinemaBeat['captions']): CinemaBeat {
  const start = lines[0][0];
  return { title, paragraph, start, captions: lines.map(([time, line]) => [time - start, line]) };
}

const beats = [
  chapter(
    'Moving fewer bits',
    '[BF16] keeps the wide range of a 32-bit number. [FP8] halves the traffic again, but leaves fewer possible values.',
    [
      [0, 'AI chips spend more time'],
      [1.84, 'moving numbers than multiplying them,'],
      [4, 'so shrinking each number unlocks speed.'],
      [6.8, 'Models pack 32-bit values'],
      [8.84, 'into 16 bits,'],
      [10.24, 'keeping wide range while trimming decimals,'],
      [12.68, 'a format called BF16.'],
      [15.12, 'Dropping to 8 bits halves traffic again'],
      [17.6, 'and doubles matrix throughput,'],
      [19.6, 'a coarser format called FP8.'],
    ],
  ),
  chapter(
    'The gap between numbers',
    'One [ULP] is one step on the ruler. At each power of two, the step doubles in size.',
    [
      [22.88, 'To see the cost,'],
      [24.08, 'picture numbers from one to two on a ruler.'],
      [26.96, 'Thirty-two bits pack'],
      [28.24, 'over eight million marks there,'],
      [30.12, 'while BF16 holds 128 ticks,'],
      [33.24, 'and FP8 leaves eight.'],
      [35.28, 'Unlike a tape measure,'],
      [36.76, 'spacing doubles when values double,'],
      [38.6, 'and results snap to the nearest mark,'],
      [40.88, 'a tick gap called one ULP,'],
      [43.44, 'Unit in the Last Place.'],
    ],
  ),
  chapter(
    'One round or two?',
    'A fused multiply-add, or [FMA], keeps the exact product until after addition. Rounding twice can shift the answer by one [ULP].',
    [
      [46.048, 'One tick seems harmless'],
      [47.44, 'until hardware merges steps.'],
      [49.6, 'Computing A times B plus C'],
      [51.84, 'separately rounds twice,'],
      [53.68, 'after multiplying and after adding.'],
      [56, 'Instead, chips add C'],
      [57.76, 'to the unrounded product'],
      [59.12, 'and round once,'],
      [60.32, 'a fused multiply-add called FMA.'],
      [63.36, 'On a midpoint tie,'],
      [64.72, 'one round differs from two'],
      [66.24, 'by one ULP,'],
      [67.76, 'flipping close decisions.'],
    ],
  ),
  {
    ...chapter(
      'Off the scale',
      'Zero divided by zero has no mark on the ruler. Its result, [NaN], spreads through the additions and multiplications that follow.',
      [
        [70.272, 'Yet rounding lands on a tick,'],
        [72.2, 'while illegal math has no mark.'],
        [74.24, 'Divide zero by zero,'],
        [75.8, 'and hardware emits'],
        [76.68, 'a contagious poison value called'],
        [78.8, 'NaN, Not a Number.'],
        [80.88, 'Any math touching it'],
        [82.04, 'turns invalid too,'],
        [83.28, 'spoiling a training step.'],
      ],
    ),
    dark: true,
  },
];

const duration = 84.8 + 1.2;
const rail = new CameraRail(
  [
    [0, 0],
    [21.28, 0],
    [22.88, 16],
    [44.448, 16],
    [46.048, 32],
    [68.672, 32],
    [70.272, 48],
    [79.28, 48],
    [80.88, 64],
    [duration, 64],
  ].map(([t, x]) => ({
    t,
    position: [x, 14.8 - 0.014 * t, 17 - 0.017 * t],
    lookAt: [x, 0.8, 0],
    fov: 24,
  })),
);

const glossary = {
  BF16: 'A 16-bit number with one sign bit, eight exponent bits for range and seven fraction bits for precision.',
  FP8: 'An 8-bit number. E4M3 uses four exponent bits and three fraction bits, trading range and precision for speed.',
  ULP: 'Unit in the Last Place: the gap from one representable number to the next.',
  FMA: 'Fused multiply-add: multiply, add to the exact product, then round just once.',
  NaN: 'Not a Number: a result of invalid operations such as zero divided by zero. Adding or multiplying it produces another NaN.',
};

const mount: CinemaTourSpec['mount'] = (scene, p) => {
  const old = scene.background,
    day = new Color('#f5f4f0'),
    night = new Color('#07090e');
  const sky = (scene.background = day.clone());
  const box = new BoxGeometry(),
    tile = new RoundedBoxGeometry(1, 1, 1, 2, 0.085),
    ball = new SphereGeometry(1, 32, 20),
    drum = new CylinderGeometry(1, 1, 1, 48),
    shard = new OctahedronGeometry(1),
    plane = new PlaneGeometry();
  const cobalt = new MeshStandardMaterial({
    color: '#153f84',
    roughness: 0.3,
    metalness: 0.42,
    emissive: '#031839',
  });
  const notes = new Group(),
    labels = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>();
  const fault = batches();
  fault.root.name = 'NaN in transit';
  scene.add(notes, fault.root);
  const shots = [traffic, scales, rounding, invalid, propagation];
  const stages = shots.map(() => batches());
  stages.forEach(({ root }, i) => {
    root.position.x = i * 16;
    scene.add(root);
  });
  let t = 0,
    batch = stages[0],
    alpha = 1;
  function ease(a: number, b: number) {
    const u = clamp((t - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  }
  function label(
    line: string,
    x: number,
    y: number,
    size = 0.38,
    max = 10,
    mono = false,
    light = false,
  ) {
    if (alpha <= 0) return;
    const key = [line, mono, light].join(':');
    let mesh = labels.get(key);
    if (!mesh) {
      const canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d')!;
      const font = mono
        ? "500 72px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "600 72px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      ctx.font = font;
      const w = Math.ceil(ctx.measureText(line).width) + 100;
      canvas.width = w * 2;
      canvas.height = 240;
      ctx.scale(2, 2);
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (light) {
        ctx.fillStyle = 'rgba(12,16,22,0.99)';
        ctx.beginPath();
        ctx.roundRect(0, 0, w, 120, 60);
        ctx.fill();
      }
      ctx.shadowColor = light ? '#07090e' : 'rgba(248, 246, 240, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = light ? '#f4f2ec' : '#141619';
      ctx.fillText(line, w / 2, 61);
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
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      mesh.name = line;
      mesh.renderOrder = 6;
      notes.add(mesh);
      labels.set(key, mesh);
    }
    const width = mesh.material.map!.image.width / 2,
      scale = Math.min(size / 72, max / width);
    mesh.scale.set(width * scale, 120 * scale, 1);
    mesh.position.set(x, y, 0);
    mesh.material.opacity = alpha;
    mesh.visible = true;
  }
  function slab(m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    batch.put(tile, m, x, y, z, w, h, d);
  }
  function sphere(m: Material, x: number, y: number, z: number, r: number) {
    batch.put(ball, m, x, y, z, r, r, r);
  }
  function traffic() {
    const half = ease(8.84, 10.16),
      quarter = ease(15.12, 16.16),
      dual = ease(17.84, 18.24);
    const bits = 32 - 16 * half - 8 * quarter;
    label(
      t < 6.8
        ? 'Moving numbers'
        : t < 10.16
          ? 'FP32   /   32 bits'
          : t < 16.16
            ? 'BF16   /   16 bits'
            : 'FP8 E4M3   /   8 bits',
      0,
      2.95,
      0.48,
      10,
      t >= 6.8,
    );
    slab(p.steel, 0, 0.29, 0.7, 10.5, 0.58, 2.65);
    for (const z of [-0.43, 1.83]) {
      slab(p.silver, 0, 0.63, z, 10.2, 0.13, 0.14);
      slab(p.strip, 0, 0.71, z, 10, 0.035, 0.035);
    }
    const travel = (t + Math.max(0, t - 10.16)) * 0.52;
    for (let i = 0; i < 4; i++) {
      const u = (i + travel) % 4;
      const width = ((1.65 * bits) / 32) * Math.min(1, u * 5, (4 - u) * 5);
      if (width <= 0) continue;
      const x = -4.62 + u * 1.84;
      slab(p.ceramic, x, 0.78, 0.7 - 0.5 * quarter, width, 0.38, 1.7 - 0.92 * quarter);
      if (quarter > 0) slab(p.jadeGlass, x, 0.78, 1.2, width, 0.38, 0.78 * quarter);
    }
    slab(p.aluminum, 3.98, 0.87, 0.7, 2.12, 0.58, 2.1);
    for (const side of [-1, 1]) {
      const x = 3.98 + side * 0.49,
        z = 0.7 + side * 0.42;
      const spin =
        side *
        (Math.floor(travel) + Math.min(1, (travel % 1) * 2) + Math.max(0, t - 17.84) * 1.04) *
        Math.PI;
      batch.put(drum, p.brass, x, 1.31, z, 0.52, 0.3, 0.52);
      batch.put(box, p.obsidian, x, 1.48, z, 0.86, 0.035, 0.12, 0, spin);
      batch.put(drum, side < 0 || dual > 0 ? p.gold : p.steel, x, 1.55, z, 0.14, 0.1, 0.14);
    }
    const reveal = ease(4.32, 6.32);
    if (reveal > 0) {
      slab(p.obsidian, 0, 0.3, -1.64 - 1.2 * (1 - reveal), bits * 0.31 + 0.24, 0.6, 1.13);
      for (let i = 0; i < bits; i++) {
        const m =
          i === 0 ? p.brass : i < (t < 15.68 ? 9 : 5) ? cobalt : t < 15.68 ? p.silver : p.emerald;
        slab(
          m,
          (i + 0.5 - bits / 2) * 0.31,
          0.76,
          -1.64 - 1.2 * (1 - reveal),
          0.28 * Math.min(1, bits - i),
          0.32,
          0.94,
        );
      }
    }
    label(
      t < 6.8
        ? 'Memory traffic bottleneck'
        : t < 10.16
          ? '1 sign · 8 exponent · 23 fraction'
          : t < 16.16
            ? '1 sign · 8 exponent · 7 fraction'
            : t < 17.84
              ? '1 sign · 4 exponent · 3 fraction'
              : 'Half the traffic · Twice the matrix throughput',
      0,
      2.17,
      0.38,
    );
  }

  function ruler(m: Material, left: number, z: number, width: number, count: number, depth = 0.95) {
    if (width <= 0) return;
    slab(m, left + width / 2, 0.31, z, width, 0.62, depth);
    const spacing = width / count;
    for (let i = 0; i <= count; i++) {
      const major = i % Math.max(1, count / 8) === 0;
      batch.put(
        box,
        m === p.steel ? p.silver : p.obsidian,
        left + i * spacing,
        0.64,
        z,
        Math.min(spacing * 0.38, 0.065),
        0.04,
        depth * (major ? 0.88 : 0.46),
      );
    }
  }
  function scales() {
    if (t < 35.28) {
      label('1.0', -3.15, 2.92, 0.38, 1, true);
      label('2.0', 5.05, 2.92, 0.38, 1, true);
      const names = ['FP32', 'BF16', 'FP8 E4M3'],
        counts = ['8,388,608 ticks', '128 ticks', '8 ticks'];
      const row = t < 30.32 ? 0 : t < 33.44 ? 1 : 2;
      for (let i = 0; i < 3; i++) {
        const z = (i - 1) * 1.94;
        // The silver engraving represents the millions of marks below pixel resolution.
        ruler([p.silver, p.steel, p.brass][i], -3.15, z, 8.2, [320, 128, 8][i], 1.25);
        label(names[i], -4.42, -z * 0.67 - 0.1, 0.32, 2.04, true);
        if (t >= [28.48, 31.6, 34.56][i])
          label(counts[i], 0.95, -z * 0.67 - 0.1, 0.33, 5, true, true);
      }
      label(
        t < 26.96
          ? 'How many steps fit between one and two?'
          : ['23 fraction bits', 'Step size   0.0078125', 'Step size   0.125'][row],
        0,
        2.15,
      );
    } else if (t < 38.6) {
      label('BF16   /   Spacing doubles at two', 0, 2.95, 0.44);
      const stretch = ease(36.76, 38.56);
      ruler(p.steel, -5.1, 0, 3.4, 128, 1.68);
      ruler(p.brass, -1.7, 0, 3.4 * (1 + stretch), 128, 1.68);
      for (const [x, value] of [
        [-5.1, 1],
        [-1.7, 2],
        [1.7 + 3.4 * stretch, 4],
      ])
        label(value.toFixed(1), x, 1.34, 0.34, 1, true);
      label('0.0078125', -3.4, -1.32, 0.35, 3.2, true);
      label('0.015625', 1.7 * stretch, -1.32, 0.35, 3.2, true);
      label('Not a tape measure', 0, -2.26);
    } else {
      const snap = ease(39.32, 40.16),
        close = ease(38.6, 39.52);
      label(t < 42 ? 'Round to the nearest mark' : '1 ULP · Unit in the Last Place', 0, 2.96, 0.46);
      ruler(p.steel, -4.8, 0.48, 9.6, 3, 1.7);
      for (const side of [-1, 1]) {
        const x = side * (2.44 - 0.84 * close);
        slab(p.brass, x, 0.9, -0.67, 0.16, 0.52, 1.46);
        label(side < 0 ? '64' : '65', x, -1.35, 0.36, 1.2, true, true);
      }
      slab(p.brass, 0, 0.9, -1.64, 5.14, 0.52, 0.28);
      const x = 0.24 + 1.36 * snap;
      sphere(p.glass, x, 1.96 - 0.8 * snap, 0.53, 0.45);
      sphere(p.mint, x, 1.96 - 0.8 * snap, 0.53, 0.24);
      label('1 / 128 = 0.0078125', 0, -2.26, 0.38, 8, true);
    }
  }
  function rounding() {
    label(
      t < 63.36
        ? 'a = 1.0078125    b = 1.5    c = 0.0078125'
        : '1.5234375  −  1.515625  =  0.0078125',
      0,
      3.18,
      0.37,
      10.6,
      true,
    );
    const tilt = (ease(67.76, 68.48) * Math.PI) / 90;
    for (const side of [-1, 1]) {
      const left = side < 0,
        x = side * 2.56;
      slab(p.ceramic, x, 0.31, -0.64, 4.47, 0.62, 3.77);
      for (const dx of [-0.6, 0.6]) slab(p.silver, x + dx, 0.69, -0.64, 0.12, 0.15, 3.52);
      const launch = ease(46.048, 49.4);
      const progress = left ? 0.5 * ease(49.6, 53.92) + 0.5 * ease(54.48, 55.28) : ease(56, 59.6);
      for (const z of [-0.68, 0.96]) {
        const bridge = !left && z < 0;
        slab(bridge ? p.glass : p.terracotta, x, 1.54, z, 1.68, 0.16, 0.27);
        for (const dx of [-0.76, 0.76])
          slab(bridge ? p.glass : p.brass, x + dx, 1.04, z, 0.16, 0.84, 0.27);
      }
      sphere(p.pearl, x, 0.99, -1.72 + launch * 0.24 + 2.58 * progress, 0.36);
      label(
        left ? 'Separate steps' : t < 62.32 ? 'Merged hardware' : 'FMA · One round',
        x,
        1.82,
        0.33,
        4.65,
      );
      const a =
        t < 50.24
          ? 'a × b'
          : t < 53.92
            ? '1.51171875'
            : t < 55.28
              ? 'Round 1 · 1.515625'
              : 'Round 2 · 1.5234375';
      const b =
        t < 56
          ? 'a × b + c'
          : t < 59.04
            ? '1.51171875'
            : t < 59.6
              ? '1.51953125'
              : 'Round 1 · 1.515625';
      label(left ? a : b, x, -2.33, 0.36, 4.2, true, true);
    }
    slab(p.obsidian, 0, 0.26, 2.12, 1.02, 0.52, 0.88);
    batch.put(tile, p.brass, 0, 0.63, 2.12, 8.76, 0.22, 0.68, 0, 0, -tilt);
    const token = -2.56 + 5.12 * ease(67.76, 69.04);
    sphere(p.pearl, token, 1.04 - token * Math.tan(tilt), 2.12, 0.3);
    label(
      t < 49.6
        ? 'Two paths through the same calculation'
        : t < 53.92
          ? 'Halfway between 1.5078125 and 1.515625'
          : t < 55.28
            ? 'Round to even · 1.515625'
            : t < 56
              ? 'Add c and round again'
              : t < 59.36
                ? 'Keep the exact product, then add c'
                : t < 63.36
                  ? 'Round the sum to even'
                  : t < 66.52
                    ? 'A midpoint tie'
                    : t < 67.76
                      ? 'One tick apart · 1 ULP'
                      : 'Decision flipped · Lane A to Lane B',
      0,
      2.5,
      0.37,
    );
  }
  function invalid() {
    const split = ease(72.4, 73.92),
      drop = ease(74.24, 75.76),
      burst = ease(76.4, 77.52);
    invalidLabels();
    const gap = 1.26 * drop;
    ruler(p.silver, -4.76, 0, 6.9 - gap, 128, 1.36);
    ruler(p.silver, 2.14 + gap, 0, 2.62 - gap, 16, 1.36);
    if (drop > 0) batch.put(drum, p.obsidian, 2.14, 0.16, 0, 1.18 * drop, 0.32, 1.18 * drop);
    if (split < 1) sphere(cobalt, 2.14, 0.99 + split, 0, 0.36 * (1 - split));
    if (split > 0 && burst < 1) {
      const r = 0.83 * split * (1 - burst);
      batch.put(shard, p.glass, 2.14, 2.07 - 0.9 * drop, 0, r, r, r, 0, split);
    }
  }
  function propagation() {
    invalidLabels();
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 4; col++) {
        const x = (col - 1.5) * 1.65,
          z = (row - 1.5) * 1.37 - 0.46;
        const distance = col + Math.abs(row - 1);
        const hit = t >= [81.44, 81.84, 82.04, 82.24, 82.64, 83.2][distance];
        const signal = hit ? p.laser : p.mint;
        slab(p.steel, x, 0.28, z, 1.32, 0.56, 1.08);
        slab(hit ? p.redGlass : p.jadeGlass, x, 0.65, z, 1.14, 0.18, 0.88);
        const angle = (((row + col) % 2) * Math.PI) / 4;
        for (const turn of [angle, angle + Math.PI / 2])
          batch.put(box, signal, x, 0.77, z, 0.68, 0.045, 0.09, 0, turn);
        if (col < 3) slab(hit ? p.laser : p.silver, x + 0.825, 0.44, z, 0.4, 0.1, 0.09);
        if (row < 3)
          slab(
            hit || (row === 0 && t >= [81.44, 81.84, 82.04, 82.24][col]) ? p.laser : p.silver,
            x,
            0.44,
            z + 0.685,
            0.09,
            0.1,
            0.38,
          );
      }
    slab(p.obsidian, 4, 0.31, -0.46, 0.68, 0.62, 5.26);
    const fault = ease(83.28, 84.8);
    if (fault < 1) slab(p.mint, 4, 0.64, -0.46 + 2.47 * fault, 0.32, 0.04, 4.94 * (1 - fault));
    if (fault > 0) slab(p.laser, 4, 0.68, -0.46 + 2.47 * (fault - 1), 0.35, 0.05, 4.94 * fault);
  }
  function carryFault() {
    const burst = ease(76.4, 77.52);
    const enter = ease(79.28, 81.44);
    const r = burst * (0.8 - 0.45 * enter);
    const x = 2.14 - 4.615 * enter;
    fault.put(
      shard,
      p.laser,
      x,
      1.16 + 0.72 * Math.sin(enter * Math.PI),
      -1.145 * enter,
      r,
      r,
      r,
      0.36,
      burst + enter * 3,
    );
  }
  function invalidLabels() {
    label(
      t < 74.24 ? 'Where does the result land?' : t < 78.8 ? '0.0 / 0.0' : 'NaN · Not a Number',
      0,
      2.96,
      0.46,
      10,
      t >= 74.24 && t < 78.8,
      true,
    );
    label(
      t < 72.4
        ? 'Rounding lands on a tick'
        : t < 76.4
          ? 'No mark for zero divided by zero'
          : t < 80.88
            ? 'An invalid result'
            : t < 83.28
              ? 'x + NaN = NaN     x × NaN = NaN'
              : 'Training step invalid',
      0,
      -2.36,
      0.38,
      10,
      t >= 80.88 && t < 83.28,
      true,
    );
  }
  return {
    draw(time) {
      t = time;
      sky.copy(day).lerp(night, ease(70.272, 71.072));
      labels.forEach((mesh) => (mesh.visible = false));
      const eye = rail.position(t),
        focus = rail.lookAt(t);
      fault.begin();
      fault.root.position.x = focus.x;
      if (t > 76.4) carryFault();
      fault.end();
      notes.position.lerpVectors(eye, focus, 0.5);
      notes.lookAt(eye);
      notes.scale.setScalar((eye.distanceTo(focus) * Math.tan((rail.fov(t) * Math.PI) / 360)) / 9);
      stages.forEach((stage, i) => {
        stage.begin();
        const distance = Math.abs(stage.root.position.x - focus.x);
        if (distance < 16) {
          batch = stage;
          alpha = 1 - clamp((distance - 1) / 1.5, 0, 1);
          shots[i]();
        }
        stage.end();
      });
    },
    dispose() {
      scene.background = old;
      fault.dispose();
      notes.removeFromParent();
      for (const stage of stages) stage.dispose();
      labels.forEach(({ material }) => {
        material.map!.dispose();
        material.dispose();
      });
      for (const resource of [box, tile, ball, drum, shard, plane, cobalt]) resource.dispose();
    },
  };
};

export const foundation09Cinema: CinemaTourSpec = {
  id: 'foundations-f09',
  track: 19,
  title: 'Precision: BF16, FP8, ULP, FMA & NaN',
  duration,
  audio: { voiceover: '/audio/f09-vo.mp3', music: '/audio/f09-score.mp3', musicVolume: 0.16 },
  beats,
  rail,
  mount,
  glossary,
};
