import {
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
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
    captions: lines.map(([time, line]) => [time - start, line]),
  };
}
const beats = [
  chapter(
    'Tokens & BPE',
    'Chips calculate with numbers, not raw letters. A merge rulebook called [BPE] turns common word pieces into fixed ID numbers called [tokens].',
    [
      [0.0, 'You read words on a screen,'],
      [1.96, 'yet computer chips only calculate with numbers.'],
      [5.12, 'Numbering single letters loses meaning,'],
      [7.72, 'while numbering every word'],
      [9.24, 'explodes the dictionary.'],
      [11.16, 'Instead, a rulebook merges'],
      [12.88, 'frequent letter pairs into word pieces,'],
      [15.4, 'a method called'],
      [16.24, 'Byte Pair Encoding, or BPE.'],
      [19.36, 'Each piece gets an ID number,'],
      [21.36, 'turning your text into tokens.'],
    ],
  ),
  chapter(
    'Vectors & Embeddings',
    'Because token IDs are arbitrary labels, the chip swaps each ID for a coordinate list called a [vector]. Related words cluster nearby across thousands of directions in [embeddings].',
    [
      [24.48, 'Yet those IDs are arbitrary labels,'],
      [27.12, 'so adding two together means nothing.'],
      [29.52, 'To capture meaning,'],
      [30.64, 'the chip trades each ID'],
      [32.28, 'for a list of coordinates,'],
      [33.8, 'called a vector.'],
      [35.04, 'Three coordinates place a point in a room,'],
      [37.36, 'though real models use thousands of directions.'],
      [40.48, 'Related ideas cluster nearby in that space,'],
      [43.32, 'turning those coordinates into embeddings.'],
    ],
  ),
  chapter(
    'Layers of Weights',
    'Isolated coordinates cannot read context alone. Stacked layers of tunable multiplier knobs, called [weights], blend signals across tokens.',
    [
      [46.96, 'Still, isolated word vectors'],
      [48.88, 'cannot answer a question alone.'],
      [50.96, 'To blend context across words,'],
      [53.12, 'those vectors pass through'],
      [54.48, 'layers of adjustable multiplier knobs.'],
      [56.96, 'Each knob scales how strongly'],
      [58.88, 'one signal shapes the next,'],
      [60.72, 'and those tunable multipliers are weights.'],
    ],
  ),
  chapter(
    'Prediction & Chip Speed',
    'Training tunes the [weights] until vectors point to the next token. Locked in place, every reply repeats these three stages billions of times per second.',
    [
      [64.48, 'Layer after layer, those weights'],
      [66.48, 'reshape the vectors until they'],
      [68.2, 'point toward the likeliest next token.'],
      [70.64, 'Training slowly adjusts those knobs'],
      [72.72, 'until predictions match real text.'],
      [75.12, 'Once locked, every reply'],
      [76.96, 'splits text into tokens,'],
      [78.72, 'fetches embeddings,'],
      [79.8, 'and multiplies through weights,'],
      [81.68, 'billions of times a second.'],
    ],
  ),
];
const glossary = {
  BPE: 'Byte Pair Encoding. A rulebook that repeatedly merges frequent letter pairs into reusable word pieces before numbering them.',
  tokens: 'Common word pieces paired with fixed integer IDs so text can enter a model.',
  vector: 'An ordered list of numbers, such as coordinates locating a point in space.',
  embeddings: 'Learned coordinate vectors that place tokens with related meanings near each other.',
  weights: 'Tunable multiplier values inside model layers that scale how strongly signals combine.',
};

const duration = 84.48;
function key(t: number, x: number, offset: number, z: number): CameraKey {
  return { t, position: [x + offset, 4.15, z], lookAt: [x, 2.24, 0], fov: 26 };
}
// Hold the viewing angle through each fast traverse. Paired keys flatten the tangents.
const rail = new CameraRail([
  key(0, -0.4, -3.1, 14.8),
  key(23.067, 0, -1.3, 15.2),
  key(23.093, 0, -1.3, 15.2),
  key(24.4, 13, -1.3, 15.2),
  key(24.48, 13, -1.3, 15.2),
  key(45.413, 13, 0.2, 15.4),
  key(45.467, 13, 0.2, 15.4),
  key(46.8, 26, 0.2, 15.4),
  key(46.96, 26, 0.2, 15.4),
  key(63.12, 26, 1.1, 15.5),
  key(63.16, 26, 1.1, 15.5),
  key(64.4, 39, 1.1, 15.5),
  key(64.48, 39, 1.1, 15.5),
  key(76.1, 39, 1.6, 15.57),
  key(76.16, 39, 1.6, 15.57),
  key(76.96, 52, 1.6, 15.57),
  key(77, 52, 1.6, 15.57),
  key(duration, 52, 2, 15.6),
]);

