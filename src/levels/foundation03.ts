import {
  BoxGeometry,
  CanvasTexture,
  Color,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  type Material,
} from 'three';
import { batches } from '../engine/batches';
import { CameraRail, type CameraKey } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

function chapter(title: string, paragraph: string, cues: CinemaBeat['captions']): CinemaBeat {
  const start = cues[0][0];
  return { start, title, paragraph, captions: cues.map(([at, text]) => [at - start, text]) };
}

const beats = [
  chapter(
    'A score for every choice',
    'The final matrix multiply gives each possible next word a score. These [logits] can be positive or negative.',
    [
      [0, 'How does a language model pick the next word'],
      [2.4, 'and grade its guess?'],
      [4, 'At the top, one final matrix multiply'],
      [6.92, 'produces a raw preference score'],
      [8.76, 'for every word in the vocabulary,'],
      [10.8, 'over one hundred fifty thousand choices.'],
      [13.92, 'Positive or negative,'],
      [15.2, 'those raw scores are called logits.'],
    ],
  ),
  chapter(
    'From scores to percentages',
    '[softmax] raises e to each score, then divides each result by their sum. The shares add up to 100%.',
    [
      [18.08, 'Because logits dip below zero or climb freely,'],
      [21.36, 'they are not odds yet.'],
      [23.24, 'So an exponential step'],
      [24.8, 'makes every score positive'],
      [26.4, 'and divides by the total.'],
      [28.24, 'Turning raw positive and negative scores'],
      [30.4, 'into clean percentages'],
      [31.84, 'that add up to one hundred percent'],
      [33.52, 'is called softmax.'],
    ],
  ),
  chapter(
    'How surprising was the answer?',
    'For a single correct next word, [cross-entropy] measures surprise. Cut its probability from 86.8% to 2% and the [loss] jumps from 0.14 to 3.91.',
    [
      [36.24, 'Next, training compares the'],
      [38.16, 'probability assigned to the'],
      [39.2, 'true next word'],
      [40.32, 'against one hundred percent.'],
      [42.16, 'Confident right guesses score near zero,'],
      [44.72, 'while confident wrong guesses'],
      [46.16, 'get punished steeply.'],
      [48, 'That single surprise score is the'],
      [50.16, 'prediction error, or loss,'],
      [51.68, 'measured by cross-entropy.'],
    ],
  ),
  chapter(
    'One slice at a time',
    'Each [token] needs a row of scores. Processing small slices in [SRAM] keeps the running total and the true score without storing the full grid.',
    [
      [53.92, 'Grading one word piece,'],
      [55.52, 'or token, is cheap.'],
      [57.52, 'Yet thirty-two thousand'],
      [58.8, 'seven hundred sixty-eight tokens'],
      [60.64, 'by one hundred fifty-one thousand'],
      [62.56, 'nine hundred thirty-six choices'],
      [64.56, 'build nearly five billion logits at once.'],
      [67.6, 'Storing that grid'],
      [68.64, 'blows up GPU memory.'],
      [71.04, 'Instead, chunking those logits'],
      [72.88, 'inside fast on-chip memory,'],
      [74.72, 'called S-ram,'],
      [76, 'tracks a running total'],
      [77.2, 'and keeps only the final loss.'],
    ],
  ),
];

const duration = 79.12 + 1.2;
function key(t: number, x: number, y: number, z: number, focus: number): CameraKey {
  return { t, position: [x - 0.8, y, z], lookAt: [x, focus, 0], fov: 25.5 };
}
const rail = new CameraRail([
  key(0, 0, 5.2, 19.2, 1.5),
  key(17.227, 0.25, 5.3, 19.3, 1.5),
  key(18.08, 15, 5.4, 19.5, 1.5),
  key(34.907, 15, 5.4, 19.5, 1.5),
  key(36.24, 30, 5.6, 19.8, 1.7),
  key(48, 30, 5.6, 19.8, 1.7),
  key(50.16, 45, 5.6, 19.8, 1.7),
  key(53.84, 45, 5.6, 19.8, 1.7),
  key(54.8, 60, 6.8, 21.8, 1.8),
  key(duration, 60, 6.8, 21.8, 1.8),
]);

