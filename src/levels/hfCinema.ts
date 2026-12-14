import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/jetbrains-mono';
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  CylinderGeometry,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  type Material,
  type Scene,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { createPalette } from '../engine/materials';
import { batches } from '../engine/batches';
import { CameraRail, type CameraKey } from '../engine/cameraRail';
import type { CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

const sans = "'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
const mono = "'JetBrains Mono Variable', ui-monospace, monospace";

// Scribe word starts in milliseconds. The first frame precedes the first syllable.
type Cue = [ms: number, caption: string, headline: string, detail: string];
const script: Cue[][] = [
  [
    [227, 'Some AI models use only a small slice', 'Sparse models', 'Only some weights fire'],
    [
      2707,
      'of their learned numbers, called weights:',
      'Learned numbers',
      'Each number is a weight',
    ],
    [4987, 'sparse models.', 'Sparse models', 'Most weights stay idle'],
    [6267, 'Qwen3-4B fires every weight instead:', 'Qwen3-4B', 'One H200 training chip'],
    [9787, 'a dense model.', 'Dense computation', 'Every weight fires'],
    [
      11067,
      'All four billion weights fit in eight gigabytes,',
      '4 billion weights',
      '~8 GiB at 16 bits each',
    ],
    [14027, 'so Halo already pushes the H200 AI chip', '8 of 141 GiB', 'Under 6% of memory'],
    [16827, 'near full speed:', 'Near full speed', 'Dense matrix engines'],
    [
      18267,
      'sixteen thousand forty-five point one',
      '16,045.1 tok/s/GPU',
      'Baseline training speed',
    ],
    [20507, 'word-pieces, or tokens, per second.', '16,045.1 tok/s/GPU', 'Word pieces per second'],
  ],
  [
    [23267, 'The catch hides at the top.', 'The last layer', '141 GiB memory ceiling'],
    [
      25027,
      'To guess each next word, the model scores its entire',
      'Predict the next word',
      'One score per possible choice',
    ],
    [
      28107,
      'one hundred fifty-one thousand, nine hundred thirty-six word dictionary.',
      '151,936 choices',
      'Columns in the dictionary',
    ],
    [
      31947,
      'Across a thirty-two thousand seven hundred sixty-eight token,',
      '32,768 × 151,936',
      'One row per token',
    ],
    [34987, 'book-length document, that creates', 'A book in one pass', '32,768 rows of scores'],
    [36880, 'nearly five billion raw scores at once:', '4.98 billion scores', '32,768 × 151,936'],
    [39547, 'a giant grid called logits.', 'Logits', 'Raw next-word scores'],
    [41707, 'It smashes through the chip’s', 'The memory spike', 'Scores plus training data'],
    [
      43067,
      'one hundred forty-one gigabyte memory ceiling,',
      'Over 141 GiB',
      'H200 main memory limit',
    ],
    [45387, 'crashing out of memory.', 'Out of memory', '32K training run halted'],
  ],
  [
    [
      46907,
      'First, we cut wasted trips inside the layers below.',
      'Inside a layer',
      'Where temporary results go',
    ],
    [
      50227,
      'Normally, each step ships temporary math',
      'Three round trips',
      'Attention, position, filtering',
    ],
    [52667, 'out to slow main memory, called HBM.', 'Slow main memory', 'HBM stores each result'],
    [55267, 'Instead, we fuse attention,', 'Fused attention', 'Query, key and value (QKV)'],
    [57067, 'word-position tracking called RoPE,', 'RoPE', 'Rotation tracks word position'],
    [58987, 'and signal-filtering called SwiGLU', 'SwiGLU', 'A gate filters the signal'],
    [
      60987,
      'inside fast on-chip workspace memory, called SRAM.',
      'On-chip workspace',
      'Fast local memory (SRAM)',
    ],
    [
      64707,
      'We also fuse the row-balancing step, called RMSNorm,',
      'RMSNorm',
      'Balance each row in one pass',
    ],
    [
      68147,
      'and bundle sixteen-bit weight-learning updates,',
      'Weight updates',
      'Group the 16-bit operations',
    ],
    [70627, 'called BF16 AdamW,', 'BF16 AdamW', 'One bundle of weight updates'],
    [72747, 'into fewer launches.', '1.607× faster', '1,024 tokens in one document'],
  ],
  [
    [
      74588,
      'Next, we break up that giant word-score wall.',
      'Split the score grid',
      'Small dictionary tiles',
    ],
    [
      77948,
      'Instead of storing the full logit grid in HBM,',
      'No full grid in memory',
      'Keep only the running total',
    ],
    [
      80935,
      'we skip ignored prompt tokens that need no grading.',
      'Skip the prompt',
      'Only answers need grading',
    ],
    [
      83868,
      'From there, tiny dictionary tiles stream on-chip',
      'Stream small tiles',
      'One dictionary slice at a time',
    ],
    [86748, 'to score how wrong each guess was:', 'Measure the error', 'Update a running total'],
    [89188, 'chunked cross-entropy,', 'Chunked cross-entropy', 'Skip empty tiles safely'],
    [
      90561,
      'so that multi-gigabyte memory spike never forms.',
      'No memory spike',
      'Discard each tile after use',
    ],
  ],
  [
    [
      93668,
      'With memory cleared, raw math speed is the only limit left.',
      'The new limit',
      'Matrix calculation speed',
    ],
    [
      97468,
      'Once a batch tops four thousand ninety-six tokens,',
      '4,096 tokens',
      'Automatic 8-bit threshold',
    ],
    [
      100108,
      'we shrink each number from sixteen bits to eight.',
      '16 bits → 8 bits',
      'BF16 to FP8',
    ],
    [102948, 'That halves memory traffic', 'Half the traffic', 'Two numbers in the same space'],
    [
      104308,
      'and doubles speed on the chip’s matrix engines,',
      '2× matrix speed',
      'SM90 Tensor Cores',
    ],
    [106708, 'called Tensor Cores,', '24,266.3 tok/s/GPU', '12 × 2,048 tokens  ·  1.150×'],
    [
      107828,
      'while a per-row volume knob protects accuracy:',
      'One dial per row',
      'Adjust the range for accuracy',
    ],
    [110708, 'rowwise FP8.', 'Rowwise FP8', '8-bit math by default'],
  ],
  [
    [
      112488,
      'Normally, saving memory means redoing past math:',
      'Redo past math?',
      'Save space by computing twice',
    ],
    [115668, 'gradient checkpointing.', 'Gradient checkpointing', 'Repeat earlier calculations'],
    [116988, 'Because this test bans recomputing,', 'Test rule', 'No repeated calculations'],
    [
      118988,
      'our checkpoint tool, TapeSAC, stays off.',
      'TapeSAC stays off',
      'Reuse the original results',
    ],
    [121868, 'Instead, chunked cross-entropy,', 'Three savings', 'Score in small tiles'],
    [123708, 'fused layers, and rowwise FP8', 'Three savings', 'Fuse layers and use 8-bit math'],
    [125948, 'free thirty-three gigabytes', '32.9 GiB saved', '134.2 → 101.3 GiB peak'],
    [127468, 'with zero rework.', '0% rework', '39.7 GiB left free'],
  ],
  [
    [129028, 'That’s why one H200 hits', 'One H200', 'Nine shared workloads'],
    [
      130828,
      'eighteen thousand five hundred seventy-seven point four',
      '18,577.4 tok/s/GPU',
      'Up from 16,045.1',
    ],
    [133548, 'tokens per second,', '18,577.4 tok/s/GPU', 'Geometric mean'],
    [
      134748,
      'a one point one five eight times average speedup,',
      '1.158× faster',
      'Geomean  ·  +15.78%',
    ],
    [
      137308,
      'rescues the book-length thirty-two-thousand-token run',
      '32K rescued',
      '32,768 tokens  ·  11,051.6 tok/s/GPU',
    ],
    [
      140028,
      'at one hundred twenty-seven point four gigabytes,',
      '127.4 of 141 GiB',
      '32K fits in main memory',
    ],
    [142388, 'and passes seven out of seven', '7/7 PASS', '398/398 weight groups updated'],
    [144028, 'accuracy parity checks.', '7/7 PASS', '1.158× faster  ·  32K at 127.4 GiB'],
  ],
];
const chapters = [
  [
    'Every weight fires',
    'A sparse model uses just some of its learned [weights]. Qwen3-4B uses all four billion. They occupy under 6% of one H200, yet the math engines already run near capacity.',
  ],
  [
    'The word-score wall',
    'For each of 32,768 positions the model scores 151,936 choices. Storing all those [logits] alongside the rest of training exhausts 141 GiB.',
  ],
  [
    'A shorter path',
    'Combine operations inside [SRAM] instead of sending each intermediate result to main memory. A single 1,024-token document goes from 7,815.6 to 12,563.1 tokens per second.',
  ],
  [
    'Grade in pieces',
    'Skip the prompt. For the answer, [cross-entropy] needs a running total and the correct score, not a permanent table of every choice.',
  ],
  [
    'Eight bits per number',
    'A separate scale for each row protects precision. Above 4,096 tokens, [FP8] halves traffic and doubles the matrix engines’ arithmetic rate.',
  ],
  [
    'No repeated work',
    'The test forbids [checkpointing]. Even so, the three changes cut peak memory from 134.2 to 101.3 GiB for batches of 24,576 tokens.',
  ],
  [
    'The result',
    'Across nine shared workloads the [geomean] rises from 16,045.1 to 18,577.4 tokens per second per GPU. The separate book-length run now fits, and all seven accuracy checks pass.',
  ],
];
const beats: CinemaTourSpec['beats'] = script.map((lines, i) => {
  const start = i ? lines[0][0] / 1000 : 0;
  return {
    start,
    title: chapters[i][0],
    paragraph: chapters[i][1],
    dark: true,
    captions: lines.map(([ms, text]) => [ms / 1000 - start, text]),
  };
});
const keys: CameraKey[] = [
  [0, -12, 10, 32],
  [23267, -9, 7, 32],
  [46907, -7, 6, 32],
  [74588, -5, 5, 32],
  [93668, -3, 4.6, 32],
  [112488, -2, 4, 32],
  [129028, -1, 3.6, 32],
  [142388, 0, 3.3, 32],
].map(([ms, x, y, z]) => ({
  t: ms / 1000,
  position: [x, y, z],
  lookAt: [0, 0, 0],
  fov: 23,
}));
const rail = new CameraRail(keys);
export const hfCinema: CinemaTourSpec = {
  id: 'opt-hf',
  track: 5,
  title: 'Qwen3-4B Dense',
  duration: 146.0,
  audio: {
    voiceover: '/audio/opt-hf-vo.mp3',
    music: '/audio/hf-score.mp3',
    musicVolume: 0.16,
  },
  beats,
  rail,
  glossary: {
    weights: 'Numbers the model adjusts as it learns.',
    logits: 'Scores before conversion to probabilities.',
    SRAM: 'Fast working memory on the chip.',
    'cross-entropy': 'A penalty for assigning low probability to the correct answer.',
    FP8: 'Floating-point numbers stored in eight bits.',
    checkpointing: 'Discarding intermediate results and computing them again later.',
    geomean: 'The ninth root of the product of the nine workload ratios.',
  },
  mount,
};

const pi = Math.PI;
function ease(t: number, a: number, b: number) {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
// In sweep order. The 32K rescue has no finite baseline ratio.
const workloads = [
  '1K × 1',
  '1K × 16',
  '2K × 1',
  '2K × 12',
  '4K × 1',
  '4K × 6',
  '8K × 1',
  '8K × 3',
  '16K × 1',
];
const ratios = [1.607, 1.14, 1.128, 1.15, 1.062, 1.126, 1.091, 1.114, 1.083];
const checks = [
  'Valid loss',
  'Same batches',
  'Step order',
  'Data match',
  'First loss',
  'Loss range',
  'Mean loss',
];
const colors = ['#ffb458', '#ff795b', '#82c7ff', '#52efbc', '#88b8ff', '#65e6cd', '#66f1bf'];
function mount(scene: Scene, m: ReturnType<typeof createPalette>) {
  const previous = scene.background;
  scene.background = new Color('#0e1013');
  const hardware = batches(),
    notes = batches();
  const keyLight = new DirectionalLight(0xc7dbff, 1.25);
  keyLight.position.set(6, 9, 15);
  scene.add(keyLight, hardware.root, notes.root);
  const p = hardware.put,
    box = new BoxGeometry(),
    round = new RoundedBoxGeometry(1, 1, 1, 2, 0.09),
    disk = new CylinderGeometry(1, 1, 1, 48),
    ring = new TorusGeometry(1, 0.047, 10, 64),
    lens = new SphereGeometry(1, 24, 16),
    plane = new PlaneGeometry();
  const emit = (color: string) => {
    const mat = new MeshStandardMaterial({
      color,
      metalness: 0.44,
      roughness: 0.3,
      emissive: color,
      emissiveIntensity: 1.64,
    });
    // StageHost reads zero HDR alpha as optical bloom coverage, independent of albedo.
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a = 0.0;',
      );
    };
    return mat;
  };
  const amber = emit('#e89a3c'),
    red = emit('#d94126'),
    jade = emit('#1fa876'),
    blue = emit('#3b82f6'),
    ice = emit('#79caff');
  jade.emissiveIntensity = 2.65;
  const floor = new MeshBasicMaterial();
  floor.color = scene.background;
  function labelCanvas() {
    if (typeof document === 'undefined') return { ctx: null, map: null };
    const canvas = document.createElement('canvas');
    canvas.width = 3072 * 2;
    canvas.height = 512 * 2;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(2, 2);
      ctx.shadowColor = 'rgba(8, 10, 16, 0.78)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    map.generateMipmaps = true;
    map.minFilter = LinearMipmapLinearFilter;
    return { ctx, map };
  }
  const { ctx, map: texture } = labelCanvas();
  const ink = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const banner = new PlaneGeometry(),
    legend = new PlaneGeometry();
  for (const [g, v] of [
    [banner, 0.5],
    [legend, 0],
  ] as const) {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, v + 0.5 * uv.getY(i));
  }
  // One static atlas for the nine measured bars and the separate memory column.
  const { ctx: brush, map: atlas } = labelCanvas();
  function paintChart() {
    if (!brush || !atlas) return;
    brush.clearRect(0, 0, 3072, 512);
    brush.textAlign = 'center';
    for (let j = 0; j < 10; j++) {
      const x = (j + 0.5) * 307.2;
      brush.fillStyle = 'rgba(10, 12, 18, 0.68)';
      brush.beginPath();
      brush.roundRect(x - 151, 14, 302, 228, 36);
      brush.fill();
      brush.fillStyle = '#f2f4f7';
      brush.font = '600 79px ' + mono;
      if ('letterSpacing' in brush) brush.letterSpacing = '0.025em';
      brush.fillText(j === 9 ? '141 GiB' : ratios[j].toFixed(3) + '×', x, 112, 282);
      brush.font = '500 72px ' + mono;
      if ('letterSpacing' in brush) brush.letterSpacing = '0.025em';
      brush.fillStyle = '#b6c7db';
      brush.fillText(j === 9 ? '32K' : workloads[j], x, 215, 282);
    }
    atlas.needsUpdate = true;
  }
  paintChart();
  const etch = new MeshBasicMaterial({
    map: atlas,
    transparent: true,
    depthWrite: false,
  });
  const tags = Array.from({ length: 10 }, (_, i) => {
    const tag = new PlaneGeometry(),
      uv = tag.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, (i + uv.getX(j)) / 10, 0.5 + 0.5 * uv.getY(j));
    return tag;
  });
  const fade = new MeshBasicMaterial({
    color: '#0e1013',
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  let last = '';
  if (ctx && document.fonts) {
    Promise.allSettled([
      document.fonts.load('600 124px ' + sans),
      document.fonts.load('600 79px ' + mono),
    ]).then(() => {
      last = '';
      paintChart();
    });
  }
  function titles(t: number, i: number, labels: string[]) {
    const cue = script[i].reduce((a, b) => (t >= b[0] ? b : a));
    const key = cue[0] + labels.join('|');
    if (ctx && texture && key !== last) {
      last = key;
      ctx.clearRect(0, 0, 3072, 512);
      function write(
        text: string,
        x: number,
        y: number,
        size: number,
        width: number,
        align: CanvasTextAlign,
        color: string,
      ) {
        if (!ctx) return;
        const family = /[0-9×→±−]/.test(text) ? mono : sans;
        ctx.font = '600 ' + size + 'px ' + family;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0.025em';
        if (align === 'center') {
          const w = Math.min(width, ctx.measureText(text).width) + 24;
          ctx.fillStyle = 'rgba(10, 12, 18, 0.68)';
          ctx.beginPath();
          ctx.roundRect(x - w / 2, y - size, w, size * 1.45, size * 0.7);
          ctx.fill();
        }
        ctx.textAlign = align;
        ctx.fillStyle = color;
        ctx.fillText(text, x, y, width);
      }
      write(
        '05    /    QWEN3-4B      +      ' + chapters[i][0].toUpperCase(),
        20,
        61,
        42,
        2200,
        'left',
        colors[i],
      );
      write(cue[2], 16, 210, 124, 1770, 'left', '#f2f4f7');
      write(cue[3], 3052, 203, 58, 1190, 'right', '#c6d2df');
      // Optical centers of the bays, expressed in fractions of the title-safe strip.
      const anchors = [
        labels.length === 2 ? [0.24, 0.76] : [0.27, 0.69, 0.88],
        [0.42, 0.83],
        labels.length === 1 ? [0.5] : t < 57067 ? [0.16, 0.5, 0.84] : [0.33, 0.53, 0.72],
        t < 80935 ? [0.42, 0.83] : [0.18, 0.58, 0.87],
        [0.15, 0.5, 0.84],
        [0.2, 0.51, 0.82],
        labels.length === 7
          ? [0.124, 0.25, 0.375, 0.5, 0.625, 0.75, 0.876]
          : labels.length === 1
            ? [0.5]
            : [0.43, 0.85],
      ][i];
      labels.forEach((l, j) => {
        const x = 3072 * anchors[j];
        const span =
          3072 *
          Math.min(
            2 * anchors[j],
            2 * (1 - anchors[j]),
            (anchors[j + 1] ?? 2) - anchors[j],
            anchors[j] - (anchors[j - 1] ?? -1),
          );
        ctx.fillStyle = colors[i];
        ctx.fillRect(x - 25, 308, 50, 5);
        write(l, x, 392, labels.length > 5 ? 46 : 55, span - 26, 'center', '#dae4ed');
      });
      texture.needsUpdate = true;
    }
    const eye = rail.position(t / 1000);
    notes.root.position.copy(eye).multiplyScalar(0.5);
    notes.root.lookAt(eye);
    notes.root.scale.setScalar((eye.length() * Math.tan((23 * pi) / 360)) / 100);
    notes.begin();
    ink.opacity = ease(t, 227, 747);
    fade.opacity = ease(t, 145468, 146000);
    notes.put(banner, ink, 0, 32.5 - 0.7 * (1 - ease(t, cue[0], cue[0] + 260)), 0, 136, 136 / 12);
    notes.put(legend, ink, 0, -28.9, 0, 136, 136 / 12);
    if (fade.opacity) notes.put(plane, fade, 0, 0, 1, 200, 120);
    notes.end();
  }
  const slab = (
    mat: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d = 0.12,
    angle = 0,
  ) => p(box, mat, x, y, z, w, h, d, 0, 0, angle);
  function wheel(mat: Material, x: number, y: number, z: number, r: number, d = 0.12) {
    p(disk, mat, x, y, z, r, d, r, pi / 2);
  }
  function dial(x: number, y: number, r: number, angle: number, brass: boolean) {
    wheel(m.obsidian, x, y, 0.41, r * 1.19, 0.32);
    wheel(m.silver, x, y, 0.6, r, 0.13);
    wheel(brass ? m.brass : m.steel, x, y, 0.75, r * 0.83, 0.26);
    for (let k = -12; k <= 12; k++) {
      const a = k * 0.2;
      slab(
        k % 4 ? m.aluminum : m.pearl,
        x + 0.93 * r * Math.sin(a),
        y + 0.93 * r * Math.cos(a),
        0.69,
        0.025,
        r * (k % 4 ? 0.08 : 0.14),
        0.03,
        -a,
      );
    }
    slab(
      brass ? m.obsidian : amber,
      x + 0.45 * r * Math.sin(angle),
      y + 0.45 * r * Math.cos(angle),
      0.89,
      r * 0.09,
      r * 0.57,
      0.045,
      -angle,
    );
  }
  function gauge(x: number, fraction: number, mat: Material) {
    p(round, m.aluminum, x, 0, 0.21, 1.53, 5.1, 0.25);
    slab(m.obsidian, x, 0, 0.35, 1.39, 4.93);
    const h = 4.65 * fraction;
    if (h) slab(mat, x - 0.16, -2.325 + h / 2, 0.5, 0.83, h, 0.22);
    for (let j = 0; j <= 20; j++)
      slab(
        j % 5 ? m.aluminum : m.pearl,
        x + 0.45,
        2.325 - j * 0.2325,
        0.45,
        j % 5 ? 0.16 : 0.34,
        0.025,
        0.04,
      );
    slab(m.glass, x - 0.16, 0, 0.65, 0.89, 4.7, 0.035);
  }
  function wall(t: number) {
    const dense = ease(t, 7867, 9947),
      fit = ease(t, 11067, 12587),
      speed = ease(t, 15067, 17387);
    for (let k = 0; k < 132; k++) {
      const col = k % 12,
        row = Math.floor(k / 12);
      const x = (col - 5.5) * (1.14 - 0.29 * fit) - 1.8 * fit,
        y = (row - 5) * 0.445;
      const active = (k * 47) % 131 < 39 + 93 * dense;
      const pulse = 0.5 + 0.5 * Math.sin((t - 227) * 0.005 - col * 0.57 - row * 0.42);
      p(round, m.steel, x, y, 0.31, 0.99 - 0.22 * fit + 0.04 * dense, 0.406, 0.43);
      slab(
        active ? amber : m.aluminum,
        x,
        y,
        0.54,
        (0.77 - 0.2 * fit) * (0.82 + 0.18 * pulse),
        0.135 + 0.075 * speed,
        0.044,
      );
      if (active) slab(m.brass, x, y - 0.14, 0.54, 0.59 - 0.18 * fit, 0.023, 0.015);
    }
    if (t >= 12187) {
      gauge(6.1, (8 / 141) * ease(t, 12587, 13227), ice);
      dial(4.3, 0, 0.74 * ease(fit, 0.8, 1), -2 + 4 * speed, false);
    }
    return t < 12187
      ? ['132 processor blocks', 'Amber  /  active weights']
      : ['Tensor Cores  /  math engines', 'Compute load', 'Weights  /  8 GiB'];
  }
  function scores(t: number, split = false) {
    const spread = split ? 1 : ease(t, 25027, 30747),
      stack = split ? 1 : ease(t, 31947, 36267);
    const breach = split ? 0 : ease(t, 41867, 42427);
    const cool = !split && t >= 45387;
    const grid = split ? ease(t, 75508, 77228) : 0;
    const dissolve = split ? ease(t, 77948, 80108) : 0;
    const w = 1 + 10 * spread,
      h = 0.23 + 3.52 * stack + 0.98 * breach;
    const cap = 1.83;
    const tint = cool ? m.aluminum : red;
    gauge(6.35, (0.18 + 0.65 * stack + 0.17 * breach) * (1 - 0.85 * dissolve), breach ? tint : ice);
    for (let j = -6; j <= 6; j++) {
      const s = Math.sign(j),
        a = breach * (0.22 * Math.sin(j * 7) + 0.13);
      p(
        box,
        m.glass,
        -0.9 + j * 0.94,
        cap + breach * (0.59 - 0.09 * Math.abs(j)),
        0.91,
        0.94,
        0.15,
        1.75,
        a,
        0,
        s * a,
      );
      slab(
        breach ? tint : ice,
        -0.9 + j * 0.94,
        cap + breach * (0.59 - 0.09 * Math.abs(j)),
        1.8,
        0.94,
        0.045,
        0.04,
        s * a,
      );
    }
    if (breach) {
      for (let j = 0; j < 13; j++) {
        const a = (2 * pi * j) / 13,
          reach = breach * (0.64 + 0.28 * Math.cos(11 * j));
        let x = -0.9,
          y = 2.14;
        for (let n = 1; n <= 4; n++) {
          const dx = reach * 0.94 * Math.cos(a + 0.18 * Math.sin(n * 5 + j)),
            dy = reach * 0.27 * Math.sin(a + 0.48 * Math.cos(n * 7 + j));
          slab(
            cool ? m.aluminum : m.pearl,
            x + dx / 2,
            y + dy / 2,
            1.93,
            Math.hypot(dx, dy),
            0.022,
            0.025,
            Math.atan2(dy, dx),
          );
          x += dx;
          y += dy;
        }
      }
    }
    const rows = 12,
      cols = 24;
    for (let j = 0; j < rows; j++)
      for (let k = 0; k < cols; k++) {
        const u = (k + 0.5) / cols - 0.5,
          v = (j + 0.5) / rows;
        const x = -0.9 + u * (w + grid * 0.85),
          y = -2.15 + v * (h + grid * 0.37);
        const size =
          1 - ease(dissolve, 0.24 * (u + 0.5) + 0.2 * v, 0.55 + 0.24 * (u + 0.5) + 0.2 * v);
        if (size) {
          slab(
            cool ? m.steel : m.redGlass,
            x,
            y,
            0.79,
            (w / cols) * 0.96 * size,
            (h / rows) * 0.94 * size,
            1.1,
          );
          slab(tint, x, y, 1.36, (w / cols) * 0.81 * size, (h / rows) * 0.09 * size, 0.025);
        }
      }
    if (split && dissolve) {
      for (let j = 0; j <= rows; j++)
        slab(m.aluminum, -0.9, -2.15 + (j * (h + 0.37)) / rows, 0.21, w + 0.85, 0.015, 0.02);
      for (let j = 0; j <= cols; j++)
        slab(m.aluminum, -0.9 + (j / cols - 0.5) * (w + 0.85), -0.09, 0.21, 0.015, h + 0.37, 0.02);
    }
    return ['Next-word scores', 'Main memory  /  141 GiB limit'];
  }
  function conduit(t: number) {
    const fuse = ease(t, 55267, 56467),
      filter = ease(t, 59147, 60987),
      balance = ease(t, 65627, 67067),
      bundle = ease(t, 68267, 71707);
    for (const s of [-1, 1]) {
      // The local bay expands under the conduit as the remote bank retracts.
      const z = s === 1 ? -fuse : 0;
      p(round, m.steel, s * 5.65, 0, 0.35 + z, 2.45, 4.58, 0.58);
      for (let j = -4; j <= 4; j++)
        slab(
          s === 1 && fuse < 1 ? amber : m.aluminum,
          s * 5.65,
          j * 0.443,
          0.69 + z,
          1.92,
          0.13,
          0.08,
        );
    }
    if (fuse) {
      p(round, m.steel, -5.45 + 5.48 * fuse, 0, 0.19, 2.34 + 11.4 * fuse, 4.58, 0.22);
      for (let j = -4; j <= 4; j++) slab(m.aluminum, 5.64, j * 0.443, 0.35, 1.92, 0.056, 0.04);
    }
    for (let lane = -1; lane <= 1; lane++) {
      const y = lane * (1.42 - 1.14 * fuse);
      slab(m.aluminum, 0, y, 0.45, 9, 0.19, 0.18);
      slab(fuse ? blue : m.brass, 0, y, 0.6, 9, 0.082, 0.065);
      const u = 0.5 - 0.5 * Math.cos(Math.max(t - 50227, 0) * 0.0028 * (1 + lane * 0.17));
      if (fuse < 1) p(round, amber, (u - 0.5) * 8.3, y, 0.8, 0.95 * (1 - fuse), 0.51, 0.46);
      if (fuse) {
        for (let j = 0; j < 11; j++) {
          const phase = ((t - 55267) * 0.00043 + j / 11) % 1,
            x = (phase - 0.5) * 9;
          const wave = Math.sin(phase * pi * 4 - t * 0.004) * filter;
          slab(
            lane ? ice : blue,
            x,
            y + 0.25 * lane * wave,
            0.84,
            (0.37 + 0.42 * bundle) * fuse,
            0.13,
            0.13,
          );
        }
      }
    }
    const position = ease(t, 57067, 58427);
    if (fuse) {
      if (position)
        for (let j = 0; j < 6; j++) {
          const x = -3.25 + j * 0.46,
            a = Math.max(0, t - 57067) * 0.002 + j * 0.66;
          p(ring, m.brass, x, 0, 0.9, position, position, position, 0, 1.2, a);
          p(
            lens,
            amber,
            x + 0.34 * position * Math.cos(a),
            position * Math.sin(a),
            0.9 + 0.92 * position * Math.cos(a),
            0.084 * position,
            0.084 * position,
            0.084 * position,
          );
        }
      if (filter)
        for (let j = -1; j <= 1; j += 2) {
          const gap = 1.57 - filter * (0.81 + 0.12 * Math.sin(t * 0.006));
          p(round, m.silver, 0.62, j * gap, 0.92, 0.44, filter * 0.83, 0.91);
        }
      if (balance)
        for (let j = 0; j < 3; j++)
          p(ring, m.silver, 2.46 + j * 0.31, 0, 0.92, balance, balance, balance, 0, 1.23);
      if (bundle)
        for (let j = 0; j < 24; j++)
          slab(jade, (j - 11.5) * 0.35, -1.77, 0.63, 0.12 + 0.22 * bundle, 0.25 * bundle, 0.25);
    }
    return t < 57067
      ? [
          'On-chip workspace  /  SRAM',
          t < 55267 ? 'Temporary results' : 'QKV streams',
          t < 55267 ? 'Main memory  /  HBM' : 'Local results',
        ]
      : t >= 72747
        ? ['1,024 tokens  ·  7,815.6 → 12,563.1 tok/s/GPU']
        : [
            'Position rings',
            t >= 59147 ? 'Signal gate' : 'QKV streams',
            t >= 65627 ? 'Row balance' : 'Fast SRAM',
          ];
  }
  function tiles(t: number) {
    const skip = ease(t, 81068, 82228),
      flow = ease(t, 84588, 85868),
      sum = ease(t, 86908, 89188);
    slab(m.silver, -4.7, 0.7, 0.28, 4, 0.12);
    slab(m.aluminum, -2.85, -0.5, 0.28, 2.98, 0.16, 0.19, -0.92);
    for (let j = 0; j < 12; j++) {
      const u = ((t - 80935) * 0.00026 + j / 12) % 1;
      const ignore = j % 3 === 0;
      const y = 0.93 - (ignore ? skip * 3.02 * ease(u, 0.55, 1) : 0);
      p(round, ignore ? m.idle : jade, -6.65 + 4.8 * u, y, 0.51, 0.29, 0.39, 0.37);
    }
    p(round, m.steel, 1.98, 0.05, 0.19, 7.24, 3.42, 0.26);
    for (let j = 0; j < 17; j++) {
      const u = ((t - 83868) * 0.00032 + j / 17 + 1) % 1,
        x = -1.58 + 6.66 * u;
      const size = flow * (1 - ease(u, 0.79, 1)) * ease(u, 0, 0.06);
      if (size)
        for (let k = -2; k <= 2; k++)
          slab(jade, x, 0.35 * k, 0.62, 0.235 * size, 0.22 * size, 0.33);
    }
    for (const x of [-1.64, 4.56]) {
      p(round, m.silver, x, 0, 0.69, 0.23, 2.71, 0.84);
      slab(flow ? jade : m.idle, x, 0, 1.14, 0.08, 2.28);
    }
    gauge(6.33, 0.08 + 0.46 * sum, jade);
    return ['Skip prompts  /  −100', 'Dictionary tiles  /  SRAM', 'Running error'];
  }
  function toggle(x: number, y: number, on: number) {
    p(round, m.silver, x, y, 0.36, 2.5, 1.13, 0.37);
    p(round, m.obsidian, x, y, 0.58, 2.32, 0.96, 0.14);
    slab(on ? jade : m.aluminum, x, y, 0.71, 1.7, 0.27);
    wheel(m.ceramic, x + 1.27 * (on - 0.5), y, 0.87, 0.413, 0.33);
  }
  function turbines(t: number) {
    const gate = ease(t, 98348, 99628),
      half = ease(t, 100228, 102388),
      fast = ease(t, 104468, 105708),
      tune = ease(t, 108108, 109788);
    const dt = Math.max(0, t - 104468),
      u = Math.min(1, dt / 1240);
    const spin = 0.00125 * (t - 93668 + 1240 * (u ** 3 - 0.5 * u ** 4) + Math.max(0, dt - 1240));
    const light = fast > 0.5 ? blue : amber;
    toggle(5.68, 1.47, gate);
    p(round, m.steel, 5.68, -0.68, 0.33, 2.64, 2.69, 0.5);
    for (let j = -3; j <= 3; j++) {
      const x = 5.6 + j * 0.333;
      slab(half === 1 ? blue : amber, x, -0.68, 0.68, 0.19 - 0.11 * half, 1.87);
      if (half) slab(m.silver, x + 0.14, -0.68, 0.69, 0.082 * half, 1.87);
    }
    for (let row = -1; row <= 1; row++) {
      const y = row * 1.72;
      dial(-6, y, 0.684, -1.7 + tune * (2.4 + row * 0.92 + 0.095 * Math.sin(t * 0.004)), true);
      for (let col = 0; col < 5; col++) {
        const x = -4 + col * 1.79;
        wheel(m.silver, x, y, 0.4, 0.827, 0.43);
        wheel(m.obsidian, x, y, 0.64, 0.774);
        for (let j = 0; j < 12; j++) {
          const a = spin + (pi * j) / 6 + 0.16 * col;
          slab(
            light,
            x + 0.477 * Math.cos(a),
            y + 0.477 * Math.sin(a),
            0.79,
            0.49,
            0.162 - 0.077 * half,
            0.15,
            a + 0.36,
          );
        }
        wheel(m.aluminum, x, y, 0.889, 0.242, 0.19);
        wheel(m.brass, x, y, 1, 0.143);
      }
    }
    return [
      'Row scale dials',
      'SM90  /  Tensor Cores',
      gate ? 'FP8 on  /  reusable tray' : '16-bit numbers  /  BF16',
    ];
  }
  function saved(t: number) {
    const saved = ease(t, 125948, 127468);
    p(round, m.steel, -4.96, 0, 0.22, 3.85, 4.55, 0.28);
    toggle(-4.96, 0.32, 0);
    for (let j = -5; j <= 5; j++) slab(m.aluminum, -4.96 + j * 0.2, -1.13, 0.45, 0.093, 0.61);
    for (const [i, ms] of [122468, 123708, 124668].entries()) {
      const y = (1 - i) * 1.53,
        a = ease(t, ms, [123708, 124508, 125228][i]);
      slab(m.steel, 0.1, y, 0.36, 5, 0.78, 0.41);
      for (let j = 0; j < 15; j++)
        slab(
          j < 15 * a ? [jade, ice, blue][i] : m.aluminum,
          -2.06 + j * 0.31,
          y,
          0.64,
          0.23,
          0.42,
          0.13,
        );
      slab(
        a ? [jade, ice, blue][i] : m.aluminum,
        3.54,
        y / 2,
        0.44,
        2.45,
        0.084,
        0.11,
        -Math.atan(y / 2),
      );
    }
    gauge(5.5, (134.2 - 32.9 * saved) / 141, jade);
    return ['TapeSAC  /  off', 'Scoring  ·  fusion  ·  FP8', 'Peak  /  24,576 tokens'];
  }
  function results(t: number) {
    const rise = ease(t, 130508, 133308),
      rescue = ease(t, 137308, 141628),
      pass = ease(t, 142508, 143308);
    const base = -1.63 + 0.96 * pass;
    etch.opacity = ease(t, 130828, 131708);
    if (!rescue) p(tags[9], etch, 6, 1.72, 0.91, 1.22, 1.02);
    slab(m.silver, -1, base, 0.72, 11.78, 0.048);
    ratios.forEach((r, j) => {
      const x = -6.21 + j * 1.29,
        h = 0.01 + rise * (r - 1) * (4.95 - 1.43 * pass);
      p(tags[j], etch, x, base + h + 0.56, 0.89, 1.15, 0.96);
      slab(m.aluminum, x, base + h / 2, 0.37, 0.93, h, 0.6);
      slab((j === 0 || j === 3) && t >= 134748 ? ice : jade, x, base + h, 0.38, 0.93, 0.091, 0.62);
    });
    slab(m.silver, 6, 2.28, 0.43, 1.89, 0.07);
    const h = (((2.28 - base) * 127.4) / 141) * rescue;
    if (rescue) slab(m.emerald, 6, base + h / 2, 0.45, 1.25, h, 0.64);
    slab(rescue ? jade : red, 6, base + h, 0.45, 1.25, 0.085, 0.66);
    if (pass)
      checks.forEach((_, j) => {
        const x = (j - 3) * 2.12,
          y = -2.08;
        wheel(m.aluminum, x, y, 0.45, 0.35 * pass);
        p(
          lens,
          ease(t, 143068, 143628) * 7 > j ? jade : m.obsidian,
          x,
          y,
          0.53,
          0.266 * pass,
          0.266 * pass,
          0.19 * pass,
        );
      });
    return t >= 143068
      ? checks
      : t >= 142388
        ? ['Seven accuracy checks']
        : ['Speed above baseline  /  9 workloads', '32K  /  memory used'];
  }
  const chassis = batches();
  scene.add(chassis.root);
  const c = chassis.put;
  c(plane, floor, 0, -4.9, 0, 300, 300, 1, -pi / 2);
  c(round, m.obsidian, 0, 0, -0.83, 15.9, 6.15, 1.45);
  c(round, m.aluminum, 0, 0, -0.295, 15.64, 5.91, 0.49);
  c(round, m.steel, 0, 0, -0.126, 15.48, 5.78, 0.25);
  c(round, m.obsidian, 0, 0, 0.01, 14.37, 5.41, 0.14);
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) {
      c(disk, m.silver, s * 7.43, q * 2.53, 0.055, 0.108, 0.1, 0.108, pi / 2);
      c(box, m.obsidian, s * 7.43, q * 2.53, 0.11, 0.133, 0.027, 0.02, 0, 0, q * 0.67);
    }
    for (let j = -22; j <= 22; j++)
      c(box, m.aluminum, s * 7.44, j * 0.095, 0.045, j % 5 ? 0.12 : 0.24, 0.023, 0.03);
  }
  chassis.end();
  const scenes = [
    wall,
    scores,
    conduit,
    (t: number) => scores(t, true),
    tiles,
    turbines,
    saved,
    results,
  ];
  const starts = beats.map((b) => Math.round(b.start * 1000));
  starts.splice(4, 0, 80935);
  const arrivals = [0, 24267, 47920, 75508, 81908, 94828, 113628, 130508];
  const exits = [22107, 45867, 73387, 80108, 92748, 111228, 128108];
  return {
    draw(seconds: number) {
      const t = seconds * 1000;
      const index = starts.reduce((n, ms, j) => (t >= ms ? j : n), 0);
      const entry = index ? ease(t, starts[index], arrivals[index]) : 1;
      const exit = index < exits.length ? ease(t, exits[index], starts[index + 1]) : 0;
      hardware.root.position.y = 0.44 * (1 - entry - exit);
      hardware.root.position.z = -2.1 * ((1 - entry) ** 2 + exit ** 2);
      hardware.begin();
      const labels = scenes[index](t);
      hardware.end();
      titles(t, index > 3 ? index - 1 : index, labels);
    },
    dispose() {
      keyLight.removeFromParent();
      scene.background = previous;
      for (const batch of [hardware, chassis, notes]) batch.dispose();
      for (const resource of [
        box,
        round,
        ring,
        disk,
        lens,
        plane,
        banner,
        legend,
        ink,
        texture,
        floor,
        amber,
        red,
        jade,
        blue,
        ice,
        ...tags,
        atlas,
        etch,
        fade,
      ])
        resource?.dispose();
    },
  };
}