const pi = Math.PI;
const mount: CinemaTourSpec['mount'] = (scene, p) => {
  const old = scene.background;
  scene.background = new Color('#f5f4f0');
  const box = new RoundedBoxGeometry(1, 1, 1, 2, 0.055),
    disk = new CylinderGeometry(1, 1, 1, 40),
    rod = new CylinderGeometry(1, 1, 1, 12),
    tip = new ConeGeometry(1, 1, 20),
    sphere = new SphereGeometry(1, 24, 16),
    arc = new TorusGeometry(1, 0.04, 8, 48, pi),
    plane = new PlaneGeometry();
  const cobalt = new MeshPhysicalMaterial({
    color: '#2558a8',
    transparent: true,
    opacity: 0.34,
    roughness: 0.22,
    ior: 1.48,
    clearcoat: 0.5,
    depthWrite: false,
  });
  function emitter(color: string) {
    const m = new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 3 });
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a = 0.0;',
      );
    };
    return m;
  }
  const jade = emitter('#19de98'),
    amber = emitter('#ffa62b');
  // Only adjacent bays share the frame; alternate the two instance buffers.
  const stages = [batches(), batches()];
  const lights = stages.map(() => new PointLight(0x5affcd, 0, 3));
  scene.add(...stages.map((s) => s.root), ...lights);
  const labels = new Map<string, Mesh<typeof plane, MeshBasicMaterial>>();
  let stage = stages[0],
    lamp = lights[0],
    t = 0;
  function ease(a: number, b: number) {
    const u = clamp((t - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  }
  function glow(x: number, y: number, z: number, m = jade) {
    lamp.color.copy(m.emissive);
    lamp.position.set(x, y, z).add(stage.root.position);
    lamp.intensity = 1.8;
  }
  function label(
    line: string,
    x: number,
    y: number,
    z: number,
    h: number,
    max: number,
    ink = false,
    mono = /\d/.test(line),
  ) {
    let id = line + ink + mono;
    while (labels.get(id)?.visible) id += '+';
    let mesh = labels.get(id);
    if (!mesh) {
      const canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d')!;
      const font = mono
        ? "500 72px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "600 72px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      ctx.font = font;
      const w = Math.ceil(ctx.measureText(line).width + line.length * 2 + 64);
      canvas.width = 2 * w;
      canvas.height = 208;
      ctx.scale?.(2, 2);
      ctx.font = font;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0.025em';
      if (!ink && 'roundRect' in ctx) {
        ctx.fillStyle = '#171c22';
        ctx.beginPath();
        ctx.roundRect(2, 2, w - 4, 100, 38);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = ink ? 'rgba(248, 246, 240, 0.75)' : 'rgba(8,10,16,0.75)';
      ctx.shadowBlur = ink ? 8 : 12;
      ctx.fillStyle = ink ? '#141619' : '#f7f8fa';
      ctx.fillText(line, w / 2, 54);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      map.generateMipmaps = true;
      map.minFilter = LinearMipmapLinearFilter;
      mesh = new Mesh(
        plane,
        new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
      );
      mesh.renderOrder = 6;
      mesh.name = line;
      labels.set(id, mesh);
    }
    if (mesh.parent !== stage.root) stage.root.add(mesh);
    mesh.material.opacity = opacity;
    mesh.visible = opacity > 0;
    mesh.position.set(x, y, z);
    const ratio = mesh.material.map!.image.width / 208;
    mesh.scale.set(Math.min(max, h * ratio), Math.min(h, max / ratio), 1);
  }
  function block(m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    stage.put(box, m, x, y, z, w, h, d);
  }
  function ball(m: Material, x: number, y: number, z: number, r: number) {
    stage.put(sphere, m, x, y, z, r, r, r);
  }
  function heading(line: string) {
    label(line, 0, 4.38, 0, 0.48, 8.4);
  }
  function dial(x: number, y: number, r: number, angle: number) {
    stage.put(disk, p.obsidian, x, y, 0.31, r * 1.16, 0.1, r * 1.16, pi / 2);
    stage.put(disk, p.brass, x, y, 0.44, r, 0.16, r, pi / 2);
    stage.put(arc, p.silver, x, y, 0.36, r * 1.24, r * 1.24, r);
    stage.put(
      box,
      p.obsidian,
      x - Math.sin(angle) * r * 0.57,
      y + Math.cos(angle) * r * 0.57,
      0.53,
      r * 0.16,
      r * 0.74,
      0.025,
      0,
      0,
      angle,
    );
  }
  function tokens() {
    const merge = ease(11.16, 12.4),
      travel = ease(12.4, 18.72),
      stamp = ease(19.92, 20.32) - ease(20.72, 21.28);
    heading(
      t < 5.12
        ? 'unthinkable'
        : t < 11.16
          ? 'Letters or whole words?'
          : t < 16.24
            ? 'Merge frequent pairs'
            : t < 22.48
              ? 'BYTE PAIR ENCODING (BPE)'
              : 'TOKENS: [348, 1842, 690]',
    );
    for (const z of [-0.58, 0.58]) block(p.silver, 0, 0.45, z, 8.4, 0.12, 0.12);
    const stack = (0.14 + 0.86 * ease(7.72, 10.88)) * (1 - merge);
    if (stack > 0) {
      for (let i = 0; i < 14; i++)
        block(
          i === 13 ? p.terracotta : p.ceramic,
          -3.18,
          0.36 + (0.5 + i) * 0.225 * stack,
          -0.85,
          1.77,
          0.196 * stack,
          1.05,
        );
      block(p.laser, -3.18, 0.39 + 3.15 * stack, -0.84, 1.55 + 0.14 * Math.sin(t * 7), 0.04, 0.78);
      if (t >= 8.4 && t < 11.16) label('EVERY FULL WORD: 170,000+', -2.9, 3.8, 0, 0.31, 3.8);
    }
    if (t < 11.16) {
      block(p.redGlass, 0.55, 0.92, 0.98, 3.1, 0.51, 0.18);
      label('11 RAW LETTERS', 0.55, 0.93, 1.09, 0.35, 2.9);
      if (t >= 4) label('11 IDs', 0.55, 2.85, 0, 0.4, 2, true);
    }
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 1.75;
      if (merge > 0) {
        const y = 0.4 + 2.36 * merge;
        for (const side of [-1, 1])
          block(p.brass, x + side * 0.79, (y + 0.4) / 2, -0.17, 0.12, y - 0.4, 0.32);
        stage.put(arc, p.brass, x, y, -0.17, 0.8, 0.8 * merge, 2.8);
        if (t >= 12.4) label('MERGE 0' + (i + 1), x, 3.37, 0.1, 0.27, 1.5);
      }
      if (t >= 19.36) {
        const y = 2.59 - 0.35 * stamp;
        stage.put(disk, p.steel, x, y + 0.26, 0.38, 0.12, 0.65, 0.12);
        block(p.brass, x, y, 0.38, 1.18, 0.21, 0.78);
      }
    }
    const groups =
      t < 13.6
        ? [...'unthinkable']
        : t < 14.56
          ? ['un', 'th', 'ink', 'ab', 'le']
          : ['un', 'think', 'able'];
    // Each merged block inherits the span of its source letters before settling into its gate.
    const center = 0.55 - 1.74 * merge + 1.19 * travel;
    const compress = ease(12.4, 13.6),
      settle = ease(14.56, 18.72);
    let first = 0;
    groups.forEach((word, i) => {
      const letters = word.length;
      const pitch = 0.59 - 0.16 * compress;
      const x =
        center + (first + letters / 2 - 5.5) * pitch * (1 - settle) + (i - 1) * 1.75 * settle;
      const w = (pitch * letters - 0.045) * (1 - settle) + 1.705 * settle;
      first += letters;
      block(p.silver, x, 1.32, 0.3, w, 1.58, 0.88);
      block(groups.length === 3 ? p.jadeGlass : p.glass, x, 1.33, 0.8, w * 0.94, 1.43, 0.1);
      label(word, x, 1.56, 0.88, 0.46, w * 0.96);
      if (t >= 20.32) {
        block(jade, x, 0.72, 0.88, w * 0.82, 0.045, 0.04);
        label(['348', '1842', '690'][i], x, 1.02, 0.91, 0.36, 1.22);
      }
    });
    glow(center, 1.7, 1.2, t >= 20.32 ? jade : amber);
  }
  function embeddings() {
    const dock = ease(29.52, 31.76),
      open = ease(31.76, 33.68);
    heading(
      t < 28.36
        ? 'Token IDs'
        : t < 29.52
          ? 'NO MEANING IN RAW IDS'
          : t < 34.08
            ? 'LOOKUP TABLE'
            : t < 35.04
              ? 'VECTOR [0.72, -0.31, 0.84, ...]'
              : t < 44.84
                ? 'Coordinates in space'
                : 'MEANING SPACE: EMBEDDINGS',
    );
    if (t < 31.76) {
      const slide = ease(24.96, 27.84);
      block(p.steel, 0, 0.67, 0, 7.6, 0.55, 1.25);
      for (let i = 0; i < 2; i++) {
        const x = i ? 0.35 + 1.8 * (1 - slide) + 2.28 * dock : -3.2 + 1.25 * slide - 0.94 * dock;
        const y = 1.87;
        block(p.ceramic, x, y, 0, 1.83, 1.82, 1);
        label(i ? 'dog' : 'cat', x, y + 0.28, 0.52, 0.55, 1.48, true);
        label(i ? '5109' : '2841', x, y - 0.33, 0.52, 0.41, 1.4);
      }
      if (t >= 27.44 && t < 29.52) label('+', -0.8, 1.86, 0, 0.54, 0.42, true);
      if (t >= 28.36 && t < 29.52) {
        block(p.terracotta, 2.77, 1.85, 0, 2.07, 1.8, 0.8);
        block(p.redGlass, 2.77, 1.85, 0.48, 1.94, 1.64, 0.13);
        label('7950 = ?', 2.77, 1.86, 0.57, 0.42, 1.89);
      }
    }
    if (t < 31.76) return;
    block(p.steel, -2.9, 2, 0, 2.39, 3.32, 1.28);
    for (const side of [-1, 1]) block(p.brass, -2.9 + side * 1.12, 2, 0.66, 0.06, 3.18, 0.1);
    label('cat   2841', -2.9, 3.29, 0.72, 0.37, 1.94);
    const z = 1.02 + open * 0.23;
    block(cobalt, -2.9, 1.85, z - 0.15, 2, 2.35, 0.32);
    ['+0.72', '-0.31', '+0.84', '+0.19', '-0.55', '...'].forEach((v, i) => {
      const y = 2.75 - i * 0.36;
      block(p.aluminum, -2.9, y, z + 0.1, 1.92, 0.34, 0.16);
      if (t >= 32.28) {
        const w = [0.76, 0.33, 0.89, 0.21, 0.58, 0.12][i] * open;
        block(v.startsWith('-') ? amber : jade, -1.97 - w / 2, y, z + 0.22, w, 0.083, 0.06);
        label(v, -3.39, y, z + 0.21, 0.252, 0.85);
      }
    });
    glow(-2.7, 2, 1.7);
    if (t < 35.04) return;
    const cx = 1.13,
      cy = 2.13;
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        block(p.aluminum, cx + i * 2.2, cy, j * 2.2, 0.065, 3.58, 0.065);
        block(p.silver, cx, cy + i * 1.78, j * 2.2, 4.45, 0.065, 0.065);
        block(p.silver, cx + i * 2.2, cy + j * 1.78, 0, 0.065, 0.065, 4.41);
        block(cobalt, cx + i * 2.1, cy, j * 2.1, 0.18, 3.48, 0.18);
      }
    block(p.brass, cx, cy, 0, 4.22, 0.033, 0.033);
    block(p.brass, cx, cy, 0, 0.033, 3.36, 0.033);
    block(p.brass, cx, cy, 0, 0.033, 0.033, 4.11);
    label('X', cx + 1.82, cy - 0.18, 0, 0.27, 0.31);
    label('Y', cx - 0.2, cy + 1.56, 0, 0.27, 0.31);
    label('Z', cx + 0.19, cy, 2, 0.27, 0.31);
    const nodes = ['cat', 'kitten', 'dog', 'run', 'sprint', 'walk'];
    nodes.forEach((name, i) => {
      const u = i === 0 ? ease(35.92, 36.48) : ease(40.48, 42.16);
      if (!u) return;
      const side = i < 3 ? 1 : -1,
        m = i < 3 ? jade : amber;
      const v = new Vector3(
        side * (0.89 + 0.58 * (i % 3)),
        side * (1.29 - 0.41 * (i % 3)),
        [0.55, -0.38, 0.82, -0.65, 0.34, -0.22][i],
      ).multiplyScalar(u);
      const length = v.length(),
        yaw = Math.atan2(v.x, v.z),
        pitch = Math.acos(v.y / length);
      const x = cx + v.x,
        y = cy + v.y;
      stage.put(rod, m, cx + v.x / 2, cy + v.y / 2, v.z / 2, 0.021, length, 0.021, pitch, yaw);
      stage.put(
        tip,
        m,
        x - v.x * 0.13,
        y - v.y * 0.13,
        v.z * 0.87,
        0.08 * u,
        0.24 * u,
        0.08 * u,
        pitch,
        yaw,
      );
      ball(m, x, y, v.z, 0.105 * u);
      if (u > 0.93) {
        const dx = i === 5 ? 0.44 : -side * 0.1;
        label(name, x + dx, y + (i === 3 ? -0.26 : 0.28), v.z + 0.15, 0.26, 0.95);
      }
    });
    if (t >= 42.16)
      stage.put(arc, p.brass, cx + 1.18, cy + 1.085, 0.085, 0.586, 0.19, 0.48, 0, 1.013, -0.358);
    glow(cx + 1.28, cy + 0.89, 1);
    if (t >= 38.56)
      label('3 AXES SHOWN · 4,096+ DIRECTIONS', cx, 0.8, 2.32, 0.24, 3.34);
  }
  function weights() {
    const blend = ease(51.2, 53.04),
      turn = ease(57.6, 60.64);
    heading(
      t < 51.2
        ? 'ISOLATED VECTORS'
        : t < 55
          ? 'CONTEXT BLENDING'
          : t < 62.56
            ? 'TUNABLE MULTIPLIER KNOBS'
            : 'TUNABLE MULTIPLIER KNOBS → WEIGHTS',
    );
    for (let i = 0; i < 3; i++) {
      const x = -4 + i * 0.67 + 0.15 * ease(47.52, 48.72);
      block(p.silver, x, 0.52, 0, 0.59, 0.34, 1.52);
      block(p.glass, x, 1.99, 0, 0.56, 2.61, 0.48);
      for (let j = 0; j < 8; j++)
        block(
          (j + i) % 3 ? jade : amber,
          x,
          0.94 + j * 0.3,
          0.3,
          0.21 + 0.18 * Math.sin(i + j) ** 2,
          0.12,
          0.1,
        );
      label(['river', 'bank', 'flow'][i], x, 3.55, 0.26, 0.26, 0.65);
    }
    for (let i = 0; i < 3; i++) {
      const x = -1.24 + i * 2.27;
      block(p.steel, x, 2, 0, 2.06, 3.28, 0.4);
      block(cobalt, x, 2, 0.23, 1.96, 3.15, 0.05);
      label('LAYER 0' + (i + 1), x, 3.31, 0.38, 0.31, 1.83);
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 4; col++) {
          const hero = i === 1 && col === 3 && row < 3;
          const angle = hero ? [1.38, 0.2, -1.17][row] * turn : Math.sin(i + row * 2 + col) * 1.24;
          dial(x + (col - 1.5) * 0.485, 2.74 - row * 0.59, 0.178, angle);
        }
    }
    for (let i = 0; i < 3; i++) {
      const y = 2.74 - i * 0.59;
      if (t >= 57.6) label(['+1.42', '+0.15', '-0.88'][i], 1.05, y, 0.69, 0.325, 1.08);
      if (!blend) continue;
      const m = i === 1 && turn > 0.55 ? p.silver : i === 2 ? amber : jade;
      const thick = 0.033 * (1 + turn * ([1.42, 0.15, 0.88][i] - 1));
      for (let j = 0; j < 3; j++) {
        const x = -2.34 + j * 2.27,
          dy = (i - 1) * 1.18 * (j % 2 ? 1 : -1);
        const h = j === 2 ? thick : 0.027;
        stage.put(
          box,
          j === 2 ? m : p.strip,
          x,
          2.15,
          0.59,
          Math.hypot(2.27, dy) * blend,
          h,
          h,
          0,
          0,
          Math.atan2(dy, 2.27),
        );
        const u = 0.5 + blend * ((((t - 51.2) * 0.72 + i / 3) % 1) - 0.5);
        ball(j === 2 ? m : jade, x + (u - 0.5) * 2.27, 2.15 + (u - 0.5) * dy, 0.6, h * 2);
      }
    }
    glow(1.87, 2.64, 0.95);
  }
  function predict() {
    const aim = ease(66.48, 69.44),
      tune = ease(71.68, 73.84),
      lock = ease(75.12, 75.44);
    heading(
      t < 68.88
        ? 'Predicting the next token'
        : t < 70.64
          ? 'LIKELIEST NEXT TOKEN'
          : t < 73.6
            ? 'TRAINING: TUNING KNOBS'
            : t < 75.44
              ? 'MATCH'
              : 'WEIGHTS LOCKED',
    );
    const x = -3.03,
      y = 2.12;
    stage.put(disk, p.steel, x, y, 0, 1.36, 0.32, 1.36, pi / 2);
    stage.put(disk, p.glass, x, y, 0.23, 1.26, 0.15, 1.26, pi / 2);
    block(p.aluminum, x, 0.66, 0, 1, 0.64, 0.8);
    for (let i = 0; i < 25; i++) {
      const a = ((i - 12) * pi) / 16;
      stage.put(
        box,
        i % 4 ? p.silver : p.brass,
        x + 1.13 * Math.cos(a),
        y + 1.13 * Math.sin(a),
        0.33,
        0.14,
        0.031,
        0.04,
        0,
        0,
        a,
      );
    }
    const a = -0.72 + 1.18 * aim + (Math.atan2(1.11, 1.86) - 0.46) * tune;
    stage.put(
      box,
      jade,
      x + 0.51 * Math.cos(a),
      y + 0.51 * Math.sin(a),
      0.39,
      1.13,
      0.075,
      0.07,
      0,
      0,
      a,
    );
    stage.put(
      tip,
      jade,
      x + 1.08 * Math.cos(a),
      y + 1.08 * Math.sin(a),
      0.46,
      0.14,
      0.29,
      0.14,
      0,
      0,
      a - pi / 2,
    );
    ball(p.brass, x, y, 0.49, 0.17);
    block(cobalt, 0.08, 2, -0.44, 3.62, 3.29, 0.2);
    ['idea', 'word', 'next', 'step'].forEach((word, i) => {
      const yy = 3.23 - i * 0.74,
        xx = -1.17 + (i === 1 || i === 2 ? 0.2 : 0);
      block(p.ceramic, xx, yy, 0, 1.05, 0.62, 0.64);
      label(word, xx, yy, 0.34, 0.36, 0.96, true);
      const prob = [84, 9, 5, 2][i],
        w = 1.64 * (0.25 + aim * (prob / 100 - 0.25));
      block(i ? p.silver : p.emerald, -0.35 + w / 2, yy, 0, w, 0.24, 0.34);
      if (!i) block(jade, -0.35 + w / 2, yy, 0.19, w, 0.055, 0.04);
      if (aim === 1) label(prob + '%', 1.47, yy, 0.24, 0.31, 0.68);
    });
    block(p.steel, 3.14, 1.87, 0, 2.31, 3.04, 0.44);
    for (let i = 0; i < 9; i++) {
      const col = i % 3;
      dial(
        2.44 + col * 0.69,
        2.62 - Math.floor(i / 3) * 0.77,
        0.253,
        Math.sin(i * 2) + (0.5 - col * 0.5) * tune + 0.68 * ease(71.68, 72.64),
      );
    }
    if (t >= 71.68 && t < 73.84) {
      const sweep = 4.16 - tune * 2.04;
      block(amber, sweep, 1.84, 0.61, 0.05, 2.39, 0.1);
      glow(sweep, 1.84, 0.91, amber);
    } else glow(-2.11, 2.64, 0.8);
    block(p.steel, 3.13, 3.24 - lock * 1.39, 0.68, 2.29, 0.28, 0.18);
    block(lock === 1 ? p.mint : p.gold, 3.13, 3.24 - lock * 1.39, 0.78, 1.97, 0.04, 0.02);
  }
  function loop() {
    heading(t < 81.68 ? 'From text to prediction' : 'BILLIONS OF MULTIPLIES / SEC');
    const phase =
      t < 81.68
        ? ease(76.96, 78.64) + ease(78.72, 79.76) + ease(79.92, 81.52)
        : 3 + (t - 81.68) * 2;
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 2.88;
      block(p.steel, x, 2.01, -0.18, 2.74, 3.32, 0.69);
      block(phase > i ? p.jadeGlass : cobalt, x, 2, 0.21, 2.57, 3.11, 0.08);
      label(['01 TOKENS', '02 EMBEDDINGS', '03 WEIGHTS'][i], x, 3.27, 0.52, 0.341, 2.43);
      label(
        ['Word pieces → IDs', 'IDs → Coordinates', 'Multiplies → Next token'][i],
        x,
        0.93,
        0.52,
        0.284,
        2.48,
      );
      for (let j = 0; j < 3; j++) {
        const y = 2.68 - j * 0.55;
        if (!i)
          label(['un    348', 'think 1842', 'able   690'][j], x, y, 0.55, 0.39, 2.12, false, true);
        else if (i === 1) {
          for (let k = 0; k < 7; k++)
            block(
              (j + k) % 3 ? jade : amber,
              x + (k - 3) * 0.29,
              y,
              0.56,
              0.16,
              0.16 + 0.28 * Math.sin(j * 3 + k) ** 2,
              0.2,
            );
        } else for (let k = 0; k < 3; k++) dial(x + (k - 1) * 0.63, y, 0.209, Math.sin(k + 3 * j));
      }
    }
    block(p.silver, 0, 0.57, 0.57, 8.45, 0.056, 0.07);
    const x = -4.02 + 2.68 * (phase % 3);
    block(jade, x, 0.57, 0.64, 0.64, 0.095, 0.12);
    glow(x, 0.72, 0.88);
  }
  const shots = [tokens, embeddings, weights, predict, loop];
  let opacity = 1;
  return {
    draw(time) {
      t = time;
      labels.forEach((mesh) => (mesh.visible = false));
      lights.forEach((light) => (light.intensity = 0));
      stages.forEach((s) => s.begin());
      const focus = rail.lookAt(t).x;
      shots.forEach((shot, i) => {
        const distance = Math.abs(13 * i - focus);
        if (distance >= 13) return;
        stage = stages[i % 2];
        lamp = lights[i % 2];
        stage.root.position.x = 13 * i;
        opacity = clamp((0.8 - distance) / 0.4, 0, 1);
        block(p.aluminum, 0, 0.15, 0, 8.89, 0.3, 2.16);
        block(p.steel, 0, 0.32, 0, 8.63, 0.06, 1.97);
        block(p.brass, 0, 0.22, 1.08, 8.48, 0.022, 0.018);
        shot();
      });
      stages.forEach((s) => s.end());
    },
    dispose() {
      scene.background = old;
      scene.remove(...lights);
      stages.forEach((s) => s.dispose());
      labels.forEach(({ material }) => {
        material.map!.dispose();
        material.dispose();
      });
      for (const resource of [
        box,
        disk,
        rod,
        tip,
        sphere,
        arc,
        plane,
        cobalt,
        jade,
        amber,
        ...lights,
      ])
        resource.dispose();
    },
  };
};

export const foundation01Cinema: CinemaTourSpec = {
  id: 'foundations-f01',
  track: 11,
  title: 'Tokens, Embeddings & Weights',
  duration,
  audio: { voiceover: '/audio/f01-vo.mp3', music: '/audio/f01-score.mp3', musicVolume: 0.16 },
  beats,
  rail,
  mount,
  glossary,
};