const mount: CinemaTourSpec['mount'] = (scene, p) => {
  const old = scene.background;
  scene.background = new Color('#f5f4f0');
  const cube = new BoxGeometry(),
    plane = new PlaneGeometry(),
    sphere = new SphereGeometry(1, 32, 20),
    ring = new TorusGeometry(1, 0.055, 12, 80);
  const stages = Array.from({ length: 5 }, () => batches());
  for (const stage of stages) scene.add(stage.root);
  let stage = stages[0],
    t = 0;
  const labels = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>();
  function label(
    text: string,
    x: number,
    y: number,
    z: number,
    width: number,
    height = 0.44,
    light = false,
    mono = false,
  ) {
    const key = stage.root.id + ':' + text;
    let mesh = labels.get(key);
    if (!mesh) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil((64 * width) / height) * 2;
      canvas.height = 64 * 2;
      const ctx = canvas.getContext('2d')!;
      ctx.font =
        '650 80px ' +
        (mono
          ? "'JetBrains Mono Variable', ui-monospace, monospace"
          : "'Space Grotesk Variable', 'DM Sans Variable', sans-serif");
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (light && ctx.roundRect) {
        ctx.roundRect(0, 0, canvas.width, 128, 56);
        ctx.fillStyle = '#191d24';
        ctx.fill();
      }
      ctx.fillStyle = light ? '#fffaf1' : '#141619';
      ctx.shadowColor = light ? '#15181c' : 'rgba(248, 246, 240, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillText(text, canvas.width / 2, 66, canvas.width - 48);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      map.generateMipmaps = true;
      map.minFilter = LinearMipmapLinearFilter;
      mesh = new Mesh(
        plane,
        new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
      );
      mesh.name = text;
      mesh.renderOrder = 6;
      stage.root.add(mesh);
      labels.set(key, mesh);
    }
    mesh.material.opacity = opacity;
    mesh.visible = opacity > 0;
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, 1);
    mesh.rotation.x = -0.2;
  }
  function box(m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    stage.put(cube, m, x, y, z, w, h, d);
  }
  function run(a: number, b: number) {
    const u = clamp((t - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  }
  function bench(title: string, stamp: string) {
    box(p.steel, 0, 0.12, 0, 10, 0.24, 3.6);
    box(p.brass, 0, 0.25, 0, 10.15, 0.06, 3.7);
    box(p.ceramic, 0, 0.52, 0, 10.3, 0.48, 3.8);
    label(title, 0, 4.52, 0, 10.2, 0.53);
    label(stamp, 0, 0.53, 1.99, 9.8, 0.42);
  }
  function ribbon(
    x: number,
    y: number,
    width: number,
    shares: number[],
    colors: Material[],
    z = 0,
  ) {
    box(p.brass, x, y, z, width + 0.14, 0.76, 0.44);
    let edge = x - width / 2;
    shares.forEach((share, i) => {
      const w = width * share;
      box(colors[i], edge + w / 2, y, z + 0.3, w, 0.6, 0.14);
      edge += w;
    });
  }
  const words = ['sun', 'rain', 'cloud', 'stone', 'chair'];
  const scores = [4.2, 2.1, 0.4, -1.4, -3.1];
  function projection(soft: boolean) {
    const sweep = run(23.68, 25.76),
      pack = run(26.68, 31.04);
    bench(
      !soft
        ? 'Final matrix multiply'
        : t < 23.68
          ? 'Raw scores are not probabilities'
          : t < 26.68
            ? '1   Exponentiate each score'
            : '2   Divide by the total',
      !soft
        ? t >= 16.64
          ? 'Logits   /   Raw preference scores'
          : t >= 10.8
            ? '151,936 vocabulary choices'
            : 'Which word comes next?'
        : t >= 34.16
          ? 'Softmax   /   The shares add up to 100%'
          : t >= 26.68
            ? 'Sum of all weights   ≈   76.8'
            : t >= 23.68
              ? 'Every weight is positive'
              : 'Scores can fall below zero',
    );
    if (!soft) {
      box(p.steel, 0, 1.38, -1.14, 8.6, 1.24, 0.68);
      for (let i = -25; i <= 25; i++)
        box(i % 5 ? p.aluminum : p.brass, i * 0.165, 1.39, -0.74, 0.065, 1.05, 0.1);
      const feed = run(1.28, 5.76);
      box(p.brass, 0, 2.13, -1.14, 8.6, 0.26, 0.7);
      box(p.warm, 0, 2.32, -1.14, 2 + 6 * feed, 0.1, 0.5);
      if (t < 6.92) {
        label('Context', 0, 1.46, -0.5, 2.4, 0.48, true);
        label('The forecast calls for ...', 0, 3.3, 0, 7, 0.62);
      }
    }
    const spread = soft ? 1 : run(5.76, 8.32);
    if (spread && pack < 1) {
      box(p.brass, 0, 2.2, 0.55, 8.4 * spread, 0.08, 0.74);
      label('0.0', -4.68, 2.2, 0.95, 0.88, 0.35, true, true);
      for (const side of [-1, 1])
        for (let j = 0; j < 24; j++)
          box(
            p.silver,
            side * (4.15 + j * 0.038) * spread,
            2.2,
            0.4 - j * 0.09,
            0.025,
            0.36,
            0.055,
          );
      scores.forEach((s, i) => {
        const x = (i - 2) * 1.7;
        const rise = soft
          ? 1
          : run([6.92, 7.52, 8.32, 8.76, 9.28][i], [7.84, 8.32, 8.96, 9.56, 9.72][i]);
        if (!rise) return;
        const lift = clamp(sweep * 5 - i, 0, 1);
        const h =
          (s * 0.245 * (1 - lift) + Math.max(0.04, Math.exp(s) * 0.016) * lift) * rise * (1 - pack);
        const pulse = soft
          ? i === 4
            ? run(18.96, 19.52) - run(19.52, 20.24)
            : 0
          : s > 0
            ? run(13.92, 14.24) - run(14.24, 14.4)
            : run(14.4, 15.2) - run(15.2, 15.68);
        box(
          h < 0 ? p.redGlass : i ? p.ceramic : p.brass,
          x,
          2.2 + h / 2,
          0.55,
          0.84,
          Math.abs(h),
          0.54,
        );
        box(
          h < 0 ? p.terracotta : i ? p.silver : p.gold,
          x,
          2.2 + h,
          0.55,
          0.9,
          0.075 + pulse * 0.14,
          0.6,
        );
        if (pack < 0.25) {
          const value = lift === 1 ? Math.exp(s).toFixed(i > 2 ? 3 : 1) : (s > 0 ? '+' : '') + s;
          label(words[i], x, 2.2 + Math.max(h, 0) + 0.37, 1, 1.43, 0.36, true);
          label(value, x, 2.2 + Math.min(h, 0) - 0.34, 1.06, 1.46, 0.36, true, true);
        }
      });
    }
    if (sweep > 0 && sweep < 1) {
      const x = sweep * 8.5 - 4.25;
      box(p.glass, x, 2.55, 1.22, 1.2, 3.14, 0.07);
      for (const side of [-1, 1]) box(p.brass, x + side * 0.6, 2.55, 1.22, 0.05, 3.2, 0.1);
      label('eˣ', x, 4, 0, 0.78, 0.34, true);
    }
    if (pack) {
      box(p.obsidian, 0, 4.1 - 1.1 * pack, 0, 8.8, 0.14, 0.44);
      if (pack > 0.25)
        ribbon(
          0,
          2.45,
          (8.4 * (pack - 0.25)) / 0.75,
          [0.868, 0.106, 0.019, 0.007],
          [p.emerald, p.jadeGlass, p.gold, p.steel],
          1.2,
        );
      if (pack === 1) {
        label('sun  86.8%', -0.56, 2.45, 1.69, 3, 0.45, true, true);
        label(
          'rain 10.6%     cloud 1.9%     other 151,933 words 0.7%',
          0,
          1.52,
          0.6,
          9.7,
          0.42,
          true,
        );
        if (t >= 32.48) label('100.0%', 0, 3.62, 0, 3, 0.58, false, true);
      }
    }
  }

  function surprise() {
    const select = run(38.16, 39.84),
      wrong = run(45.52, 46.96);
    const probability = 0.868 - 0.848 * wrong;
    bench(
      'How much probability went to the true word?',
      t < 39.2
        ? 'Compare the true word with 100%'
        : t < 45.52
          ? 'True word: sun'
          : t < 48
            ? 'Rain takes 94%. The true word gets just 2%.'
            : 'Less probability means more surprise',
    );
    ribbon(
      -2.88,
      2.32,
      4,
      [probability, 0.106 + 0.834 * wrong, 0.026 + 0.014 * wrong],
      [p.emerald, wrong > 0.5 ? p.terracotta : select === 1 ? p.silver : p.jadeGlass, p.aluminum],
    );
    const center = -4.88 + 2 * probability;
    stage.put(
      ring,
      p.brass,
      center,
      3.53 - 1.21 * select,
      0.5,
      0.48 + 1.5 * probability,
      0.51,
      1,
    );
    label(wrong > 0.5 ? 'sun   2%' : 'sun   86.8%', -2.88, 1.46, 0.52, 3.6, 0.48, true, true);
    label('Surprise   /   -log(p)', 2.56, 3.67, 0, 4.2, 0.43);
    box(p.brass, 2.22, 1.5, 0, 5.35, 0.06, 0.16);
    label('0%     True word probability     100%', 2.22, 1.14, 0.3, 5.8, 0.35, true);
    // Equal steps in loss preserve the steep end of the logarithmic track.
    for (let i = 0; i < 96; i++) {
      const a = i / 16,
        b = (i + 1) / 16;
      const x = 5.2 * Math.exp(-a),
        next = 5.2 * Math.exp(-b);
      stage.put(
        cube,
        p.steel,
        (x + next) / 2 - 0.4,
        1.58 + 0.21 * (a + b),
        0,
        Math.hypot(x - next, 0.42 / 16) + 0.012,
        0.1,
        0.22,
        0,
        0,
        Math.atan2(-0.42 / 16, x - next),
      );
    }
    if (t >= 42.16) {
      const q = probability * (0.42 + 0.58 * run(42.16, 43.76));
      const x = 5.2 * q - 0.4,
        y = 1.58 - 0.42 * Math.log(q);
      stage.put(sphere, wrong > 0.5 ? p.terracotta : p.pearl, x, y, 0.23, 0.22, 0.22, 0.22);
      stage.put(ring, wrong > 0.5 ? p.laser : p.mint, x, y, 0.32, 0.25, 0.25, 0.25);
      if (t >= 43.76 && (wrong === 0 || wrong === 1))
        label(wrong ? 'Loss  3.91' : 'Loss  0.14', 2.6, 2.85, 0.6, 2.8, 0.5, true, true);
    }
  }

  function loss() {
    bench(t < 52.4 ? 'Prediction error' : 'Cross-entropy', 'Less probability means more surprise');
    stage.put(sphere, p.obsidian, 0, 2.42, 0.85, 1.45, 1.45, 0.24);
    stage.put(ring, p.brass, 0, 2.42, 0.96, 1.45, 1.45, 1.45);
    label(t < 51.36 ? 'Surprise' : 'Loss', 0, 3.05, 1.2, 2, 0.44, true);
    label('3.91', 0, 2.26, 1.2, 2.4, 0.86, true, true);
  }

  function memory() {
    const open = run(71.04, 72.88),
      stack = run(57.68, 60.32) * (1 - open);
    const load = run(64.56, 70.08) * (1 - open),
      overflow = t >= 69.28 && t < 71.04;
    bench(
      t < 57.68
        ? 'One token, one row'
        : t < 65.28
          ? '32,768 tokens × 151,936 choices'
          : t < 71.04
            ? '4.98 billion logits'
            : t < 75.04
              ? 'Process one slice at a time'
              : 'On-chip workspace   /   SRAM',
      t < 57.68
        ? '1 × 151,936 scores'
        : t < 64.56
          ? 'One score per choice for each token'
          : t < 71.04
            ? 'Logits alone: 9.3 GiB in BF16 or 18.5 GiB in FP32'
            : t < 76
              ? 'Discard each slice after use'
              : t < 78.4
                ? 'Keep the running total and the true score'
                : 'Same final loss, no full grid stored',
    );
    box(p.steel, -2.92, 0.9, 0, 4.1, 0.28, 2.94);
    if (open < 1) {
      const depth = 0.22 + 2.36 * stack;
      box(p.ceramic, -2.92, 1.1, 1.2 - depth / 2, 3.86, 0.12, depth);
      if (stack) {
        box(p.redGlass, -2.92, 1.16 + stack * 1.14, 1.2 - depth / 2, 3.86, stack * 2.28, depth);
        for (let i = 0; i < 32; i++)
          box(
            i % 4 ? p.obsidian : p.terracotta,
            -2.92,
            1.16 + (i + 0.5) * stack * 0.07,
            1.2 - depth / 2,
            3.9,
            stack * 0.024,
            depth + 0.04,
          );
      }
      label(
        stack ? '32,768 × 151,936' : '1 × 151,936',
        -2.92,
        1.58 + stack * 0.8,
        1.4,
        3.7,
        0.44,
        true,
        true,
      );
    }
    const height = 0.49 + 2.62 * load;
    box(p.glass, 0, 2.13, 0, 1.1, 2.74, 1);
    box(overflow ? p.terracotta : p.emerald, 0, 0.76 + height / 2, 0, 0.88, height, 0.86);
    for (let i = -2; i <= 2; i++) {
      const burst = run(69.28, 70.08) * (1 - open);
      stage.put(
        cube,
        overflow ? p.laser : p.brass,
        i * (0.26 + burst * 0.12),
        3.5 + burst * (0.45 - Math.abs(i) * 0.12),
        0,
        0.25,
        0.08,
        1.12,
        0,
        0,
        i * burst,
      );
    }
    label(
      overflow ? 'GPU memory overflow' : 'GPU memory',
      0,
      3.88,
      0.8,
      overflow ? 4 : 2.48,
      0.4,
      true,
    );
    if (!load) label('18%', 0, 1.2, 0.68, 1.2, 0.36, true, true);

    box(p.obsidian, 3, 0.98, 0, 3.8, 0.44, 2.9);
    box(p.jadeGlass, 3, 1.95, -0.3, 3.3, 1.5, 1.5);
    for (const side of [-1, 1]) {
      box(p.gold, 3 + side * 1.65, 1.95, 0.49, 0.06, 1.52, 0.08);
      box(p.steel, 3 + side * (0.86 + 0.86 * open), 2, 0.68, 1.72 - 1.48 * open, 1.6, 0.32);
      for (let i = 0; i < 7; i++)
        box(
          p.aluminum,
          3 + side * (0.86 + 0.86 * open),
          1.39 + i * 0.2,
          0.86,
          1.52 - 1.42 * open,
          0.05,
          0.06,
        );
    }
    if (t >= 71.6 && t < 78.4) {
      const ticks = [71.6, 72.24, 72.88, 73.68, 74.32, 75.04, 76, 76.96, 78.4];
      const tile = ticks.findIndex((at) => at > t) - 1;
      const phase = (t - ticks[tile]) / (ticks[tile + 1] - ticks[tile]);
      box(p.ceramic, 1.86 + phase * 2.24, 2.16, 1.01, 1.2, 0.56, 0.2);
      label('Tile ' + (1 + tile), 1.86 + phase * 2.24, 2.16, 1.14, 1.12, 0.34, false, true);
      box(p.strip, 1.52 + phase * 2.96, 1.78, 1, 0.12, 0.06, 0.14);
      box(p.mint, 1.5 + (tile + phase) / 6, 1.2, 1.22, (tile + phase) / 3, 0.04, 0.04);
    }
    if (open) {
      box(p.brass, 3, 1.44, 1.04, 3.16, 0.42, 0.26);
      if (t >= 76) label('max   sum_exp   target', 3, 1.44, 1.23, 3.08, 0.32, false, true);
      if (t >= 75.04) label('SRAM', 3, 3.02, 0, 2, 0.46, false, true);
    }
    if (t >= 78.4) {
      const out = run(78.4, 79.12);
      stage.put(
        sphere,
        p.emerald,
        3 - 5.92 * out,
        2.1 - 0.7 * out + Math.sin(Math.PI * out),
        1.02,
        0.36,
        0.36,
        0.36,
      );
      if (t >= 78.88) label('Final loss   3.91', -2.92, 2.34, 1.32, 3.7, 0.5, true);
    }
  }

  let opacity = 1;
  const shots = [() => projection(false), () => projection(true), surprise, loss, memory];
  return {
    draw(time) {
      t = time;
      labels.forEach((mesh) => (mesh.visible = false));
      const focus = rail.lookAt(t).x;
      stages.forEach((current, i) => {
        const distance = Math.abs(focus - 15 * i);
        current.root.visible = distance < 14;
        if (!current.root.visible) return;
        stage = current;
        stage.begin();
        stage.root.position.x = 15 * i;
        opacity = clamp((0.7 - distance) / 0.45, 0, 1);
        shots[i]();
        stage.end();
      });
    },
    dispose() {
      scene.background = old;
      stages.forEach((s) => s.dispose());
      labels.forEach(({ material }) => {
        material.map!.dispose();
        material.dispose();
      });
      labels.clear();
      for (const geometry of [cube, plane, sphere, ring]) geometry.dispose();
    },
  };
};

export const foundation03Cinema: CinemaTourSpec = {
  id: 'foundations-f03',
  track: 13,
  title: 'Logits, Prediction Error & Cross-Entropy',
  duration,
  audio: { voiceover: '/audio/f03-vo.mp3', music: '/audio/f03-score.mp3', musicVolume: 0.16 },
  beats,
  rail,
  mount,
  glossary: {
    logits: 'The raw scores for possible next tokens, before conversion to probabilities.',
    softmax: 'Exponentiate each score and divide by the sum of all the resulting weights.',
    loss: 'A single number measuring prediction error that guides training.',
    'cross-entropy':
      'For one true token, the negative natural logarithm of its predicted probability.',
    token: 'A unit of text, such as a word or part of a word.',
    SRAM: 'Small, fast working memory on the GPU chip.',
  },
};
