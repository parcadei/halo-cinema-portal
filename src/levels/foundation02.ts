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

function chapter(title: string, paragraph: string, cues: CinemaBeat['captions']): CinemaBeat {
  const start = cues[0][0];
  return { start, title, paragraph, captions: cues.map(([time, text]) => [time - start, text]) };
}

const beats = [
  chapter(
    'How context changes meaning',
    'Each [token] uses a [Query] to match a [Key]. The strength of each match determines how much of its [Value] goes into the [attention] mix.',
    [
      [0, 'A word like bank means a river bank'],
      [2.56, 'or a money bank, depending on its neighbors.'],
      [5.6, 'So every word piece, called a token,'],
      [8.16, 'plays three roles.'],
      [9.6, 'It asks a question, called a Query,'],
      [12, 'advertises what it contains, called a Key,'],
      [14.96, 'and offers its meaning, called a Value,'],
      [17.24, 'in a mechanism called attention.'],
    ],
  ),
  chapter(
    'From scores to percentages',
    'Each row of the grid holds one question’s scores. Applying [softmax] gives each answer a share of 100%. Twice as many tokens means four times as many pairs.',
    [
      [20.32, 'Comparing every Query against every Key'],
      [22.96, 'creates a grid of relevance scores.'],
      [25.44, 'Turning each row into percentages,'],
      [27.28, 'called softmax weights,'],
      [28.96, 'blends the right Values together'],
      [30.76, 'so river clarifies bank.'],
      [33, 'The catch is, N tokens force an N × N grid,'],
      [36.68, 'exploding past a billion pairs'],
      [38.6, 'on a 32,768-token book.'],
    ],
  ),
  chapter(
    'How RoPE tracks word order',
    'Swap dog and man. The words still match, but their positions change. [RoPE] encodes that difference by rotating pairs of numbers in each Query and Key.',
    [
      [42.6, 'Worse, that grid ignores word order,'],
      [45.2, 'so dog bites man looks identical'],
      [47.52, 'to man bites dog.'],
      [49.2, 'To track order, the model pairs up numbers'],
      [51.52, 'inside each Query and Key'],
      [53.28, 'and rotates them by an angle'],
      [54.72, 'proportional to position, called RoPE.'],
      [57.36, 'The angle between two rotated pairs'],
      [59.48, 'reveals exact relative distance.'],
    ],
  ),
  chapter(
    'Nearby clues and distant links',
    'With [sliding window attention], most layers read nearby words. A full layer can still connect the first token to the last.',
    [
      [62.507, 'Still, a billion pairs would crush chip memory.'],
      [65.68, 'Because most clues sit nearby,'],
      [67.68, 'most layers restrict each token'],
      [69.32, 'to a narrow band of neighbors,'],
      [71.08, 'called sliding window attention.'],
      [73.12, 'A few full layers still span the whole book,'],
      [75.76, 'keeping distant links alive'],
      [77.04, 'at a fraction of the grid.'],
    ],
  ),
];

const glossary = {
  token: 'A word or part of a word that the model processes as one unit.',
  Query: 'A vector describing what a token is looking for.',
  Key: 'A vector that tells other tokens what this one contains.',
  Value: 'The information a token contributes to the mix.',
  attention: 'Matching Queries to Keys and using the resulting weights to blend Values.',
  softmax: 'Exponentiate each score and divide by the row total to get shares that add up to 100%.',
  RoPE: 'Rotary Position Embedding rotates pairs of numbers in Queries and Keys so matches depend on relative position.',
  'sliding window attention':
    'Each token looks at a limited set of neighbors. The window moves with the token.',
};

function key(t: number, x: number, z: number): CameraKey {
  return { t, position: [x, 6.7, z], lookAt: [x, 2.7, 0], fov: 29 };
}
const rail = new CameraRail([
  key(0, -0.24, 14),
  key(9.6, 0.24, 14.18),
  key(20.32, 0, 14.36),
  key(25.44, -0.32, 14.5),
  key(38.16, 0, 14.7),
  key(49.2, 0.22, 14.9),
  key(57.36, 0, 15),
  key(68.48, -0.24, 15.2),
  key(78.4, 0, 15.4),
]);

