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
  TorusGeometry,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { batches } from '../engine/batches';
import { CameraRail, type CameraKey } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

function chapter(title: string, paragraph: string, lines: CinemaBeat['captions']): CinemaBeat {
  const start = lines[0][0];
  return {
    start,
    title,
    paragraph,
    dark: false,
    captions: lines.map(([t, line]) => [t - start, line]),
  };
}
const glossary = {
  RMSNorm:
    'Root Mean Square Normalization: rescales each vector by its root mean square magnitude without subtracting a mean, keeping activations stable across deep layers.',
  MLP: 'Multilayer Perceptron: the private per-token feed-forward block inside each transformer layer after attention.',
  SiLU: 'Sigmoid Linear Unit (x * sigmoid(x)): a smooth gating curve that tapers negatives gently instead of snapping cleanly to zero.',
  SwiGLU:
    'Swish-Gated Linear Unit: splits a vector into two parallel branches where a smooth SiLU gate multiplies the second branch element by element.',
  'residual connection':
    'A shortcut path that adds a layer update back onto its unmodified input instead of overwriting it.',
  'residual stream':
    'The continuous highway running from layer 1 to the top of the model, carrying the accumulated sum of every layer.',
  HBM: 'High-Bandwidth Memory: the large main memory off the compute cores where hauling full vectors back and forth creates bandwidth traffic.',
};
const beats = [
  chapter(
    'Keeping signals steady',
    '[RMSNorm] divides by the root mean square of the entries. It preserves their signs without subtracting their mean.',
    [
      [0.0, 'When numbers pass through 30+ stacked layers,'],
      [3.28, 'repeated math can blow them toward infinity'],
      [5.84, 'or shrink them to zero.'],
      [7.76, 'So before each block, a lightweight leveler'],
      [10.4, 'rescales every vector by its RMS magnitude,'],
      [14.28, 'without even computing a mean,'],
      [15.96, 'to keep signals calm,'],
      [17.48, 'a normalization step called RMSNorm.'],
    ],
  ),
  chapter(
    'A smooth gate for each number',
    'The [MLP] works on one token at a time. In [SwiGLU], a [SiLU] gate scales each matching value.',
    [
      [21.84, 'After attention gathers context across words,'],
      [24.84, 'each token enters a private thinking block,'],
      [27.44, 'the feed-forward MLP.'],
      [29.76, 'Instead of a blunt on-or-off switch,'],
      [32.08, 'modern models split that vector'],
      [33.76, 'into two parallel branches.'],
      [35.92, 'One branch acts as a smooth valve,'],
      [36.96, 'a SiLU gate, multiplying the other'],
      [40.56, 'element by element to filter what matters,'],
      [43.2, 'a gated activation called SwiGLU.'],
    ],
  ),
  chapter(
    'Keeping earlier clues',
    'A [residual connection] adds an update to the running sum carried by the [residual stream].',
    [
      [46.64, 'Yet replacing values at every step'],
      [48.8, 'would erase earlier clues.'],
      [50.8, 'Instead of overwriting the original token,'],
      [53.2, 'each layer adds its small update'],
      [55.12, 'onto an unbroken express highway'],
      [57.28, 'from layer one to the top,'],
      [58.96, 'a shortcut called a residual connection,'],
      [61.36, 'or residual stream.'],
    ],
  ),
  chapter(
    'One less memory trip',
    'Fusing addition and [RMSNorm] avoids writing and rereading the intermediate sum in [HBM]. The result stays the same.',
    [
      [63.92, 'Between blocks, running that addition'],
      [65.96, 'and the next rescaling separately'],
      [68.0, 'forces the chip to haul the stream'],
      [69.84, 'back and forth to slow main memory, HBM.'],
      [73.32, 'Fusing residual add with RMSNorm on chip'],
      [76.56, 'skips that round trip'],
      [77.84, 'and saves massive HBM traffic.'],
    ],
  ),
];

function key(t: number, x: number, y: number, z: number): CameraKey {
  return { t, position: [x - 0.45, y, z], lookAt: [x, 0.7, 0], fov: 25.5 };
}
const rail = new CameraRail([
  key(0, -0.2, 10.6, 14.95),
  key(10.4, 0, 10.75, 15),
  key(20.24, 0.1, 10.85, 15.1),
  key(21.84, 13.8, 10.9, 15.15),
  key(35.92, 14, 11, 15.2),
  key(45.04, 14.1, 11.1, 15.3),
  key(46.64, 27.8, 11.2, 15.4),
  key(62.32, 28.1, 11.3, 15.5),
  key(63.92, 41.8, 11.45, 15.7),
  key(80.08, 42, 11.5, 15.8),
  key(81.28, 42, 11.5, 15.8),
]);

const mount: CinemaTourSpec['mount'] = (scene, p) => {
  const old = scene.background;
  scene.background = new Color('#f5f4f0');
  const stages = beats.map(() => batches());
  stages.forEach(({ root }, i) => {
    root.position.x = i * 14;
    scene.add(root);
  });
  let { root, put } = stages[0];
  let alpha = 1;
  const box = new BoxGeometry(),
    shell = new RoundedBoxGeometry(1, 1, 1, 2, 0.09),
    ring = new TorusGeometry(1, 0.095, 12, 56),
    drum = new CylinderGeometry(1, 1, 1, 48),
    plane = new PlaneGeometry();
  const labels = new Map<string, Mesh<typeof plane, MeshBasicMaterial>>();
  function label(
    line: string,
    x: number,
    y: number,
    z: number,
    size: number,
    max: number,
    light = true,
    mono = false,
  ) {
    if (!alpha) return;
    let mesh = labels.get(line);
    if (!mesh) {
      const canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d')!;
      const font = mono
        ? "600 64px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "650 64px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      ctx.font = font;
      const width = Math.ceil(ctx.measureText(line).width) + 80;
      canvas.width = width * 2;
      canvas.height = 224;
      ctx.scale(2, 2);
      if (light) {
        ctx.fillStyle = 'rgba(21,24,28,0.97)';
        ctx.beginPath();
        ctx.roundRect(0, 0, width, 112, 56);
        ctx.fill();
      }
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = light ? '#15181c' : 'rgba(248, 246, 240, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = light ? '#fffaf1' : '#15181c';
      ctx.fillText(line, width / 2, 58);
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
      root.add(mesh);
      labels.set(line, mesh);
    }
    const width = mesh.material.map!.image.width / 2,
      scale = Math.min(size / 64, max / width);
    mesh.scale.set(width * scale, 112 * scale, 1);
    mesh.position.set(x, y, z);
    mesh.rotation.x = -0.58;
    if (mesh.parent !== root) root.add(mesh);
    mesh.material.opacity = alpha;
    mesh.visible = true;
  }
  function legend(title: string, detail: string, mono = false) {
    label(title, 0, 3.93, 0.45, 0.41, 9.3, false);
    label(detail, 0, 0.65, 3.08, 0.31, 8, true, mono);
  }
  function deck(x: number, z: number, w: number, d: number) {
    put(shell, p.steel, x, 0.16, z, w, 0.32, d);
    put(shell, p.brass, x, 0.33, z, w - 0.12, 0.045, d - 0.1);
    put(shell, p.obsidian, x, 0.4, z, w - 0.16, 0.12, d - 0.14);
  }
  function bar(m: Material, x: number, y: number, z: number, w: number, h: number) {
    put(shell, m, x, y + h / 2, z, w, h, w);
  }
  let t = 0;
  function ease(a: number, b: number) {
    const u = clamp((t - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  }

  function normalize() {
    const calm = ease(15.96, 17.44),
      lower = ease(7.76, 10.32);
    legend(
      t < 7.76
        ? '32 stacked layers'
        : t < 15.96
          ? 'A leveler before each block'
          : t < 19.2
            ? 'Steady signal strength'
            : 'RMSNorm',
      t < 4.32
        ? 'Repeated multiplication'
        : t < 6.08
          ? 'Growing toward infinity'
          : t < 7.76
            ? 'Growing toward infinity   /   Shrinking toward zero'
            : t < 12.32
              ? 'Scale all eight entries together'
              : t < 14.28
                ? 'RMS = √mean(x²)'
                : t < 15.96
                  ? 'Mean shift: skipped'
                  : t < 19.2
                    ? 'RMS = 1.0'
                    : 'Root mean square normalization',
      t >= 12.32 && t < 14.28,
    );
    for (const side of [-1, 1]) {
      const z = side * 0.88;
      deck(1, z, 7.3, 1.56);
      for (let i = 0; i < 32; i++) {
        const x = -2.3 + i * 0.212;
        for (const edge of [-1, 1])
          put(box, p.aluminum, x, 0.84, z + edge * 0.54, 0.055, 0.76, 0.055);
        put(box, p.silver, x, 1.22, z - 0.54, 0.12, 0.065, 0.12);
        const drift = side < 0 ? ease(4.32, 5.68) : ease(6.08, 7.12);
        const raw = side < 0 ? 0.075 * 1.12 ** i : 1.12 * 0.88 ** i;
        const arrival = clamp(32 * ease(0.64, 3.2) - i, 0, 1);
        const h = 0.035 + 0.74 * arrival + (raw - 0.74) * drift * (1 - calm);
        const balanced = calm > i / 32;
        put(
          box,
          balanced ? p.emerald : drift && side < 0 ? p.terracotta : p.ceramic,
          x,
          0.46 + h / 2,
          z,
          0.15,
          h,
          0.68,
        );
        put(
          box,
          balanced && Math.abs(31 * ease(17.48, 20.4) - i) < 1.5
            ? p.strip
            : balanced
              ? p.mint
              : drift && side < 0
                ? p.laser
                : p.warm,
          x,
          0.48 + h,
          z,
          0.15,
          0.04,
          0.68,
        );
      }
    }
    deck(-3.67, 0, 2.06, 3.3);
    const y = 2.49 - lower * 1.03;
    put(drum, p.aluminum, -3.67, (y + 0.39) / 2, 0, 0.88, y - 0.53, 0.88);
    put(drum, p.jadeGlass, -3.67, y, 0, 0.86, 0.14, 0.86);
    put(ring, p.brass, -3.67, y + 0.16, 0, 0.89, 0.89, 0.89, Math.PI / 2);
    const values = [0.34, 0.8, 0.25, 0.63, 0.48, 0.96, 0.42, 0.68];
    const rms = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0) / 8);
    for (const [i, v] of values.entries()) {
      const square = ease(12.32, 13.28) - ease(14.16, 15.92);
      const h = v + (v * v - v) * square + calm * ((v / rms) * 0.74 - v);
      bar(p.ceramic, -4.3 + i * 0.18, y + 0.1, 0, 0.13, h);
    }
    if (t >= 10.4) {
      put(ring, p.gold, -3.67, y + 0.1 + rms, 0, 0.78, 0.78, 0.38, Math.PI / 2);
      for (const sign of [-1, 1])
        put(shell, p.brass, -3.67 + sign * (0.97 - 0.08 * calm), y + 0.66, 0, 0.09, 0.8, 0.42);
      put(drum, p.silver, -3.67, 0.54, 1.27, 0.31, 0.15, 0.31);
      put(box, p.obsidian, -3.67, 0.63, 1.15, 0.04, 0.04, 0.23);
    }
  }

  function silu(x: number) {
    return x / (1 + Math.exp(-x));
  }
  function gate() {
    const enter = ease(25.04, 27.36),
      split = ease(32.8, 35.72),
      open = ease(37.12, 39.36);
    legend(
      t < 24.84
        ? 'Attention across words'
        : t < 28.48
          ? 'One token at a time'
          : t < 32.8
            ? 'Feed-forward MLP'
            : t < 37.12
              ? 'Two parallel branches'
              : t < 38.4
                ? 'A smooth valve'
                : t < 44.72
                  ? 'SiLU gate'
                  : 'SwiGLU',
      t < 24.84
        ? 'Tokens share context'
        : t < 29.76
          ? 'No mixing inside the block'
          : t < 32.8
            ? 'A simple switch: 0 or 1'
            : t < 38.4
              ? 'Value branch   /   Gate branch'
              : t < 39.44
                ? 'SiLU(x) = x × sigmoid(x)'
                : t < 41.92
                  ? 'Multiply matching entries'
                  : 'Each gate filters its own value',
      t >= 38.4 && t < 39.44,
    );
    deck(-3.89, 0, 1.44, 4.36);
    for (let i = 0; i < 4; i++) {
      const z = i - 1.5;
      put(drum, p.silver, -3.89, 0.55, z, 0.4, 0.18, 0.4);
      if (i !== 1) put(shell, p.ceramic, -3.89, 0.88, z, 0.53, 0.48, 0.53);
      if (t >= 22.32 && t < 24.84 && i < 3) {
        put(box, p.strip, -3.89, 0.91, z + 0.5, 0.075, 0.075, 1);
        const gather = ease(22.64, 24.72);
        put(shell, p.gold, -3.89, 1.21, z + (i ? 1 : 0) + gather * (i ? -i : 1), 0.14, 0.14, 0.14);
      }
    }
    deck(0.92, 0, 7.36, 4.6);
    put(shell, p.ceramic, 0.92, 0.92, -2.06, 7.18, 0.94, 0.33);
    for (const sign of [-1, 1]) {
      put(shell, p.ceramic, 0.92 + sign * 3.42, 0.84, 0, 0.32, 0.8, 4.24);
      put(box, p.brass, -1.62, 0.52, sign * 0.63, 1.86, 0.09, 0.13, 0, -sign * 0.75);
      put(shell, p.aluminum, 1.45, 0.54, sign * 1.25, 5.46, 0.16, 1.02);
    }
    if (t < 32.8)
      put(
        shell,
        p.pearl,
        -3.89 + enter * 2.19,
        0.88 + Math.sin(enter * Math.PI),
        -0.5 * (1 - enter),
        0.55,
        0.55,
        0.55,
      );
    if (t >= 30.32 && t < 32.8)
      put(shell, p.terracotta, -1.7, 1.67, 0, 0.86, 0.14, 0.86, t >= 30.8 && t < 31.56 ? 1.48 : 0);
    if (t < 32.8) return;
    if (t >= 34.48 && t < 39.44) {
      label('Value', -1.94, 1.35, -1.25, 0.24, 1.36);
      label('Gate', -1.94, 1.35, 1.25, 0.24, 1.36);
    }
    if (t >= 37.12) {
      put(shell, p.steel, -3.81, 1.63, 0, 1.85, 1.98, 0.17);
      put(box, p.silver, -3.81, 1.32, 0.11, 1.65, 0.025, 0.04);
      put(box, p.silver, -3.81, 1.64, 0.11, 0.025, 1.78, 0.04);
      for (let i = 0; i <= 48 * open; i++) {
        const input = i / 8 - 3;
        put(box, p.mint, -3.81 + input * 0.26, 1.32 + 0.41 * silu(input), 0.16, 0.044, 0.075, 0.04);
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = (-1.7 + (i - 3.5) * 0.07) * (1 - split) + (-0.72 + i * 0.63) * split;
      const value = 0.77 + 0.46 * Math.cos(i * 1.8),
        g = [1.3, 0.2, 0.85, 1.1, 0.08, 0.64, 0.18, 1.4][i];
      const valve = silu(g);
      const join = clamp(3 * ease(39.44, 43.12) - (2 * i) / 7, 0, 1);
      const h = value * (1 - join + join * valve);
      const width = 0.06 + 0.26 * split;
      bar(
        join === 1 ? (valve > 0.3 ? p.emerald : p.idle) : p.pearl,
        x,
        0.64,
        -(0.05 + 1.2 * split) * (1 - join),
        width,
        h,
      );
      bar(
        p.jadeGlass,
        x,
        0.64,
        0.05 + 1.2 * split,
        width,
        (g * (1 - open) + valve * open) * (1 - 0.9 * join),
      );
      if (split === 1) {
        put(
          ring,
          p.brass,
          x,
          0.86 + valve * open * (1 - join),
          1.25,
          0.27,
          0.27,
          0.45,
          Math.PI / 2,
        );
        put(ring, p.brass, x, 0.56, 0, 0.275, 0.275, 0.55, Math.PI / 2);
        put(box, p.silver, x, 0.48, 0, 0.09, 0.04, 1.46);
        if (join === 1 && valve > 0.3) put(box, p.mint, x, 0.66 + h, 0, 0.32, 0.05, 0.32);
      }
    }
  }

  function residual() {
    const rise = ease(50.8, 53.12),
      travel = ease(53.2, 58.88);
    legend(
      t < 49.12
        ? 'Overwrite every step'
        : t < 50.8
          ? 'Earlier clues erased'
          : t < 60.12
            ? 'An unbroken express lane'
            : t < 61.52
              ? 'Residual connection'
              : 'Residual stream',
      t < 50.8
        ? 'Each new value replaces the last'
        : t < 53.84
          ? 'Keep the original token'
          : 'x + update',
      t >= 53.84,
    );
    deck(0, 0, 9.24, 3.4);
    if (!rise) {
      for (let i = 0; i < 4; i++) {
        const x = -3 + i * 2,
          loss = clamp(4 * ease(46.96, 50.72) - i, 0, 1);
        put(shell, p.terracotta, x, 0.65, 0, 1.75, 0.38, 2.28);
        for (let j = 0; j < 7; j++) {
          const h = 0.17 + (3 - Math.abs(j - 3)) * 0.36;
          bar(
            loss === 1 ? p.redGlass : p.pearl,
            x + (j - 3) * 0.19,
            0.84,
            0,
            0.15,
            h * (1 - loss) + (0.4 + 0.3 * Math.sin(j * 14 + i)) * loss,
          );
        }
      }
      return;
    }
    const y = 1.57 + 0.45 * rise;
    put(shell, p.steel, 0, y, -0.66, 8.92, 0.3, 0.92);
    put(box, p.gold, 0, y + 0.175, -0.66, 8.85, 0.05, 0.41);
    put(box, p.warm, 0, y, -0.19, 8.76, 0.06, 0.04);
    if (t >= 57.28) {
      label('Layer 1', -3.78, 1.49, 1.5, 0.23, 1.6, true, true);
      label('Top', 3.78, 1.49, 1.5, 0.23, 1.3);
    }
    const tx = -4 + 8 * travel;
    put(shell, p.pearl, tx, y + 0.51, -0.66, 0.7, 0.61, 0.7);
    for (let i = 0; i < 4; i++) {
      const x = -3 + i * 2,
        delta = clamp((tx - x + 0.93) / 0.93, 0, 1);
      put(shell, p.aluminum, x - 0.73, (y + 0.31) / 2, -0.66, 0.18, y - 0.61, 0.53);
      put(shell, p.ceramic, x, 0.75, 0.64, 1.72, 0.58, 1.38);
      for (let j = 0; j < 3; j++)
        put(shell, j === 1 ? p.brass : p.steel, x + (j - 1) * 0.5, 1.13, 0.64, 0.39, 0.22, 1.18);
      put(box, p.emerald, x, y / 2 + 0.37, -0.1, 0.14, y - 1.34, 0.13);
      put(ring, p.brass, x, y, -0.1, 0.27, 0.27, 0.38);
      for (const angle of [0, Math.PI / 2])
        put(box, p.warm, x, y, -0.04, 0.34, 0.07, 0.07, 0, 0, angle);
      if (delta < 1)
        put(shell, p.mint, x, 1.32 + delta * (y - 1.32), 0.6 - 0.39 * delta, 0.4, 0.13, 0.23);
      else put(box, p.mint, tx, y + 0.23 + i * 0.12, -0.29, 0.54, 0.08, 0.06);
    }
  }

  function fusion() {
    const fuse = ease(73.32, 75.68),
      local = ease(74.32, 76.32);
    legend(
      t < 73.32 ? 'Separate steps' : 'Fused on chip',
      t < 65.56
        ? 'Between blocks'
        : t < 66.64
          ? 'Residual add'
          : t < 69.08
            ? 'Residual add   +   RMSNorm'
            : t < 73.32
              ? 'Two stream round trips'
              : t < 76.56
                ? 'Residual add   +   RMSNorm'
                : t < 77.84
                  ? 'Zero extra HBM trips'
                  : 'Same result, less HBM traffic',
    );
    deck(3.15, -1.2, 2.84, 2.24);
    for (let i = 0; i < 6; i++) {
      put(shell, p.steel, 3.15, 0.55 + i * 0.35, -1.2, 2.63, 0.14, 2);
      put(shell, p.glass, 3.15, 0.725 + i * 0.35, -1.2, 2.48, 0.2, 1.84);
      for (let j = 0; j < 6; j++)
        put(box, p.silver, 2.2 + j * 0.38, 0.725 + i * 0.35, -0.24, 0.15, 0.18, 0.06);
    }
    label(t < 72.16 ? 'Main memory' : 'Main memory · HBM', 3.12, 1.83, 0.04, 0.28, 3.28);
    deck(-2.54, 1, 4.3, 2.68);
    for (let i = 0; i < 2; i++) {
      const x = -3.5 + i * 1.92;
      put(shell, p.aluminum, x, 0.69, 1, 1.69, 0.46, 2.17);
      put(shell, p.brass, x, 0.96, 1, 1.54, 0.13, 1.97);
      const power = i ? ease(66.64, 67.76) : ease(65.56, 65.92);
      for (let j = 0; j < 6; j++)
        bar(
          power ? p.emerald : p.idle,
          x - 0.6 + j * 0.24,
          1.04,
          1,
          0.17,
          0.12 + power * (0.22 + 0.12 * j) * (i ? 0.76 : 1),
        );
    }
    label(
      fuse === 1 ? 'On-chip workspace · SRAM' : 'Add            RMSNorm',
      -2.54,
      1.03,
      2.29,
      0.26,
      4,
      true,
      true,
    );
    const hauling = t >= 69.08 && t < 73.32;
    const trip = ease(69.08, 69.84) - ease(69.84, 70.56) + ease(70.64, 71.44) - ease(71.44, 72.08);
    const angle = Math.atan2(1.42, 2.28);
    put(box, p.steel, 0.68, 0.67, 0.29, 1.94, 0.29, 0.81, 0, angle);
    for (let j = 0; j < 12; j++) {
      const u = 0.16 + (0.68 * j) / 11;
      put(
        box,
        hauling && Math.abs(trip - u) < 0.24 ? p.laser : p.idle,
        -0.46 + 2.28 * u,
        0.84,
        1 - 1.42 * u,
        0.1,
        0.05,
        0.66,
        0,
        angle,
      );
    }
    if (hauling) {
      const x = 0.03 + 1.25 * trip,
        z = 0.69 - 0.78 * trip;
      put(shell, p.terracotta, x, 1.22, z, 0.74, 0.53, 0.63, 0, angle);
      put(shell, p.redGlass, x, 1.22, z, 0.83, 0.66, 0.73, 0, angle);
      label(
        t < 69.84 ? 'Write 1' : t < 70.64 ? 'Read 1' : t < 71.44 ? 'Write 2' : 'Read 2',
        0.36,
        2.18,
        0.4,
        0.23,
        1.8,
        true,
        true,
      );
    }
    if (fuse) {
      put(shell, p.jadeGlass, -2.54, 2.8 - 0.99 * fuse, 1, 3.88, 1.54, 2.27);
      put(shell, p.brass, -2.54, 3.62 - 0.99 * fuse, 1, 3.93, 0.09, 2.31);
      for (const sign of [-1, 1])
        bar(sign < 0 ? p.gold : p.mint, -3.68 + 2.14 * local + sign * 0.18, 1.12, 1.67, 0.24, 0.67);
      put(shell, p.steel, 2.91, 0.34, 1.58, 3.08, 0.68, 0.88);
      for (let j = 0; j < 10; j++)
        put(
          shell,
          ease(76.56, 78.8) > j / 10 ? p.mint : p.idle,
          1.69 + 0.27 * j,
          0.71,
          1.58,
          0.19,
          0.08,
          0.62,
        );
    }
  }
  const stations = [normalize, gate, residual, fusion];
  return {
    draw(time) {
      t = time;
      labels.forEach((m) => (m.visible = false));
      const focus = rail.lookAt(t).x;
      stages.forEach((stage, i) => {
        stage.begin();
        const distance = Math.abs(focus - stage.root.position.x);
        if (distance < 13.5) {
          ({ root, put } = stage);
          alpha = 1 - clamp((distance - 0.2) / 0.54, 0, 1);
          stations[i]();
        }
        stage.end();
      });
    },
    dispose() {
      stages.forEach((stage) => stage.dispose());
      for (const geometry of [box, shell, drum, ring, plane]) geometry.dispose();
      labels.forEach(({ material }) => {
        material.map!.dispose();
        material.dispose();
      });
      labels.clear();
      scene.background = old;
    },
  };
};
export const foundation11Cinema: CinemaTourSpec = {
  id: 'foundations-f11',
  track: 21,
  title: 'Inside a Transformer Block: RMSNorm, SwiGLU & Residual Streams',
  duration: 81.28,
  audio: { voiceover: '/audio/f11-vo.mp3', music: '/audio/f11-score.mp3', musicVolume: 0.16 },
  beats,
  rail,
  mount,
  glossary,
};