const mount: CinemaTourSpec['mount'] = (scene, p) => {
  const old = scene.background;
  scene.background = new Color('#f5f4f0');
  const batch = batches(),
    cube = new BoxGeometry(),
    shell = new RoundedBoxGeometry(1, 1, 1, 2, 0.09),
    disc = new CylinderGeometry(1, 1, 1, 64),
    ring = new TorusGeometry(1, 0.055, 10, 64),
    plane = new PlaneGeometry(),
    cobalt = p.ceramic.clone();
  cobalt.color.set('#2057ad');
  scene.add(batch.root);
  const labels = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>();
  function label(line: string, x: number, y: number, size: number, max = 9.4, z = 0, light = false) {
    let id = line + light;
    while (labels.get(id)?.visible) id += '+';
    let mesh = labels.get(id);
    if (!mesh) {
      const canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d')!;
      const font = /[0-9%°]|^[QKV]$/.test(line)
        ? "600 56px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "650 56px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      ctx.font = font;
      const width = Math.ceil(ctx.measureText(line).width) + 48;
      canvas.width = width * 2;
      canvas.height = 168;
      ctx.scale?.(2, 2);
      ctx.font = font;
      if (light && ctx.roundRect) {
        ctx.fillStyle = 'rgba(17, 24, 33, 0.96)';
        ctx.beginPath();
        ctx.roundRect(0, 0, width, 84, 26);
        ctx.fill();
      }
      ctx.shadowColor = light ? '#15181c' : 'rgba(248, 246, 240, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = light ? '#fffaf1' : '#182333';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, width / 2, 44);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      map.generateMipmaps = true;
      map.minFilter = LinearMipmapLinearFilter;
      mesh = new Mesh(
        plane,
        new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }),
      );
      mesh.name = line;
      mesh.renderOrder = 6;
      scene.add(mesh);
      labels.set(id, mesh);
    }
    const width = mesh.material.map!.image.width / 2;
    const scale = Math.min(size / 56, max / width);
    mesh.visible = true;
    mesh.position.set(x, y, z);
    mesh.rotation.x = labelPitch;
    mesh.scale.set(width * scale, 84 * scale, 1);
  }

  let time = 0,
    labelPitch = 0;
  const pi = Math.PI;
  function sweep(start: number, end: number) {
    const u = clamp((time - start) / (end - start), 0, 1);
    return u * u * (3 - 2 * u);
  }
  function box(m: Material, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    batch.put(cube, m, x, y, z, w, h, d, 0, 0, angle);
  }
  function part(m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    batch.put(shell, m, x, y, z, w, h, d);
  }
  function link(m: Material, x: number, y: number, a: number, b: number, z: number, width: number) {
    box(m, (x + a) / 2, (y + b) / 2, z, Math.hypot(a - x, b - y), width, width, Math.atan2(b - y, a - x));
  }
  function stand(x: number, h: number, w: number, z = -0.22) {
    part(p.steel, x, 0.09, 0, w, 0.18, 1.28);
    box(p.brass, x, 0.19, 0, w * 0.96, 0.025, 1.12);
    for (const side of [-1, 1]) box(p.aluminum, x + side * w * 0.36, h / 2, z, 0.15, h, 0.14);
  }
  const words = ['The', 'river', 'bank', 'flooded'];
  function attention() {
    const open = sweep(5.6, 8.4) - sweep(17.24, 18.32);
    const flow = sweep(17.24, 18.32);
    label(
      time < 5.6
        ? 'Word meaning depends on neighbors'
        : time < 17.24
          ? time < 7.36
            ? 'Each word piece'
            : 'One token, three roles'
          : 'Attention brings context to bank',
      0,
      5.23,
      0.45,
    );
    stand(0, 2.87 - 1.52 * open, 8.9, -0.49);
    for (const row of [0, 1]) {
      const y = row ? 1.32 - 0.48 * open : 3.38 - 1.52 * open;
      const glow = row ? p.gold : p.mint;
      box(p.steel, 0, y - 0.51, 0, 9, 0.16, 0.95);
      box(p.brass, 0, y - 0.47, 0.49, 8.9, 0.035, 0.04);
      const sentence = row ? ['The', 'money', 'bank', 'closed'] : words;
      sentence.forEach((word, i) => {
        const x = (i - 1.5) * 2.2;
        const active = (i === 2 && time >= 0.72) || (i === 1 && time >= (row ? 2.96 : 1.76));
        part(p.ceramic, x, y, 0, 2.02, 0.86, 0.82);
        part(i === 2 && flow === 1 ? (row ? p.brass : p.jadeGlass) : p.glass, x, y, 0.46, 1.89, 0.7, 0.08);
        const flicker = time >= 0.72 && !flow && i === 2;
        box(
          !active ? p.silver : flicker ? (Math.sin((time - 0.72) * 6) > 0 ? p.mint : p.gold) : glow,
          x,
          y - 0.34,
          0.53,
          1.65,
          0.055,
          0.05,
        );
        label(word, x, y, 0.36, 1.83, 0.49);
      });
      if (flow > 0) {
        box(p.glass, 0, y - 0.47, 0.57, 2.2, 0.14, 0.13);
        box(glow, -1.1 + 1.1 * flow, y - 0.47, 0.66, 2.2 * flow, 0.063, 0.07);
      }
      if (row || !open) continue;
      for (const x of [-1.1, 1.1]) {
        for (const side of [-1, 1])
          box(p.brass, x + side * 0.67, y + 1.23 * open, 0, 0.078, 2.46 * open, 0.08);
        for (const i of [0, 1, 2]) {
          const detent = sweep([5.6, 6.16, 7.36][i], [7.36, 8.16, 8.4][i]) - sweep(17.24, 18.32);
          if (!detent) continue;
          const h = y + (2.47 - i * 0.79) * detent;
          part(p.steel, x, h, 0, 1.84, 0.62, 0.8);
          const shift = i === 1 ? 0.22 * sweep(12, 14.16) : 0;
          part([cobalt, p.brass, p.jadeGlass][i], x, h, 0.48 + shift, 1.5, 0.39, 0.14);
          if (i === 1)
            for (let j = 0; j < 4; j++)
              box(p.steel, x + 0.34 + j * 0.09, h + 0.1, 0.58 + shift, 0.04, 0.19, 0.04);
          if (i === 2) {
            const pulse = sweep(15.12, 16.56);
            part(p.ceramic, x, h, 0.58, 1.38, 0.23, 0.05);
            box(p.mint, x, h, 0.64, 1.23, 0.04 + 0.12 * pulse, 0.05);
          }
          if (i === 0) batch.put(disc, p.strip, x - 0.47, h, 0.59, 0.12, 0.06, 0.12, pi / 2);
          if (x > 0 && detent > 0.94 && open > 0.94) {
            box(p.brass, 2.28, h, 0.18, 0.55, 0.027, 0.03);
            const role =
              [11.12, 14.16, 16.56][i] <= time
                ? ['Query', 'Key', 'Value'][i]
                : [9.76, 12, 15.12][i] <= time
                  ? ['Question', 'Content', 'Meaning'][i]
                  : String(i + 1);
            label(role, 3.54, h, 0.31, 1.9, 0.23);
          }
        }
      }
      const probe = sweep(9.76, 11.12);
      if (probe)
        link(
          p.strip,
          0.63,
          y + 2.47 * open,
          0.63 - 1.73 * probe,
          y + (2.47 - 0.79 * probe) * open,
          0.75,
          0.042,
        );
    }
  }

  // Each row is a distribution. Log shares recover scores up to a row constant.
  const shares = [
    [46, 28, 16, 10],
    [7, 51, 27, 15],
    [4, 62, 10, 24],
    [5, 31, 42, 22],
  ];
  function scores() {
    const mix = sweep(28.96, 32.08);
    label(
      time < 25.44 ? 'Query × Key' : time < 27.6 ? 'Each row adds up to 100%' : 'Softmax weights',
      0,
      5.34,
      0.45,
    );
    stand(-1.65, 2.6, 5.8);
    part(p.obsidian, -1.65, 2.66, 0, 5.78, 4.12, 0.45);
    if (time < 27.6) {
      label('Keys', 2.72, 4.32, 0.34);
      label('across the top', 2.72, 3.78, 0.29);
      label('Queries', 2.72, 3.13, 0.34);
      label('down the side', 2.72, 2.58, 0.29);
      if (time >= 23.92) label('Relevance scores', 2.72, 1.45, 0.33, 3.48, 0, true);
    } else {
      label('The mix for bank', 2.86, 4.29, 0.33, 2.92);
      let left = 1.4;
      shares[2].forEach((share, j) => {
        const width = (2.92 * share) / 100;
        box(
          [p.steel, p.emerald, p.aluminum, p.brass][j],
          left + width / 2,
          3.66,
          0,
          width - 0.018,
          0.29,
          0.21,
        );
        left += width;
      });
      label('river 62%', 2.72, 3.07, 0.3);
      label('flooded 24%', 2.72, 2.56, 0.3);
    }
    words.forEach((word, i) => {
      const y = 3.66 - i * 0.81,
        x = -2.68 + i * 1.1;
      label(word, -3.87, y, 0.245, 1.14, 0.36, true);
      label(word, x, 4.36, 0.235, 1.05, 0.36, true);
      box(time >= 21.12 ? p.warm : p.aluminum, -1.14, y - 0.365, 0.24, 4.48, 0.014, 0.03);
      box(time >= 22.48 ? p.warm : p.aluminum, x - 0.55, 2.45, 0.24, 0.014, 3.22, 0.03);
      shares[i].forEach((share, j) => {
        const cx = -2.68 + j * 1.1;
        const norm = clamp(sweep(25.44, 27.6) * 4 - j, 0, 1);
        const raw = Math.log(share) / Math.log(62);
        const height = 0.025 + 0.25 * sweep(22.96, 24.4) * (raw * (1 - norm) + (norm * share) / 62);
        part(i === 2 && norm ? p.emerald : p.brass, cx, y - 0.32 + height / 2, 0.36, 0.79, height, 0.22);
        if (norm === 1) label(share + '%', cx, y + 0.18, 0.22, 0.93, 0.53, true);
        if (i === 2 && mix) {
          const endX = cx + (2.72 - cx) * mix,
            endY = y - 0.27 - 0.12 * mix;
          link(j === 1 ? p.mint : p.gold, cx, y - 0.27, endX, endY, 0.69, 0.012 + share * 0.002);
        }
      });
    });
    if (time >= 25.44 && time < 27.6)
      box(p.strip, -3.23 + 4.4 * sweep(25.44, 27.6), 2.45, 0.63, 0.046, 3.22, 0.05);
    if (mix) {
      part(p.jadeGlass, 2.72, 1.65, 0.66, 2, 0.86, 0.7);
      box(p.mint, 2.72, 1.35, 1.04, 1.72 * mix, 0.05, 0.04);
      label('bank', 2.72, 1.72, 0.33, 1.75, 1.06, true);
    }
  }

  function expansion() {
    const size = 3.1 + 0.85 * sweep(34.04, 35.2) + 0.8 * sweep(35.68, 37.72);
    const n = time < 34.04 ? 4 : time < 35.2 ? 64 : time < 37.72 ? 512 : 32768;
    const count = Math.min(n, 64),
      hot = time >= 36.68;
    const dim = n.toLocaleString('en-US');
    label('Every token meets every token', 0, 5.37, 0.44);
    stand(-2, 2.5, 4.5);
    // A tilted square plate. Beyond 64 divisions, use the callipers for exact scale.
    const pitch = -0.62,
      c = Math.cos(pitch),
      s = Math.sin(pitch);
    batch.put(cube, hot ? p.terracotta : p.steel, -2, 2.56, 0, size, size, 0.22, pitch);
    batch.put(cube, hot ? p.redGlass : p.glass, -2, 2.56 + 0.14 * -s, 0.14 * c, size, size, 0.05, pitch);
    for (let i = 0; i <= count; i++) {
      const d = size * (i / count - 0.5),
        m = hot ? p.laser : p.brass;
      batch.put(cube, m, -2 + d, 2.56 - s * 0.18, c * 0.18, 0.014, size, 0.02, pitch);
      batch.put(cube, m, -2, 2.56 + d * c - s * 0.18, d * s + c * 0.18, size, 0.014, 0.02, pitch);
    }
    batch.put(cube, p.brass, -2 - size / 2 - 0.12, 2.56, 0, 0.07, size + 0.2, 0.09, pitch);
    batch.put(cube, p.brass, -2, 2.56 - (size * c) / 2 - 0.1, (-size * s) / 2, size + 0.3, 0.07, 0.09, pitch);
    label(dim + ' × ' + dim, 2.76, 3.43, 0.36, 4);
    label((n * n).toLocaleString('en-US'), 2.76, 2.47, 0.52, 4.24, 0, true);
    label('pairs', 2.76, 1.76, 0.36);
  }

  const sentence = ['dog', 'bites', 'man'];
  function comparison() {
    const gap = sweep(59.48, 60.8);
    label(
      time < 57.36 ? 'Without position, order gets lost' : 'Angle gap shows relative distance',
      0,
      5.35,
      0.45,
    );
    for (const side of [-1, 1]) {
      const x = side * 2.53;
      stand(x, 2.5, 4.27);
      part(p.steel, x, 2.11, 0, 4.26, 2.86, 0.59);
      for (let i = 0; i < 3; i++) {
        const cx = x + (i - 1) * 1.32;
        const word = side < 0 ? i : 2 - i;
        part(p.ceramic, cx, 3.95, 0, 1.29, 0.68, 0.62);
        label(sentence[word], cx, 3.95, 0.29, 1.22, 0.36);
        if (time >= (side < 0 ? [45.52, 45.84, 46.24] : [47.68, 47.96, 48.44])[i])
          box(p.gold, cx, 3.64, 0.34, 1.13, 0.04, 0.04);
        for (let j = 0; j < 3; j++) {
          const base = [0.34, 0.6, 0.24][(i + j) % 3];
          const h = 0.06 + (base + gap * side * (i - j) * 0.088) * sweep(43.76, 45.2);
          part(gap ? p.emerald : p.terracotta, cx, 0.92 + j * 0.81 + h / 2, 0.46, 1.02, h, 0.34);
        }
      }
      if (time >= 57.36) {
        const a = (sweep(57.52, 58.96) * pi) / 2;
        for (let j = 0; j < 24; j++) {
          const angle = (a * j) / 24;
          box(
            p.mint,
            x - side * 0.81 * Math.cos(angle),
            2.04 + 0.81 * Math.sin(angle),
            0.77,
            0.045,
            0.08,
            0.05,
            side * angle,
          );
        }
        link(p.jadeGlass, x, 2.04, x - side * 0.81, 2.04, 0.77, 0.063);
        link(p.jadeGlass, x, 2.04, x - side * 0.81 * Math.cos(a), 2.04 + 0.81 * Math.sin(a), 0.77, 0.063);
        label(side < 0 ? '+90°' : '-90°', x, 1.53, 0.34, 1.6, 0.86, true);
      }
    }
    if (time >= 47) {
      part(gap ? p.emerald : p.brass, 0, 0.7, 0.75, 5.4, 0.57, 0.23);
      label(
        gap ? 'Order and distance recovered' : 'Same scores, different order',
        0,
        0.7,
        0.28,
        5.1,
        0.91,
        true,
      );
    }
  }

  function clocks() {
    label(time < 56.48 ? 'Rotate pairs by position' : 'RoPE rotates Queries and Keys', 0, 5.34, 0.45);
    stand(0, 3.8, 8.64);
    for (const [row, role] of ['Query', 'Key', 'Value'].entries()) {
      const y = 3.51 - row * 1.34;
      part(p.steel, 0, y, 0, 8.8, row === 2 ? 0.69 : 1.29, 0.52);
      label(role, -3.41, y, 0.34, 1.84, 0.39, true);
      sentence.forEach((word, i) => {
        const x = -1.31 + i * 2.29;
        if (row === 2) {
          part(p.jadeGlass, x, y, 0.39, 1.68, 0.45, 0.24);
          box(p.mint, x, y, 0.54, 1.35, 0.045, 0.05);
          return;
        }
        if (!row) label(word + '   ' + i, x, 4.56, 0.3, 2.15);
        const angle =
          (pi / 4) * (Math.min(i, 1) * sweep(53.52, 54.4) + Math.max(i - 1, 0) * sweep(54.4, 55.44));
        const lift = 0.37 + 0.19 * sweep(50.64, 52.4);
        batch.put(disc, p.obsidian, x, y, lift, 0.56, 0.2, 0.56, pi / 2);
        batch.put(ring, p.brass, x, y, lift + 0.11, 0.55, 0.55, 0.55);
        for (let j = 0; j < 16; j++) {
          const a = (j * pi) / 8;
          box(
            p.silver,
            x + 0.47 * Math.cos(a),
            y + 0.47 * Math.sin(a),
            lift + 0.12,
            j % 4 ? 0.05 : 0.1,
            0.021,
            0.02,
            a,
          );
        }
        box(
          p.gold,
          x + 0.54 * Math.cos(angle / 3),
          y + 0.54 * Math.sin(angle / 3),
          lift + 0.15,
          0.12,
          0.06,
          0.05,
          angle / 3,
        );
        link(
          row ? p.gold : p.mint,
          x,
          y,
          x + 0.43 * Math.cos(angle),
          y + 0.43 * Math.sin(angle),
          lift + 0.16,
          0.056,
        );
        batch.put(disc, p.brass, x, y, lift + 0.18, 0.085, 0.06, 0.085, pi / 2);
        if (time >= 55.44) label((i ? '+' : '') + i * 45 + '°', x + 0.85, y, 0.21, 0.61, 0.4, true);
      });
    }
  }

  function windows() {
    const narrow = sweep(66.92, 70.56),
      stack = sweep(73.12, 75.24),
      bridge = sweep(74.6, 76.64);
    const x = -1.48 * (1 - stack),
      y = 2.52 - 1.39 * stack,
      tilt = -0.74 - 0.78 * stack;
    const c = Math.cos(tilt),
      s = Math.sin(tilt),
      size = 4.88;
    label(
      time < 65.68
        ? 'Full grid, full memory'
        : time < 73.12
          ? 'Sliding window attention'
          : '5 local bands + 1 full layer',
      0,
      5.47,
      0.43,
    );
    stand(x, y - 0.12, 4.84);
    for (let layer = 0; layer < (stack ? 6 : 1); layer++) {
      const h = y + layer * 0.54 * stack;
      batch.put(cube, p.glass, x, h, 0, size, size, 0.09, tilt);
      for (const side of [-1, 1])
        batch.put(cube, p.brass, x + (side * size) / 2, h, 0, 0.056, size, 0.12, tilt);
      if (layer === 5) {
        for (let i = -7; i <= 7; i++) {
          batch.put(cube, p.brass, x + i * 0.32, h - 0.08 * s, 0.08 * c, 0.024, size, 0.03, tilt);
          batch.put(
            cube,
            p.brass,
            x,
            h + i * 0.32 * c - 0.08 * s,
            i * 0.32 * s + 0.08 * c,
            size,
            0.024,
            0.03,
            tilt,
          );
        }
        continue;
      }
      for (let i = -7; i <= 7; i++)
        for (let j = -7; j <= 7; j++) {
          const gap = Math.abs(i - j),
            local = gap <= 1;
          if (layer && !local) continue;
          const active = gap <= 14 - 13 * narrow;
          const depth = active ? 0.14 : 0.024,
            off = 0.05 + depth / 2;
          const m = !active ? p.idle : local && narrow ? (i === j ? p.mint : p.emerald) : p.terracotta;
          batch.put(
            cube,
            m,
            x + j * 0.32,
            h - i * 0.32 * c - off * s,
            -i * 0.32 * s + off * c,
            0.296,
            0.296,
            depth,
            tilt,
          );
        }
    }
    if (!stack) {
      const edge = 4.48 - 3.99 * narrow;
      for (const sign of [-1, 1])
        batch.put(
          cube,
          p.brass,
          x + (sign * edge) / 2,
          y + (sign * edge * c) / 2 - 0.23 * s,
          (sign * edge * s) / 2 + 0.23 * c,
          (size - edge) * Math.SQRT2,
          0.056,
          0.06,
          tilt,
          0,
          -pi / 4,
        );
      const cursor = 4.48 * (sweep(68.96, 72.56) - 0.5);
      if (narrow)
        batch.put(
          cube,
          p.strip,
          x + cursor,
          y - cursor * c - 0.24 * s,
          -cursor * s + 0.24 * c,
          0.96,
          0.075,
          0.06,
          tilt,
        );
      const fill = 3.26 * (0.19 + 0.78 * (sweep(62.507, 64.8) - narrow));
      label('Chip memory', 2.78, 4.43, 0.35, 3.22);
      part(p.steel, 2.78, 2.29, 0, 1.18, 3.62, 0.7);
      part(p.glass, 2.78, 2.29, 0.45, 1, 3.4, 0.18);
      box(narrow > 0.5 ? p.emerald : p.redGlass, 2.78, 0.65 + fill / 2, 0.64, 0.85, fill, 0.18);
      const alarm = sweep(64.08, 64.8) * (1 - narrow);
      box(
        narrow > 0.5 ? p.mint : p.laser,
        2.78,
        0.65 + fill,
        0.78,
        0.9,
        0.06 + alarm * 0.05 * (1 + Math.sin((time - 64.08) * 8)),
        0.07,
      );
      for (let i = 0; i <= 10; i++)
        box(p.silver, 3.44, 0.65 + 0.326 * i, 0.33, i % 5 ? 0.16 : 0.32, 0.032, 0.04);
    }
    if (bridge) {
      for (let i = 0; i < 40; i++) {
        const a = (bridge * pi * i) / 40,
          b = (bridge * pi * (i + 1)) / 40;
        for (const m of [p.brass, p.strip]) {
          const base = y + 2.7 * stack + (m === p.brass ? 0.14 : 0.24);
          link(
            m,
            x - 2.27 * Math.cos(a),
            base + 0.91 * Math.sin(a),
            x - 2.27 * Math.cos(b),
            base + 0.91 * Math.sin(b),
            0,
            m === p.brass ? 0.105 : 0.045,
          );
        }
      }
      label('1', x - 3.06, y + 2.7 * stack, 0.32, 1);
      label('32,768', x + 3.42, y + 2.7 * stack, 0.32, 1.8);
      if (time >= 77.04) label('Whole-book reach', 0, 2.35, 0.37, 5, 2.52, true);
    }
  }

  return {
    draw(t) {
      time = t;
      labelPitch = -Math.atan2(4, rail.position(t).z);
      labels.forEach((mesh) => (mesh.visible = false));
      batch.begin();
      if (t < beats[1].start) attention();
      else if (t < 33) scores();
      else if (t < beats[2].start) expansion();
      else if (t < 49.2) comparison();
      else if (t < 57.36) clocks();
      else if (t < beats[3].start) comparison();
      else windows();
      batch.end();
    },
    dispose() {
      scene.background = old;
      batch.dispose();
      for (const mesh of labels.values()) {
        mesh.removeFromParent();
        mesh.material.map!.dispose();
        mesh.material.dispose();
      }
      labels.clear();
      for (const resource of [cube, shell, disc, ring, plane, cobalt]) resource.dispose();
    },
  };
};

export const foundation02Cinema: CinemaTourSpec = {
  id: 'foundations-f02',
  track: 12,
  title: 'How Attention & RoPE Work',
  duration: 79.6,
  audio: { voiceover: '/audio/f02-vo.mp3', music: '/audio/f02-score.mp3', musicVolume: 0.16 },
  beats,
  rail,
  mount,
  glossary,
};
