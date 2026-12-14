import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CubicBezierCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Shape,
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
import { DT, clamp, mulberry32 } from '../engine/physics';
import { pack } from './pipeline';

// Absolute Scribe word starts (seconds), including its joined tokens such as “stack—URLs”.
// Only chapter navigation snaps to a frame, in the pause just before the first word.
const beats: CinemaBeat[] = [];
const duration = 162.5;
function shot<K extends string>(
  title: string,
  paragraph: string,
  dark: boolean,
  script: Record<K, [time: number, caption?: string]>,
) {
  const entries = Object.entries(script) as [K, [number, string?]][];
  const start = beats.length ? (Math.floor(entries[0][1][0] / DT) - 1) * DT : 0;
  const captions: CinemaBeat['captions'] = [];
  const cues = {} as Record<K, number>;
  for (const [key, [t, line]] of entries) {
    cues[key] = t;
    if (line) captions.push([t - start, line]);
  }
  beats.push({ start, title, paragraph, dark, captions });
  return cues;
}

const file = shot(
  'Inside a Parquet file',
  'Each glass sheet holds one field from all the web pages. Find the green sheet in the middle. It holds the text we need from the [Parquet] file.',
  false,
  {
    intro: [0.098, 'Before a language model can train on'],
    pages: [2.018, '100,000 web pages,'],
    cpu: [4.018, 'our CPU has to read them off disk.'],
    read: [5.258],
    table: [6.818, 'Those pages live inside a compressed table'],
    compress: [7.938],
    stack: [8.898, 'that stores each field'],
    vertical: [10.058, 'in its own vertical stack—URLs,'],
    fields: [11.138],
    ids: [12.898, 'IDs, quality scores,'],
    quality: [13.618],
    buried: [14.778, 'and buried in the middle, the actual text.'],
    push: [14.978],
    text: [16.698],
    format: [17.498, 'That column-stacked file format is called Parquet.'],
    parquet: [19.538],
  },
);
const python = shot(
  'One core, fifteen waiting',
  'Each ball stands for a CPU core. Only the first one can pull the stack. The red gate represents the [GIL], the rule that makes the others wait.',
  false,
  {
    ready: [20.638, 'We have 16 CPU cores ready to work,'],
    cores: [21.138],
    work: [22.538],
    baseline: [23.378, 'yet Halo’s baseline takes 83.7 seconds—just'],
    timer: [24.818],
    just: [26.018],
    rate: [27.018, '1,767 rows per second.'],
    rows: [28.978],
    why: [30.498, 'Why?'],
    rule: [31.258, 'Because Python enforces a traffic rule'],
    gate: [32.618],
    impact: [32.898],
    single: [33.138, 'that lets only one core run Python code at a time,'],
    pull: [33.938],
    waiting: [36.218, 'leaving the other 15 cores frozen behind a gate.'],
    freeze: [37.698],
    name: [39.338, 'That single-lane traffic rule is'],
    lock: [41.138, 'Python’s Global Interpreter Lock, or GIL.'],
    gil: [43.218],
  },
);
const project = shot(
  'Column projection',
  'Watch the nine gray layers lift away. Choosing which columns to read before opening the data is called [column projection].',
  true,
  {
    all: [44.398, 'Worse, that lone core is unpacking'],
    unpack: [46.138],
    ten: [46.658, 'all 10 Parquet columns'],
    one: [48.258, 'even though training only uses one of them.'],
    only: [49.058],
    move: [50.471, 'So our first move is simple:'],
    slice: [52.098, 'slice away the nine unused metadata columns on disk'],
    nine: [52.898],
    metadata: [53.858],
    disk: [54.818],
    stream: [55.058, 'and stream only the text layer'],
    go: [55.298],
    name: [56.738, 'forward—called column projection.'],
    fan: [57.618],
  },
);
const vector = shot(
  '16-core AVX2 SIMD',
  'Now all sixteen cores can work. Compare the single red mark with the green scanner. With [AVX2 SIMD], each core checks a whole strip of text at once.',
  true,
  {
    next: [58.978, 'Next, we move tokenization out of Python'],
    out: [60.658],
    into: [61.458, 'into native C99'],
    native: [61.858],
    c99: [62.098],
    parallel: [63.018, 'so all 16 cores wake up at once.'],
    all: [63.218],
    wake: [64.338],
    instead: [65.538, 'Instead of checking text'],
    scalar: [66.658, 'one character at a time,'],
    wide: [68.098, 'each core uses a wide CPU instruction'],
    beam: [69.218],
    batch: [70.498, 'that scans 64 bytes'],
    scans: [70.658],
    scan: [71.058],
    tick: [71.978, 'in a single clock tick—AVX2 SIMD.'],
    clock: [72.658],
    avx: [73.178],
    simd: [74.578],
  },
);
const merge = shot(
  'Byte-Pair Encoding (BPE)',
  'Follow the letters through the three gates. [BPE] joins t and h, then adds e. The tokenizer assigns the finished piece “the” the number 279.',
  true,
  {
    numbers: [75.778, 'To turn words into numbers,'],
    pairs: [77.298, 'a tokenizer normally glues frequent letter pairs together'],
    glue: [78.458],
    steps: [80.258, 'step by step—t plus h becomes th,'],
    t: [80.658],
    plus: [81.658],
    h: [81.938],
    snap1: [82.178],
    th: [82.578],
    then: [83.458, 'then th plus e becomes the,'],
    add: [84.018],
    e: [84.338],
    snap2: [84.578],
    the: [85.058],
    finally: [85.645, 'and finally stamps out a token ID.'],
    stamp: [86.258],
    token: [87.018],
    id: [87.298],
    name: [88.178, 'That step-by-step merge rulebook is called'],
    repeat: [89.138],
    bpe: [90.338, 'Byte-Pair Encoding, or BPE.'],
    acronym: [91.698],
  },
);
const cache = shot(
  'L1/L2 token cache',
  'The brass [L1/L2 Cache] beside the core remembers common pieces. Each word crosses a single lookup table instead of going through every merge gate again.',
  true,
  {
    words: [92.818, 'Because common words like “the”, “and”, and “ing”'],
    the: [94.178],
    and: [94.658],
    ing: [95.378],
    repeat: [95.818, 'repeat millions of times,'],
    waste: [97.298, 'redoing those merges wastes billions of CPU cycles.'],
    cycles: [98.898],
    instead: [100.818, 'Instead, each core keeps a tiny'],
    core: [101.778],
    lookup: [102.898, 'nanosecond lookup table'],
    name: [104.258, 'right beside it—an L1 and L2 token piece'],
    beside: [104.538],
    l1: [105.458],
    l2: [106.178],
    skip: [107.618, 'cache—skipping BPE merges altogether'],
    lift: [110.098, 'and lifting tokenization 64.6 times.'],
    gain: [111.378],
    times: [112.658],
  },
);
const arrow = shot(
  'Zero-copy Arrow IPC',
  'Follow the glass read-head. C99 writes the token IDs once. With [Arrow IPC], Python can read those same values in place without building a second copy.',
  false,
  {
    done: [114.44, 'Once C99 finishes tokenizing,'],
    engine: [114.76],
    copy: [116.84, 'copying millions of token IDs'],
    back: [118.68, 'back into Python objects'],
    stall: [119.88, 'would stall the pipeline all over again.'],
    strike: [120.12],
    instead: [122.813, 'Instead, we write them straight into'],
    write: [123.24],
    flat: [124.493, 'a flat shared memory buffer'],
    shared: [124.68],
    both: [125.64, 'that both C99 and Python read directly'],
    python: [127.36],
    read: [127.64],
    without: [128.36, 'without copying, called Arrow IPC.'],
    ipc: [129.72],
  },
);
const fit = shot(
  'Best-Fit-Decreasing packing',
  'Both trays get the same documents. Red shows wasted space. [BFD] starts with the longest documents and puts each shorter one in the tightest gap it can fill.',
  true,
  {
    finally: [131.24, 'Finally, naive packing drops each document into fixed slots'],
    naive: [131.96],
    drop: [132.84],
    fixed: [134.04],
    pad: [134.8, 'and fills the leftovers with wasted red padding.'],
    fill: [135.04],
    red: [136.56],
    instead: [137.48, 'Instead, we sort documents longest-first'],
    sort: [138.56],
    longest: [139.24],
    join: [140.2, 'and interlock short ones'],
    interlock: [140.44],
    tight: [141.4, 'into the tightest gaps, called Best-Fit-Decreasing'],
    name: [143.12],
    result: [144.84, 'lifting data prep from 1,767 to 127,714 rows/s,'],
    speed: [152.36, 'a 72.255× speedup,'],
    gain: [152.52],
    from: [155.4, 'and cutting cold launch-to-exit from 83.7 to 27.1 s'],
    before: [157.24],
    after: [158.68],
    digest: [160.24, 'with bit-identical digests.'],
    identical: [160.48],
    end: [162.12],
  },
);

// The C99 input meets the three cache rails; memory and packing share this local origin.
const downstream = new Vector3(43.4, 0, 31);
const fov = 34;
const beltArrival = merge.numbers + 0.45;
const cacheArrival = cache.words + 0.65;

// Interpolate the orbit, not the chord: a pan must not also push in and pull back.
class MistralRail extends CameraRail {
  override position(t: number) {
    const orbit = super.position(t);
    const elevation = (orbit.y * Math.PI) / 180;
    const yaw = (orbit.z * Math.PI) / 180;
    return orbit.setFromSphericalCoords(orbit.x, Math.PI / 2 - elevation, yaw).add(this.lookAt(t));
  }
}

function key(
  t: number,
  lookAt: CameraKey['lookAt'],
  distance: number,
  elevation: number,
  yaw = 0,
): CameraKey {
  if (t >= arrow.done) {
    lookAt[0] += downstream.x;
    lookAt[2] += downstream.z;
  }
  return { t, position: [distance, elevation, yaw], lookAt, fov };
}

export const mistralCinema: CinemaTourSpec = {
  id: 'opt-mistral',
  track: 1,
  title: 'Preparing text for Mistral',
  duration,
  audio: {
    voiceover: '/audio/opt-mistral-vo.mp3',
    music: '/audio/underscore-104bpm.mp3',
    musicVolume: 0.16,
  },
  beats,
  glossary: {
    Parquet:
      'A file format that stores values by column. A reader can fetch every piece of text without opening the IDs or URLs.',
    GIL: 'The Global Interpreter Lock gives one thread at a time a turn to run Python bytecode in this interpreter. Native code can run outside the lock.',
    'column projection': 'Reading just the fields you ask for. The other columns stay on disk.',
    'AVX2 SIMD':
      'One instruction checks many values at once. Here two 32-byte vectors cover each 64-byte batch.',
    'L1/L2 Cache':
      'Small, fast stores close to each core. When a saved word is already there, the core can reuse its token IDs without waiting for main memory.',
    BPE: 'Byte-pair encoding joins small pieces into larger ones using learned rules. Reusing a saved result skips those merges.',
    'Arrow IPC':
      'A shared layout for columns in memory. Another process can read the same buffers without copying each value into a Python object.',
    BFD: 'Best-Fit-Decreasing sorts documents from longest to shortest. Each goes in the tightest space where it still fits. It leaves no gaps in this example.',
  },
  rail: new MistralRail([
    key(0, [-23, 0.7, -16], 24, 28, -41),
    key(file.cpu, [-22, 1, -16], 23, 24, -4),
    key(file.stack, [-15.75, 1.45, -16], 21, 14, 20),
    key(file.quality, [-15.75, 1.9, -16], 21, 7, 0),
    key(file.text, [-16, 1.9, -12], 15, 8, -13),
    key(file.format, [-16, 1.9, -12], 15, 8, -13),
    key(file.parquet, [-15.75, 1.25, -16], 28, 28, -10),
    key(python.cores, [-2, -0.9, -46], 47, 42, -5),
    key(python.work, [0, -0.9, -46], 49, 42, -4),
    key(python.why, [0, -0.25, -46], 49, 34, 5),
    key(python.pull, [0, -0.25, -46], 49, 29, -4),
    key(python.freeze, [0, -0.25, -46], 49, 25, -8),
    key(python.lock, [0, -0.25, -46], 49, 29, 0),
    key(python.gil, [-5, 0.8, -47], 43, 28, -6),
    key(project.all, [-11, 2.5, -60], 32, 20, -12),
    key(project.unpack, [0, 2.35, -79.5], 26, 14, -15),
    key(project.move, [0, 2.55, -79.5], 26, 8, 6),
    key(project.slice, [0, 3.35, -80], 29, 13, 18),
    key(project.disk, [0, 4.05, -81], 30, 20, 20),
    key(project.name, [0, 3.5, -87], 30, 32, 14),
    key(vector.next, [0, 0, -114], 51, 40, -6),
    key(vector.wake, [0, 0, -116], 51, 42, 4),
    key(vector.scalar, [-6, 0, -116], 59, 51),
    key(vector.scan, [-6, 0, -116], 59, 59),
    key(vector.avx, [-6, 0, -116], 59, 59),
    key(vector.simd, [-6, 0, -119], 54, 56),
    key(beltArrival, [-14, 0.6, -149], 35, 37, -12),
    key(merge.steps, [-10, 0, -151], 16, 31, -8),
    key(merge.th, [-8, 0, -151], 16, 31, -8),
    key(merge.the, [0, 0, -151], 16, 31, -8),
    key(merge.id, [8.5, 0, -151], 16, 31, -8),
    key(merge.name, [9, 0.55, -151], 19, 32, -5),
    key(merge.bpe, [0, 2, -151], 36, 36),
    key(merge.acronym - 0.3, [0, 2, -151], 36, 36),
    key(cacheArrival, [-8, 1, -181], 34, 36, -7),
    key(cache.ing, [-8, 1, -181], 33, 35, -9),
    key(cache.cycles, [-8, 1, -182], 32, 32, -10),
    key(cache.instead, [-7, 1, -182], 32, 32, -9),
    key(cache.lookup, [1, 0.25, -178.8], 33, 35, 8),
    key(cache.l2, [1.5, 0.25, -178.8], 34, 36, 9),
    key(cache.lift, [1.5, 0.25, -180], 37, 39, 5),
    key(cache.times, [3, 0.15, -181], 39, 41),
    key(arrow.done + 0.35, [-18, 0, -212], 40, 42, -4),
    key(arrow.copy, [0, 1, -213], 41, 41, -5),
    key(arrow.instead, [0, 1, -213], 41, 41, 3),
    key(arrow.shared, [0, 0.5, -212], 41, 47, 4),
    key(arrow.ipc, [0, 0.6, -212], 41, 51),
    key(fit.finally, [0, 0, -235], 50, 51),
    key(fit.drop, [-2, 0, -252], 54, 52, -4),
    key(fit.red, [-3, 0, -252], 54, 54, -6),
    key(fit.name, [3, 1, -252], 54, 54, 6),
    key(fit.result, [3, 1, -252], 54, 54, 6),
    key(fit.before, [0, 1, -254], 57, 54, 2),
    key(fit.end, [0, 1, -254], 61, 54),
  ]),
  mount: mountMistral,
};

const flat = -Math.PI / 2;
const lane = (i: number) => (i - 7.5) * 2.1;
const ease = (a: number, b: number, t: number) => {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

function mountMistral(...[scene, m]: Parameters<CinemaTourSpec['mount']>) {
  const fixed = batches(),
    moving = batches(),
    deck = batches(),
    simd = batches(),
    bpe = batches(),
    l1 = batches(),
    transfer = batches(),
    ipc = batches(),
    detour = batches(),
    outlets = batches();
  const put = outlets.put,
    p = moving.put;
  // Unfold the incoming hardware as one assembly, not a series of isolated parts.
  function raise(group: typeof deck, progress: number) {
    group.root.scale.x = ease(0, 0.5, progress);
    group.root.scale.y = progress;
    group.root.position.y = 2 * (progress - 1);
  }
  const groups = [fixed, deck, simd, bpe, l1, ipc, detour, outlets];
  for (const group of [transfer, ipc, detour, outlets]) group.root.position.copy(downstream);
  scene.add(moving.root, transfer.root, ...groups.map((group) => group.root));
  const box = new BoxGeometry(),
    plane = new PlaneGeometry(),
    orb = new SphereGeometry(1, 40, 28),
    screw = new CylinderGeometry(1, 1, 1, 20),
    plate = new RoundedBoxGeometry(1, 1, 1, 2, 0.018),
    bar = new RoundedBoxGeometry(1, 1, 1, 2, 0.055);
  const floor = new MeshBasicMaterial();
  const background = scene.background;
  scene.background = floor.color;
  const warm = new Color('#fff8e9'),
    dark = new Color('#242729');
  const frost = m.glass.clone();
  frost.color.set('#657d89');
  frost.opacity = 0.7;
  const slate = m.steel.clone();
  slate.color.set('#778790');
  const ribbon = m.emerald.clone();
  ribbon.color.set('#00725a');
  ribbon.emissive.set('#003c32');
  ribbon.metalness = 0.15;
  ribbon.envMapIntensity = 0.12;
  ribbon.roughness = 0.7;
  const lens = m.jadeGlass.clone();
  lens.color.set('#077267');
  lens.opacity = 0.68;
  const textures: CanvasTexture[] = [],
    materials: Material[] = [floor, frost, slate, ribbon, lens];
  function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d')!);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    map.generateMipmaps = true;
    map.minFilter = LinearMipmapLinearFilter;
    textures.push(map);
    const mat = new MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    materials.push(mat);
    return mat;
  }
  const ink = '#252522';
  const display = "'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
  const mono = "'JetBrains Mono Variable', ui-monospace, monospace";
  function lettering(c: CanvasRenderingContext2D, color: string) {
    const dark = [ink, '#9b381d', '#372718', '#a84e37', '#170f08', '#230b05'].includes(color);
    c.fillStyle = color;
    c.textAlign = 'center';
    c.letterSpacing = '0.03em';
    c.shadowColor = dark ? 'rgba(248,246,240,0.75)' : 'rgba(8,10,16,0.65)';
    c.shadowBlur = dark ? 8 : 10;
    c.shadowOffsetY = dark ? 0 : 3;
  }
  function label(text: string, color: string, family = display, pill = false) {
    const w = 2 * (text.length * 58 + (pill ? 120 : 64));
    return paint(w, 256, (c) => {
      const gate = text === 'PYTHON GIL' || pill;
      if (gate && c.roundRect) {
        c.fillStyle = pill ? 'rgba(9,11,17,0.82)' : 'rgba(10,12,18,0.72)';
        c.beginPath();
        c.roundRect(4, 10, w - 8, 236, 118);
        c.fill();
        if (pill) {
          c.strokeStyle = color === '#87ffe1' ? 'rgba(135,255,225,0.42)' : 'rgba(255,220,180,0.34)';
          c.lineWidth = 4;
          c.stroke();
        } else {
          c.fillStyle = 'rgba(255,255,255,0.32)';
          c.fillRect(120, 10, w - 240, 2);
        }
      }
      c.font = '600 168px ' + family;
      lettering(c, color);
      c.fillText(text, w / 2, 186, w - (gate ? 200 : 32));
    });
  }
  const shadow = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#070401e8');
    g.addColorStop(0.42, '#0704017d');
    g.addColorStop(1, '#07040100');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  function bolt(place: typeof put, x: number, y: number, z: number) {
    place(screw, m.obsidian, x, y, z, 0.17, 0.03, 0.17);
    place(screw, m.silver, x, y + 0.022, z, 0.126, 0.03, 0.126);
    place(box, m.steel, x, y + 0.04, z, 0.195, 0.01, 0.034, 0, 0.74);
  }
  fixed.put(box, floor, 0, -2.5, -115, 900, 1, 900);
  const shade = paint(512, 320, (c) => {
    c.shadowColor = '#130e08';
    c.shadowBlur = 31;
    c.shadowOffsetX = 512;
    c.fillRect(-450, 53, 388, 214);
  });
  shade.opacity = 0.87;
  const numbers = paint(8192, 320, (c) => {
    c.font = '500 180px ' + mono;
    lettering(c, '#fffaf0');
    for (let i = 0; i < 16; i++) c.fillText(String(i).padStart(2, '0'), 256 + i * 512, 224);
  });

  // The same sixteen numbered channels before and after leaving Python.
  for (const z of [-46, -116]) {
    const parallel = z === -116;
    const place = parallel ? simd.put : deck.put;
    place(plane, shade, -0.5, -1.97, z + 0.65, 48, 30, 1, flat);
    place(plane, shadow, -2, -1.98, z + 1, 62, 36, 1, flat);
    place(plate, m.steel, 0, -1.21, z, 35.65, 1.54, 19.62);
    place(plate, m.obsidian, 0, -0.49, z, 34.4, 0.92, 18.8);
    for (const sign of [-1, 1]) {
      place(plate, m.aluminum, sign * 17.35, -0.71, z, 1.08, 2.46, 19.8);
      place(plate, m.aluminum, 0, -0.71, z + sign * 9.41, 33.72, 2.46, 0.97);
      place(box, m.silver, 0, 0.49, z + sign * 8.96, 33.6, 0.056, 0.06);
      for (const side of [-1, 1]) bolt(place, sign * 17.34, 0.52, z + side * 9.34);
    }
    place(plane, numbers, 0, -0.62, z + 9.923, 33.6, 1.63);
    for (let i = 0; i < 16; i++) {
      const x = lane(i);
      place(box, m.steel, x, 0, z, 1.76, 0.08, 17.9);
      if (i) {
        const width = parallel ? 0.63 : 0.28;
        place(box, m.aluminum, x - 1.05, 0.23, z, width, 0.57, 17.86);
        place(box, m.silver, x - 1.05, 0.524, z, width, 0.025, 17.84);
      }
      if (parallel) {
        simd.put(plate, m.jadeGlass, x, 0.12, z, 0.68, 0.12, 17.85);
        for (let j = -7; j <= 7; j++)
          simd.put(box, m.silver, x, 0.19, z + j * 1.12, j % 4 ? 0.29 : 0.57, 0.02, 0.055);
      }
    }
  }

  const ring = new TorusGeometry(1, 0.039, 6, 48);
  const disk = new CylinderGeometry(1, 1, 1, 96);
  const pages = label('100,000 WEB PAGES', ink, mono);
  const page = paint(256, 320, (c) => {
    c.fillStyle = '#087e65';
    c.fillRect(18, 17, 220, 23);
    c.fillRect(18, 60, 98, 86);
    c.fillStyle = '#57676a';
    for (let i = 0; i < 10; i++)
      c.fillRect(i < 4 ? 132 : 18, 62 + 24 * i, (i < 4 ? 105 : 216) - (i % 3) * 16, 9);
  });
  const platterX = -27;
  function documents(t: number) {
    if (t >= file.stack) return;
    const sink = ease(file.table, file.stack, t);
    const y = -0.94 - 2 * sink;
    const spin = Math.max(0, t - file.intro) * 2.8;
    p(plane, shadow, platterX, -1.98, -16, 17, 17, 1, flat);
    p(disk, m.steel, platterX, y - 0.52, -16, 5.1, 0.95, 5.1);
    p(disk, m.silver, platterX, y, -16, 4.96, 0.16, 4.96, 0, spin);
    p(disk, m.obsidian, platterX, y + 0.16, -16, 1.39, 0.22, 1.39);
    p(disk, m.brass, platterX, y + 0.28, -16, 0.8, 0.12, 0.8);
    for (let i = 0; i < 12; i++) {
      const r = 1.56 + 0.29 * i;
      p(ring, i === 11 ? m.mint : m.aluminum, platterX, y + 0.09, -16, r, r, 0.14, flat);
      const a = spin + (i * Math.PI) / 6;
      if (!(i % 2)) bolt(p, platterX + Math.cos(a), y + 0.27, -16 + Math.sin(a));
      p(
        box,
        i % 3 ? m.steel : m.warm,
        platterX + 4.42 * Math.sin(a),
        y + 0.1,
        -16 + 4.42 * Math.cos(a),
        0.08,
        0.02,
        0.57,
        0,
        a,
      );
    }
    if (t >= file.pages && t < file.read) {
      p(
        plane,
        pages,
        -22,
        4.85 + 0.5 * ease(file.cpu, file.read, t),
        -17,
        13,
        1.6,
        1,
        -0.35,
        -0.35 + 0.62 * ease(file.pages, file.table, t),
      );
    }
    const flight = Math.max(0, t - file.intro) * 3 + 3 * ease(file.read, file.table, t);
    const stop = (file.table - file.intro) * 3 + 3;
    for (let i = 0; i < 8; i++) {
      const age = (flight + i) % 8;
      if (flight - age > stop || t >= file.compress) continue;
      const u = Math.min(1, age / 6 + ease(file.table, file.compress, t));
      if (u >= 1) continue;
      const x = platterX + 1 + 10.25 * u;
      const arch = Math.sin(Math.PI * u);
      const cy = -0.44 + 3.35 * arch + (0.54 + 5.1 * ease(file.cpu, file.compress, t)) * u;
      const z = -16 + 1.3 * Math.cos(u * Math.PI) * arch;
      const tilt = 0.74 * arch;
      const scale = 0.61 + 0.25 * arch;
      p(bar, m.pearl, x, cy, z, 2.38 * scale, 0.085, 2.97 * scale, tilt);
      p(plane, page, x, cy + 0.065, z + 0.05 * arch, 2.3 * scale, 2.9 * scale, 1, flat + tilt);
    }
  }

  const gil = label('PYTHON GIL', '#fffaf3');
  const cores = label('16 CPU CORES', ink, mono);
  const frozen = label('15 LOCKED', '#9b381d', mono);
  const rate = label('1,767 rows/s · 83.7 s', ink, mono);
  const dial = '0123456789.s';
  const digits = Array.from(dial, (s) => label(s, ink, mono));
  const parquet = label('PARQUET', '#ecf6f8');
  const columns = [
    'meta',
    'lang',
    'date',
    'hash',
    'type',
    'text',
    'source',
    'quality scores',
    'IDs',
    'URLs',
  ];
  const layers = columns.map((s) => label(s, '#fffdf6', mono));
  const blade = label('READ TEXT ONLY', '#dbfff7');
  const skipped = label('90% BYTES SKIPPED', '#82ffda', mono);
  const rand = mulberry32(97);
  const wisps = Array.from({ length: 60 }, () => [rand(), rand(), rand()]);
  const drag = (t: number) => {
    const u = ease(python.pull, python.gil, t);
    return 10 * u - 0.1 * Math.sin(16 * Math.PI * u);
  };

  function wall(z: number, drop: number, split: number, lift = 0) {
    const y = lift + 1.88 + 7 * (1 - drop * drop);
    if (!split) {
      p(plate, m.redGlass, 1.05, y, z, 31.5, 2.8, 0.53);
      for (const edge of [-1, 1]) {
        p(bar, m.terracotta, 1.05, y + edge * 1.37, z, 31.5, 0.21, 0.62);
        p(box, m.laser, 1.05, y + edge * 1.37, z + 0.32, 31.5, 0.055, 0.04);
      }
      if (gil.opacity) p(plane, gil, 1.05, y, z + 0.31, 12, 2.6);
    } else if (split < 1) {
      wisps.forEach(([a, b, c], i) => {
        const size = 1 - split;
        p(
          box,
          i % 4 ? m.redGlass : m.terracotta,
          lane(1 + (i % 15)) + (a - 0.5) * split * 6,
          0.85 + Math.floor(i / 15) * 0.7 + (1 + 2.5 * b) * split,
          z - c * split * 2,
          2.09 * size,
          0.68 * size,
          0.45 * size,
          split * a * 7,
          split * b * 6,
          split * c * 8,
        );
      });
    }
  }

  function baseline(t: number) {
    if (!deck.root.visible) return;
    const lift = deck.root.position.y;
    const rise = deck.root.scale.y;
    numbers.opacity =
      ease(python.cores + 0.5, python.work, t) - ease(python.lock, python.lock + 0.7, t);
    const stopped = t >= python.impact;
    if (t >= python.gate) {
      wall(-43.7, clamp((t - python.gate) / (python.impact - python.gate), 0, 1), 0);
      const wave = ease(python.impact, python.pull, t);
      if (wave > 0 && wave < 1) {
        const r = 18 * wave;
        p(ring, m.laser, 1, 0.59, -43.7, r, r * 0.44, 2, flat);
      }
    }
    if (t >= python.cores && t < python.baseline) p(plane, cores, 0, 3.5, -54, 16, 2.6, 1, -0.65);
    if (t >= python.baseline && t < python.rule) {
      const seconds = ease(python.baseline, python.just, t);
      const speed = ease(python.rate, python.rows, t);
      const hand =
        t < python.just
          ? seconds
          : 1 - 0.83 * ease(python.just, python.rate, t) + 0.025 * Math.sin(17 * t);
      for (let j = 0; j <= 40; j++)
        p(
          box,
          j <= 40 * hand ? m.terracotta : m.aluminum,
          (j - 20) * 0.4,
          0.84,
          -53,
          0.12,
          0.06,
          j % 5 ? 0.47 : 0.92,
        );
      p(bar, m.laser, 16 * hand - 8, 1, -53, 0.16, 0.18, 1.4);
      if (speed === 1) p(plane, rate, 0, 3.6, -55.4, 19, 2, 1, -0.57);
      else {
        const display = (83.7 * seconds).toFixed(1) + 's';
        for (let j = 0; j < display.length; j++) {
          const index = dial.indexOf(display[j]);
          p(
            plane,
            digits[index],
            (j - display.length / 2 + 0.5) * 1.21 + (display[j] === 's' ? 0.42 : 0),
            3.6,
            -55.4,
            2.44,
            2.8,
            1,
            -0.57,
          );
        }
        if (t >= python.rate) p(box, m.laser, -8 + speed * 8, 0.64, -51.8, 16 * speed, 0.06, 0.13);
      }
    }
    if (t >= python.freeze && t < python.gil) p(plane, frozen, 1, 2.6, -54.5, 11, 2.2, 1, -0.45);
    for (let i = 0; i < 16; i++) {
      if (!i && t >= python.gil) continue;
      const x = lane(i) * deck.root.scale.x;
      const z = i ? -52.4 + 2.6 * ease(python.work, python.impact, t) : -41.5 - drag(t);
      const locked = stopped && i > 0;
      const ready = ease(python.cores, python.work, t - i * 0.046);
      p(plane, shadow, x, lift + 0.055 * rise, z, 3.1, 3.1, 1, flat);
      const radius = 0.84 * rise;
      p(
        orb,
        locked || !ready ? m.obsidian : m.pearl,
        x,
        lift + 0.95 * rise,
        z,
        radius,
        radius,
        radius,
      );
      if (locked) {
        const pulse = ease(python.freeze, python.name, t - i * 0.055);
        p(
          ring,
          pulse > 0 && pulse < 0.4 ? m.laser : m.terracotta,
          x,
          0.44,
          z,
          0.91,
          0.91,
          1.6,
          flat,
        );
        p(ring, m.silver, x, 2.19, z + 0.12, 0.26, 0.34, 2.2, -0.46);
        p(bar, m.terracotta, x, 1.87, z + 0.29, 0.91, 0.64, 0.27, -0.46);
      } else if (ready) {
        const r = ready * (0.94 + 0.05 * Math.sin(4 * t - i * 0.4));
        p(ring, stopped ? m.laser : m.mint, x, lift + 0.55, z, r, r, 1.5, flat);
      }
      if (!i && t >= python.pull) {
        p(ring, m.terracotta, x, 0.95, z, 0.85, 0.85, 0.85, -drag(t) / 0.84, 0.21);
        for (const side of [-1, 1]) {
          p(box, m.terracotta, x + side * 0.44, 0.77, z + 1.2, 0.077, 0.09, 1.8);
          p(box, m.laser, x + side * 0.6, 0.12, z + 2.4, 0.063, 0.07, 4.7);
        }
      }
    }
  }

  function projection(t: number) {
    if (t >= vector.next) return;
    const load = ease(file.parquet, python.cores, t);
    const travel = ease(python.gil, project.unpack, t);
    const compress = ease(file.compress, file.stack, t);
    const separate = ease(file.stack, file.fields, t) - ease(file.format, file.parquet, t);
    const unpack = ease(project.unpack, project.one, t);
    const cut = ease(project.slice, project.metadata, t);
    const stream = ease(project.go, project.fan, t);
    const cx = lane(0) * (1 - travel);
    const cz = -16 - 23 * load - drag(t) - 30.5 * travel;
    const size = 3.3 + 3.4 * ease(file.table, file.compress, t) - 5.02 * load + 4.52 * travel;
    const bottom = -1.89 + 2 * load + 1.6 * Math.sin(travel * Math.PI);
    if (load < 1 || travel > 0) {
      p(plane, shadow, cx - 0.65, -1.95, cz + 0.56, size * 2.7, size * 2.1, 1, flat);
      p(plane, shade, cx, -1.94, cz, size * 1.36, size * 1.51, 1, flat);
    }
    if (t >= python.gil && t < project.go) {
      const sink = 4 * ease(project.disk, project.go, t);
      p(orb, m.pearl, cx - 5.6 * travel, 0.95 - sink, cz - 2.5 + 3.5 * travel, 0.84, 0.84, 0.84);
      p(ring, m.laser, cx - 5.6 * travel, 0.59 - sink, cz - 2.5 + 3.5 * travel, 1, 1, 2, flat);
    }
    if (t >= project.slice && t < project.go) {
      const z = cz + 4 - 8 * cut;
      const h = 8.4 * (1 - ease(project.metadata, project.disk, t));
      if (h > 0) {
        p(plate, lens, 0, h / 2, z, 8.8, h, 0.08);
        for (const x of [-4.4, 4.4]) {
          p(box, m.mint, x, h / 2, z, 0.08, h, 0.2);
        }
        p(box, m.strip, 0, h, z, 8.8, 0.06, 0.2);
      }
      if (t < project.metadata) p(plane, blade, 0, 9.45, cz, 10, 1.42, 1, -0.27, 0.32);
    }
    if (t >= project.metadata && t < project.name) {
      skipped.opacity = 1 - ease(project.go, project.name, t);
      p(plane, skipped, 0, 10.15, cz + 1.5 - stream * 9, 12, 1.6, 1, -0.49, 0.32);
    }

    for (let i = 0; i < columns.length; i++) {
      const text = i === 5;
      const rise = text ? 0 : ease(project.nine, project.disk, t - (9 - i) * 0.04);
      if (rise === 1) continue;
      const fade = 1 - ease(0.2, 1, rise);
      const cue = [file.fields, file.ids, file.quality][9 - i];
      const fan = cue ? ease(cue, cue + 0.6, t) * separate : 0;
      const focus = text
        ? separate * ease(file.push, file.text, t) +
          ease(project.only, project.move, t) -
          ease(project.move, project.slice, t)
        : 0;
      const open = ease(project.unpack, project.ten + 0.55, t - i * 0.09);
      const x = cx + (i - 8) * fan * 1.9 + (text ? 0 : (i - 4.5) * 0.33 * open);
      const y =
        bottom +
        (0.045 + 0.103 * i) * size +
        (i - 4.5) * (0.21 * separate + 0.23 * unpack) +
        (5.5 - i * 0.55) * rise;
      const z = cz - rise * 5 + 1.3 * fan + 2.1 * focus;
      const h = size * 0.083 * fade;
      if (t < file.stack) {
        const gather = ease(file.cpu, file.compress, t - 0.06 * i);
        const height = bottom + 0.12 + i * (0.16 + 0.71 * gather);
        const cy = height + (y - height) * compress;
        p(plate, gather < 0.9 ? m.ceramic : frost, x, cy, z, size, 0.14 + 0.4 * gather, size);
        p(plane, page, x, cy + 0.08 + 0.2 * gather, z, size * 0.85, size * 0.91, 1, flat);
        continue;
      }
      if (text) {
        const length = size + 13.4 * stream;
        const depth = length * (1 - ease(project.fan, vector.next, t));
        const center = z + size / 2 - length + depth / 2;
        const thick = h * (1 - 0.58 * stream) * (1 + focus * 0.45);
        p(plate, ribbon, x, y, center, size, thick, depth);
        p(plate, lens, x, y, center, size * 1.02, thick * 1.08, depth * 1.01);
        for (const sign of [-1, 1])
          p(box, m.mint, x + (sign * size) / 2, y, center, 0.044, thick * 0.75, depth);
        p(box, m.mint, x, y + thick / 2, center + depth / 2, size, 0.036, 0.04);
        if (stream) {
          for (let j = 0; j < 9; j++) {
            const u = 1 - (((t - project.go) * (1 + stream) + j * 0.37) % 1);
            p(
              box,
              m.strip,
              x + (j - 4) * 0.59,
              y + thick * 0.56,
              center + (u - 0.5) * depth * 0.8,
              0.047,
              0.02,
              depth * 0.17,
            );
          }
        }
      } else {
        const angle = rise * 0.97;
        p(plate, frost, x, y, z, size * fade, h, size * fade, angle);
        p(plate, slate, x, y, z, size * fade * 0.94, h * 0.7, size * fade * 0.94, angle);
        if (!rise && (fan || open))
          p(box, fan ? m.warm : m.laser, x, y + h / 2, z + size / 2, size * fade, 0.032, 0.035);
      }
      if (i === 9 && t >= file.parquet && t < python.cores)
        p(plane, parquet, cx, y + h * 0.54, z, size * 0.87, size * 0.23, 1, flat);
      if (
        rise ||
        stream ||
        (t < project.all &&
          (t >= file.format ||
            (!text && t >= file.push) ||
            (text ? t < file.text : !cue || t < cue)))
      )
        continue;
      const width = size * 0.051 * (columns[i].length + 1) * (1 + focus * 0.7);
      p(
        plane,
        layers[i],
        x - size * 0.43 + width / 2 + focus * 1.3,
        y,
        z + size * 0.507,
        width,
        size * (0.102 + 0.07 * focus),
      );
    }
  }

  function fan(i: number, from: number, to: number) {
    const startX = (i - 7.5) * 0.36,
      endX = lane(i);
    const startY = 3.55,
      startZ = -96,
      depth = 11.5,
      drop = 3.27;
    const x = (u: number) => startX + (endX - startX) * ease(0, 1, u);
    for (let k = 0; k < 16; k++) {
      const u = Math.max(from, k / 16),
        v = Math.min(to, (k + 1) / 16);
      if (u >= v) continue;
      const dx = x(v) - x(u),
        dz = depth * (v - u),
        dy = -drop * (v - u);
      p(
        box,
        m.mint,
        x(u) + dx / 2,
        startY - drop * u + dy / 2,
        startZ - depth * u - dz / 2,
        0.1,
        0.09,
        Math.hypot(dx, dy, dz) + 0.05,
        Math.atan2(dy, Math.hypot(dx, dz)),
        -Math.atan2(dx, dz),
      );
    }
  }
  const scanLabel = label('64 BYTES / TICK', '#effffa', mono);
  const avx = label('AVX2 SIMD', '#82ffda', mono);
  const native = label('NATIVE C99', '#82ffda', mono);
  const scalar = label('1 BYTE / TICK', '#fffdf6', mono);
  const sample = 'thequickbrownfoxjumpsoverthelazydogandthequickbrownfoxjumpsagain';
  const cells = paint(512, 2048, (c) => {
    c.font = '600 92px ' + mono;
    for (let i = 0; i < 64; i++) {
      const x = (i % 4) * 128,
        y = Math.floor(i / 4) * 128;
      c.shadowColor = 'transparent';
      c.fillStyle = '#093d34';
      c.fillRect(x + 4, y + 4, 120, 120);
      lettering(c, '#beffed');
      c.fillText(sample[i], x + 64, y + 94);
    }
  });
  const letters = Array.from(sample.slice(0, 7), (s) => label(s, '#fffaf0', mono));
  simd.put(plate, m.steel, -24, -1.08, -116, 11.5, 1.7, 7.8);
  function scanner(t: number) {
    if (!simd.root.visible) return;
    const spread = ease(project.fan, vector.next, t);
    const tail = ease(vector.next, vector.out, t);
    const split = ease(vector.native, vector.all, t);
    const sweep = ease(vector.scan, vector.simd, t);
    const z = -109 - 14 * sweep;
    const rise = simd.root.scale.y;
    wall(-116, 1, split, -5.6 * (1 - ease(project.fan, vector.next, t)));
    if (t >= vector.c99 && t < vector.wake) p(plane, native, 0, 4, -123, 12, 2.6, 1, -0.58);
    const visible = 1 - ease(vector.avx + 0.45, vector.avx + 0.8, t);
    numbers.opacity = ease(project.fan, vector.next, t) * visible;
    cells.opacity = visible * (t < vector.scan ? 0.42 : 0.94);
    scalar.opacity = scanLabel.opacity = avx.opacity = visible;
    for (const letter of letters) letter.opacity = visible;
    for (let i = 0; i < 16; i++) {
      const x = lane(i) * simd.root.scale.x;
      if (spread > tail) fan(i, tail, spread);
      const wake = ease(vector.all, vector.all + 0.36, t - i * 0.064);
      const run = ease(vector.all, vector.instead, t - i * 0.055);
      const coreZ = -109 - 14.6 * run;
      const radius = 0.73 * rise;
      p(orb, wake ? m.jadeGlass : m.obsidian, x, 2.96 * rise - 2, coreZ, radius, radius, radius);
      if (wake) {
        p(box, m.mint, x, 0.24, -109 - 7.3 * run, 0.08, 0.05, 14.6 * run);
        p(orb, m.strip, x, 0.96, coreZ, 0.51 * wake, 0.51 * wake, 0.51 * wake);
      }
      if (t >= vector.instead) p(plane, cells, x, 0.56, -115.55, 1.65, 14.2, 1, flat);
      if (t >= vector.scan) {
        p(box, ribbon, x, 0.54, -115.55, 1.6, 0.025, 14.24);
      }
    }
    if (t < vector.scalar) return;
    p(plane, scalar, -24, -0.19, -114.3, 10.6, 2.3, 1, flat);
    const cursor = Math.floor((t - vector.scalar) / 0.47) % letters.length;
    letters.forEach((letter, i) => {
      const x = -24 + (i - 3) * 1.45;
      p(bar, i === cursor ? m.terracotta : m.obsidian, x, -0.1, -117.3, 1.34, 0.24, 2.53);
      p(plane, letter, x, 0.04, -117.3, 1.7, 2.2, 1, flat);
      if (i === cursor) {
        p(box, m.laser, x, 0.08, -116.05, 1.32, 0.08, 0.08);
      }
    });
    if (t < vector.beam) return;
    const width = 34.1 * ease(vector.beam, vector.scans, t);
    const barY = 1.82;
    for (const x of [-17.35, 17.35]) {
      p(bar, m.silver, x, barY - 0.64, z, 0.95, 2.06, 2.69);
      for (const edge of [-1, 1]) bolt(p, x, barY + 0.39, z + edge * 0.89);
    }
    p(plate, lens, 0, barY, z, width, 0.69, 2.6);
    for (const edge of [-1, 1]) p(box, m.mint, 0, barY + 0.27, z + 1.27 * edge, width, 0.06, 0.07);
    if (t >= vector.scan) {
      p(plate, m.steel, 0, barY + 0.26, z, 16.5, 0.14, 2.36);
      p(plane, scanLabel, 0, barY + 0.38, z, 14, 2.23, 1, flat);
      if (t >= vector.avx) {
        p(plate, m.obsidian, 0, 1.1, -109, 12, 0.25, 2.75);
        p(plane, avx, 0, 1.25, -109, 10, 2.3, 1, flat);
      }
    }
  }

  const words = ['the', 'and', 'ing'].map((s) => label(s, ink, mono));
  const ids = ['279', '323', '287'].map((s) => label(s, '#dcfff4', mono));
  const first = label('t', ink, mono),
    second = label('h', ink, mono);
  const pair = label('th', ink, mono),
    third = label('e', ink, mono);
  const plus = label('+', '#ff8963', mono);
  const token = label('ID 279', '#dcfff4', mono);
  const bpeTitle = label('BYTE-PAIR ENCODING (BPE)', '#fffdf6');
  const steps = label('3 MERGE PASSES', '#cccac3', mono);
  const gateIDs = ['01', '02', '03'].map((n) => label(n, '#fffaf0', mono));
  const cacheTitle = label('L1/L2 CACHE', '#372718', mono);
  const lookup = label('NANOSECOND LOOKUP', '#82ffda');
  const throughput = label('64.593×', '#82ffda', mono);
  const shared = label('ARROW IPC · SHARED MEMORY BUFFER', ink);
  const bypass = label('NO PYTHON COPY', '#a84e37');
  const reader = label('PYTHON', '#effffa');
  function gate(place: typeof put, x: number, z: number, scale: number, glass: Material) {
    for (const side of [-1, 1]) {
      const edge = z + side * 2.56 * scale;
      place(bar, m.aluminum, x, -1.07, edge, 1.33 * scale, 1.84, 0.76 * scale);
      place(bar, glass, x, -0.2 + 1.68 * scale, edge, 1.07 * scale, 3.4 * scale, 0.44 * scale);
    }
    place(bar, glass, x, -0.2 + 3.18 * scale, z, 1.07 * scale, 0.46 * scale, 5.48 * scale);
  }
  // Repeated markings recede as a whole before their carrier crosses the title-safe edge.
  const view = new PerspectiveCamera(fov, 16 / 9);
  const corner = new Vector3();
  function marking(
    text: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rx = flat,
  ) {
    let edge = 0;
    for (const i of [-0.5, 0.5]) {
      for (const j of [-0.5, 0.5]) {
        corner.set(x + i * w, y + j * h * Math.cos(rx), z + j * h * Math.sin(rx)).project(view);
        edge = Math.max(edge, Math.abs(corner.x), corner.y, -corner.y + 0.14);
      }
    }
    const scale = ease(0.8, 0.745, edge);
    if (scale) p(plane, text, x, y, z, w * scale, h * scale, 1, rx);
  }
  function tile(text: Material, x: number, y: number, z: number, width: number, chip = false) {
    p(plane, shadow, x - 0.15, y + 0.02, z + 0.15, width * 1.65, 4.2, 1, flat);
    p(bar, chip ? ribbon : m.ceramic, x, y + 0.27, z, width, 0.5, 2.36);
    if (chip) {
      p(bar, m.jadeGlass, x, y + 0.24, z, width + 0.14, 0.48, 2.5);
      for (const edge of [-1, 1])
        p(box, m.mint, x, y + 0.54, z + edge * 1.05, width * 0.87, 0.035, 0.04);
    }
    // Print only clear of the cache ports and the C99 inlet.
    if (z === -151 || x <= -5.2 || (x >= 4.9 && x < 24))
      marking(text, x, y + 0.59, z, width * 0.92, chip ? 1.96 : 2.18);
  }

  const belt = bpe.put;
  belt(plane, shadow, 0, -1.97, -151, 56, 13, 1, flat);
  belt(plate, m.steel, 0, -1.3, -151, 54, 1.37, 5.2);
  belt(plate, m.obsidian, 0, -0.42, -151, 54, 0.4, 4.8);
  for (const side of [-1, 1]) belt(box, m.silver, 0, -0.23, -151 + side * 2.36, 54, 0.22, 0.19);
  const arch = m.glass.clone();
  arch.opacity = 0.26;
  materials.push(arch);
  for (const x of [-8, 0, 8]) gate(belt, x, -151, 1, arch);

  function encoding(t: number) {
    const press = ease(merge.stamp, merge.token, t) - ease(merge.token, merge.id, t);
    // Let the stamp cover a blank tile, not half of a word.
    words[0].opacity = token.opacity = 1 - ease(0.04, 0.23, press);
    if (!bpe.root.visible) return;
    const progress = (t * 2) % 1;
    for (let i = -26; i < 26; i++)
      p(box, m.aluminum, i + progress, -0.21, -151, 0.035, 0.012, 4.33);

    const wide = ease(merge.name, merge.bpe, t);
    if (t >= merge.name && t < merge.acronym) {
      p(
        plane,
        steps,
        11 * (1 - wide),
        5 + 0.4 * wide,
        -152,
        4.5 + 6 * wide,
        0.68 + 0.72 * wide,
        1,
        -0.46,
      );
    }
    if (t >= merge.bpe && t < merge.acronym) p(plane, bpeTitle, 0, 7.7, -152, 19, 1.98, 1, -0.51);
    for (let i = 0; i < 3; i++) {
      const x = i * 8 - 8;
      const hit = [merge.th, merge.the, merge.token][i];
      const flash = 1 - ease(hit, hit + 0.62, t);
      marking(gateIDs[i], x, -0.65, -148.04, 1.07, 0.76, 0);
      if (t >= hit && flash) {
        for (const side of [-1, 1])
          p(box, m.mint, x, -0.12, -151 + side * 2.56, 1.28 * flash, 0.09, 0.74);
      }
    }
    const approach = 8 * ease(merge.numbers, merge.steps, t);
    const join = ease(merge.snap1, merge.th, t);
    const add = ease(merge.snap2, merge.the, t);
    p(bar, m.brass, 8, 2.46 - 1.83 * press, -151, 4.54, 0.51, 2.59);
    if (t < merge.th) {
      const gap = 2.75 - 1.03 * ease(merge.glue, merge.steps, t) - 0.56 * join;
      const center = -16 + approach;
      tile(first, center - gap, -0.2 + 0.22 * (ease(merge.t, merge.plus, t) - join), -151, 2.25);
      tile(second, center + gap, -0.2 + 0.22 * (ease(merge.h, merge.snap1, t) - join), -151, 2.25);
      if (t >= merge.plus && !join) p(plane, plus, center, 0.13, -151, 1, 1.3, 1, flat);
    } else if (t < merge.the) {
      const x = -8 + 6.16 * ease(merge.th, merge.then, t) + 0.5 * add;
      tile(pair, x, -0.2, -151, 2.65);
      if (t >= merge.add && !add) p(plane, plus, 0, 0.13, -151, 1, 1.3, 1, flat);
    } else if (t < merge.token) {
      tile(words[0], 8 * ease(merge.the, merge.stamp, t), -0.2, -151, 4);
    } else {
      tile(token, 8 + 4.15 * ease(merge.id, merge.repeat, t), -0.2, -151, 4.65, true);
    }
    if (t < merge.the)
      tile(
        third,
        3.8 - 1.91 * ease(merge.th, merge.then, t) - 0.7 * add,
        -0.2 + 0.22 * (ease(merge.e, merge.snap2, t) - add),
        -151,
        2.27,
      );
    if (t >= merge.repeat) {
      for (let i = 0; i < 4; i++) {
        const x = -9 - i * 6.8 + 4.4 * (t - merge.repeat);
        if (x < -25) continue;
        if (x < -8) {
          tile(first, x - 1.32, -0.2, -151, 2.4);
          tile(second, x + 1.32, -0.2, -151, 2.4);
        } else if (x < 0) tile(pair, x, -0.2, -151, 2.8);
        else if (x < 8) tile(words[0], x, -0.2, -151, 4);
      }
    }
  }

  const express = l1.put;
  for (const x of [-11, -9, -7]) gate(express, x, -190, 0.78, frost);
  express(plane, shade, 0, -1.96, -181, 46, 24, 1, flat);
  express(plate, m.steel, 0, -1.72, -181, 52, 0.56, 22.5);
  express(plane, shadow, 0, -1.41, -180, 14, 18, 1, flat);
  for (const z of [-185, -181, -177]) {
    express(bar, m.brass, 0, -0.13, z, 52, 0.54, 0.68);
    express(box, m.brass, 0, 0.15, z, 52, 0.05, 0.43);
    express(plane, shadow, 0, -1.4, z, 52, 3.9, 1, flat);
    for (const side of [-1, 1]) express(bar, m.obsidian, side * 3.22, 0.31, z, 0.15, 2.84, 3.08);
  }
  express(bar, m.brass, 0, 0.91, -181, 6.5, 4.72, 12);
  express(plate, m.brass, 0, 3.27, -181, 6.39, 0.13, 11.89);
  const cacheLevel = label('L1/L2', '#170f08', mono);
  const cacheFace = label('CACHE', '#170f08');
  express(plane, cacheLevel, 0, 1.88, -174.98, 4.72, 1.52);
  express(plane, cacheFace, 0, 0.1, -174.98, 5.14, 1.52);
  // A separate socket on the front apron keeps the die below all three token lanes.
  const dieX = 6.8,
    dieZ = -172.95;
  express(bar, m.aluminum, dieX, -1.24, dieZ, 6.8, 0.4, 5.1);
  express(bar, m.obsidian, dieX, -0.78, dieZ, 6.35, 0.62, 4.7);
  express(plate, m.steel, dieX, -0.42, dieZ, 5.82, 0.17, 4.16);
  const cpu = label('CPU CORE', '#eafffa');
  express(plane, cpu, dieX, -0.31, dieZ, 5.4, 1.65, 1, flat);
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++)
      express(box, m.brass, dieX + i * 0.5, -0.99, dieZ + side * 2.42, 0.24, 0.1, 0.31);
  }
  express(plane, cacheTitle, 0, 3.36, -181, 5.9, 1.4, 1, flat);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++)
      express(box, m.steel, 0, 3.351, -181 + side * (1.35 + i * 0.39), 4.55, 0.034, 0.08);
    for (const edge of [-1, 1]) bolt(express, 2.65 * edge, 3.36, -181 + side * 5.4);
  }
  const wordTimes = [cache.the, cache.and, cache.ing];
  function tokenCache(t: number) {
    if (!l1.root.visible) return;
    const titles = ease(cacheArrival, cache.the, t) - ease(cache.gain, cache.times, t);
    cacheTitle.opacity = cacheLevel.opacity = cacheFace.opacity = titles;
    cpu.opacity = ease(cache.core + 0.28, cache.lookup, t) - ease(cache.gain, cache.times, t);
    if (t < cache.words) return;
    const live = t >= cache.lookup;
    if (t >= cache.waste && t < cache.instead) {
      p(plane, steps, -9, 5, -191, 9, 1.25, 1, -0.52, -0.22);
      for (const x of [-11, -9, -7])
        for (const side of [-1, 1]) p(box, m.laser, x, -0.13, -190 + side * 2, 0.98, 0.08, 0.56);
    }
    if (t >= cache.core) {
      for (const side of [-1, 1]) p(box, m.mint, dieX, -0.32, dieZ + side * 1.46, 4.9, 0.04, 0.07);
    }
    if (live && t < cache.beside) p(plane, lookup, 2, 5.75, -185.8, 11, 1.36, 1, -0.55, 0.14);
    if (t >= cache.l1) {
      for (const side of [-1, 1]) {
        if (side > 0 && t < cache.l2) continue;
        p(box, m.warm, side * 2.68, 3.39, -181, 0.08, 0.04, 8.8);
      }
    }
    const run = Math.max(0, t - cache.lookup);
    const boost = Math.max(0, t - cache.skip);
    for (let i = 0; i < 3; i++) {
      if (t < wordTimes[i]) continue;
      const z = -185 + i * 4;
      const approach = ease(wordTimes[i], cache.waste, t);
      const lead = -14 + 8 * approach + 10 * run + 9 * boost;
      const pitch = 6.4;
      const first = Math.max(0, Math.floor((lead - 25) / pitch));
      const queue = 16 * (1 - ease(cache.repeat, cache.waste, t));
      for (let j = first; j < first + 10; j++) {
        const x = lead - j * pitch + i * 0.38 - (j ? queue : 0);
        if (x < -26 || x > 26) continue;
        const hit = x >= 0;
        if (Math.abs(x) < 2) continue;
        tile(hit ? ids[i] : words[i], x, 0.18 - 0.85 * ease(23.3, 26, x), z, hit ? 3.4 : 3.88, hit);
        if (hit) p(box, m.mint, x - 2.48, 0.33, z, 1.55, 0.055, 0.12);
      }
      if (live) {
        const flash = 1 - Math.abs(Math.sin((Math.PI * (lead + i * 0.38)) / pitch));
        for (const side of [-1, 1]) {
          p(box, m.gold, side * 3.33, 1.08, z, 0.08, 0.15 + 0.3 * flash, 2.96);
        }
      }
    }
    if (t >= cache.gain && t < cache.times) {
      const lock = ease(cache.gain, cache.times, t);
      p(plane, throughput, 0, 5.9, -186, 10 + 2 * lock, 3 + 0.5 * lock, 1, -0.61);
    }
  }

  const board = ipc.put;
  board(plane, shade, 0, -1.97, -212, 43, 15, 1, flat);
  board(plate, lens, 0, -0.96, -212, 21.2, 2, 7.6);
  board(plate, m.brass, 0, -0.58, -212, 21.31, 1.21, 7.72);
  board(plate, ribbon, 0, 0.06, -212, 20.94, 0.15, 7.36);
  board(plate, m.jadeGlass, 0, 0.14, -212, 20.96, 0.08, 7.38);

  for (const side of [-1, 1]) {
    const x = side * 14.7;
    const surface = side < 0 ? m.steel : m.ceramic;
    board(plane, shadow, x - 0.55, -1.96, -211.42, 11, 11, 1, flat);
    board(bar, surface, x, -0.88, -212, 5.38, 2.14, side < 0 ? 10.8 : 5.6);
    board(bar, surface, x, 0.31, -212, 5.42, 0.41, side < 0 ? 10.82 : 5.62);
    for (const edge of [-1, 1]) {
      bolt(board, side * 9.84, 0.18, -212 + edge * 3);
      for (const end of [-1, 1]) bolt(board, x + end * 2.25, 0.52, -212 + edge * 2.33);
    }
    board(box, m.brass, 0, 0.19, -212 + side * 2.12, 17.7, 0.024, 0.04);
    for (let j = -5; j <= 5; j++)
      board(box, m.obsidian, x + side * 2.7, -0.29, -212 + j * 0.31, 0.12, 1.59, 0.14);
  }
  const c99 = label('C99', '#fffdf6', mono);
  const engine = label('ENGINE', '#fffdf6');
  const pythonChip = label('PYTHON', ink);
  board(plane, c99, -14.7, 0.54, -212.8, 3.22, 1.74, 1, flat);
  board(plane, engine, -14.7, 0.54, -211.16, 4.37, 1.52, 1, flat);
  board(plane, pythonChip, 14.7, 0.54, -212, 4.55, 1.67, 1, flat);
  board(bar, m.brass, -11.18, -0.18, -212, 2.81, 0.94, 1.35);
  const cellX = (i: number) => (i - 7.5) * 1.15;
  for (let i = 0; i < 16; i++) {
    board(bar, m.emerald, cellX(i), 0.22, -212, 1, 0.12, 2.48);
    board(box, m.brass, cellX(i), 0.2, -212, 0.044, 0.03, 4.24);
  }
  const dash = new MeshBasicMaterial({ color: '#b45d40', transparent: true, opacity: 0.57 });
  materials.push(dash);
  const arc = new CubicBezierCurve3(
    new Vector3(-14.7, 0.56, -214),
    new Vector3(-14.7, 4, -218),
    new Vector3(14.7, 4, -218),
    new Vector3(14.7, 0.56, -214),
  );
  for (let i = 0; i < 36; i++) {
    const a = arc.getPointAt(i / 36),
      b = arc.getPointAt((i + 0.58) / 36);
    const d = b.clone().sub(a);
    detour.put(
      box,
      dash,
      a.x + d.x / 2,
      a.y + d.y / 2,
      a.z + d.z / 2,
      0.15,
      0.15,
      d.length(),
      -Math.atan2(d.y, Math.hypot(d.x, d.z)),
      Math.atan2(d.x, d.z),
    );
  }
  detour.put(plane, bypass, 0, 4.98, -218, 12.2, 1.65, 1, -0.65);
  function memory(t: number) {
    if (!ipc.root.visible) return;
    const p = transfer.put;
    const exit = ease(arrow.ipc, arrow.ipc + 0.6, t);
    c99.opacity = engine.opacity = ease(arrow.done, arrow.done + 0.35, t) - exit;
    pythonChip.opacity = ease(arrow.copy - 0.25, arrow.copy, t) - exit;
    reader.opacity = 1 - exit;
    const stall = ease(arrow.strike, arrow.instead, t);
    if (detour.root.visible) {
      dash.opacity = 0.72 + 0.25 * Math.cos((t - arrow.copy) * 6);
      const u = ((t - arrow.copy) * 0.52) % 1;
      const point = arc.getPointAt(u * (1 - stall * 0.35));
      p(orb, m.terracotta, point.x, point.y, point.z, 0.32, 0.32, 0.32);
      if (t >= arrow.strike) {
        const strike = ease(arrow.strike, arrow.strike + 0.4, t);
        p(
          box,
          m.terracotta,
          (strike - 1) * 6.2,
          5.06,
          -217.64,
          12.4 * strike,
          0.13,
          0.09,
          -0.65,
          0,
          0.06,
        );
      }
    }
    if (t < arrow.write) return;
    const write = clamp((t - arrow.write) / (arrow.python - arrow.write), 0, 1);
    p(box, m.mint, -10.6, 0.32, -212, 3.06, 0.12, 0.25);
    if (write < 1) {
      const step = write * 16;
      const x = -12 + (step % 1) * 2.65;
      p(bar, ribbon, x, 0.54, -212, 1, 0.38, 2.28);
      p(plane, ids[Math.floor(step) % 3], x, 0.74, -212, 1.93, 0.87, 1, flat, Math.PI / 2);
    }
    if (t >= arrow.shared && t < arrow.ipc) p(plane, shared, 0, 1.82, -216.6, 19, 1.5, 1, -0.74);
    const head = cellX(0) + 17.25 * ease(arrow.read, arrow.ipc, t);
    for (let i = 0; i < 16; i++) {
      const fill = clamp(16 * write - i, 0, 1);
      if (!fill) break;
      const x = cellX(i);
      p(bar, ribbon, x, 0.28 + 0.19 * fill, -212, 0.98, 0.38 * fill, 2.28);
      p(plane, ids[i % 3], x, 0.32 + 0.38 * fill, -212, 1.93, 0.87, 1, flat, Math.PI / 2);
      if (t >= arrow.read && x <= head) p(box, m.mint, x, 0.32, -210.48, 0.93, 0.08, 0.11);
    }
    if (write < 1) {
      const x = -9.2 + 18.4 * write;
      p(box, m.strip, x, 0.71, -212, 0.072, 0.05, 2.9);
    }
    if (t < arrow.read) return;
    p(bar, m.glass, head, 1.03, -212, 1.18, 0.26, 3.94);
    for (const side of [-1, 1]) p(box, m.silver, head + side * 0.58, 1.18, -212, 0.07, 0.07, 3.82);
    p(bar, m.steel, head, 1.21, -210.08, 4.42, 0.27, 1.24);
    p(plane, reader, head, 1.36, -210.08, 3.97, 1.15, 1, flat);
    p(box, m.mint, head, 0.89, -212, 0.06, 0.04, 2.72);
  }

  const before = label('83.7 s', '#ffad93', mono, true);
  const seconds = label('83.7 s → 27.1 s', '#fdf7ec', mono, true);
  const pad = label('PAD', '#230b05');
  const result = label('1,767 → 127,714 rows/s · 72.255× · BIT-IDENTICAL', '#87ffe1', mono, true);
  const race = batches();
  scene.add(race.root);
  const baselineRate = label('BASELINE · 1,767 rows/s', '#ffad93', mono);
  const optimizedRate = label('OPTIMIZED · 127,714 rows/s', '#87ffe1', mono);
  const multiplier = label('72.255×', '#87ffe1', mono);
  const flow = m.emerald.clone();
  flow.emissive.set('#00bc80');
  materials.push(flow);

  function throughputRace(t: number) {
    const elapsed = t - fit.result;
    const reveal = ease(0, 0.55, elapsed) * ease(fit.from, fit.from - 0.5, t);
    race.begin();
    race.root.visible = reveal > 0;
    if (!reveal) return;
    // Keep both rulers at the same projected scale throughout the camera drift.
    race.root.position.set(0, 10.55, -54).applyMatrix4(view.matrixWorld);
    race.root.quaternion.copy(view.quaternion);
    const draw = race.put;
    const span = 17;
    const start = 14 - span / 2;
    const ratio = 72.255;
    const travel = elapsed * 21;
    const fill = span * ease(0, 0.95, elapsed);
    const height = 0.84 * reveal;
    baselineRate.opacity = optimizedRate.opacity = reveal;
    for (const side of [-1, 1]) {
      const x = side * 14;
      draw(plane, side < 0 ? baselineRate : optimizedRate, x, 1.55, 0, span, 1.8);
      draw(bar, slate, x, 0, -0.2, span + 0.24, 1.08 * reveal, 0.32);
    }
    const tick = span / ratio;
    draw(bar, m.terracotta, -start - span + travel / ratio + tick / 2, 0, 0, tick, height, 0.2);
    draw(bar, flow, start + fill / 2, 0, 0, fill, height, 0.2);
    for (let pulse = travel % 3.4; pulse < fill + 0.92; pulse += 3.4) {
      const head = Math.min(pulse, fill);
      const width = head - Math.max(0, pulse - 0.92);
      if (width <= 0) continue;
      draw(bar, m.mint, start + head - width / 2, 0, 0.13, width, height * 0.84, 0.07);
      draw(box, m.strip, start + head - width * 0.1, 0, 0.18, width * 0.2, height, 0.04);
    }
    if (t >= fit.gain) {
      multiplier.opacity = reveal * ease(fit.gain, fit.gain + 0.35, t);
      draw(plane, multiplier, 0, 0.8, 0, 10, 2.7);
    }
    race.end();
  }

  const naive = [[5, 1], [3, 3], [7], [4, 2], [1, 5], [2, 2, 1], [6], [4, 2]];
  const blocks = pack(naive.flat());
  const firstGap = blocks.findIndex((item) => item.start > 0);
  const unsorted = naive.flatMap((sizes, row) =>
    sizes.map((size, i) => ({ row, size, start: sizes.slice(0, i).reduce((a, b) => a + b, 0) })),
  );
  const channels: ExtrudeGeometry[] = [];
  const trays = [-1, 1].map((sign) => {
    const packed = sign > 0;
    const x = sign * 11.3;
    const feed = new CubicBezierCurve3(
      new Vector3(sign * 5, 0.14, -215.6),
      new Vector3(sign * 5, 0.14, -224),
      new Vector3(x, 0.14, -233),
      new Vector3(x, 0.14, -244.5),
    );
    // Sweep one unbroken U-section, not a chain of boxes with gaps at the bends.
    const section = new Shape();
    section.moveTo(0, -1.62);
    section.lineTo(-0.2, -1.62);
    section.lineTo(-0.2, -1.78);
    section.lineTo(0.72, -1.78);
    section.lineTo(0.72, 1.78);
    section.lineTo(-0.2, 1.78);
    section.lineTo(-0.2, 1.62);
    section.lineTo(0, 1.62);
    const strips = [-1.7, 1.7].map((edge) => {
      const strip = new Shape();
      strip.moveTo(-0.2, edge - 0.05);
      strip.lineTo(-0.23, edge - 0.05);
      strip.lineTo(-0.23, edge + 0.05);
      strip.lineTo(-0.2, edge + 0.05);
      return strip;
    });
    const sweep = { steps: 96, bevelEnabled: false, extrudePath: feed };
    const channel = new ExtrudeGeometry(section, sweep);
    const lights = new ExtrudeGeometry(strips, sweep);
    channels.push(channel, lights);
    put(channel, m.brass, 0, 0, 0);
    put(lights, m.mint, 0, 0, 0);
    put(plane, shade, x, -1.96, -252, 27, 29, 1, flat);
    put(plane, shadow, x - 0.7, -1.94, -251, 33, 32, 1, flat);
    put(plate, frost, x, -0.99, -252, 19.9, 1.76, 18.84);
    put(plate, m.steel, x, -0.04, -252, 19.5, 0.34, 18.4);
    put(plate, m.glass, x, 0.69, -261.16, 19.7, 2.06, 0.53);
    for (const edge of [-1, 1]) {
      put(plate, m.glass, x + edge * 9.78, 0.69, -252, 0.46, 2.06, 18.82);
      put(plate, frost, x + edge * 5.78, 0.69, -242.84, 7.6, 2.06, 0.54);
      put(box, m.silver, x + edge * 9.78, 1.73, -252, 0.43, 0.044, 18.82);
    }
    const rows = packed ? blocks.filter((item) => item.start === 0).length : naive.length;
    const pitch = 17.6 / rows;
    const rowZ = (row: number) => -260.8 + (row + 0.5) * pitch;
    const title = label(packed ? 'BFD PACKING' : 'NAIVE', '#fffaf0');
    put(plane, title, x, 1.7, -262.5, packed ? 11 : 5.6, 1.86, 1, -0.84);
    return { packed, x, feed, rowZ, pitch, title, items: packed ? blocks : unsorted };
  });

  const order = unsorted.map((_, i) => i).sort((a, b) => unsorted[b].size - unsorted[a].size);
  const queueX = (n: number) => (n < 8 ? -8.9 : 0.85);
  const queueZ = (n: number) => -259.2 + (n % 8) * 2.1;
  function packing(t: number) {
    if (!outlets.root.visible) return;
    const p = transfer.put;
    const rise = outlets.root.scale.y;
    for (const { packed, x, feed, rowZ, pitch, title, items } of trays) {
      title.opacity =
        ease(fit.naive + 0.1, fit.drop, t) *
        (1 - ease(fit.result - 0.35, fit.result, t) + ease(fit.from, fit.from + 0.35, t));
      for (let i = 0; i < 8; i++) {
        const u = ((t - arrow.ipc) * 0.6 + i / 8 + 2) % 1;
        const point = feed.getPointAt(u);
        const tangent = feed.getTangentAt(u);
        p(
          bar,
          ribbon,
          point.x * outlets.root.scale.x,
          2.49 * rise - 2,
          point.z,
          2.88 * outlets.root.scale.x,
          0.7 * rise,
          2.06,
          0,
          Math.atan2(-tangent.x, -tangent.z),
        );
        if (rise === 1)
          marking(ids[i % 3], point.x + downstream.x, 0.87, point.z + downstream.z, 2.24, 1.39);
      }
      if (!packed && t >= fit.fill) {
        naive.forEach((sizes, row) => {
          const gap = (8 - sizes.reduce((a, b) => a + b, 0)) * 2.35;
          const center = x + 9.4 - gap / 2;
          const height = 1.32 * ease(fit.fill, fit.red, t - row * 0.076);
          if (height === 0) return;
          p(
            bar,
            m.terracotta,
            center,
            0.14 + height / 2,
            rowZ(row),
            gap - 0.14,
            height,
            pitch - 0.13,
          );
          p(plane, pad, center, 0.16 + height, rowZ(row), Math.min(gap - 0.2, 2.8), 1.26, 1, flat);
        });
      }
      const sort = ease(fit.sort, fit.longest, t);
      items.forEach(({ size, row, start }, i) => {
        const index = packed ? order[i] : i;
        const arrival = ease(fit.naive, fit.drop, t - index * 0.13);
        if (!arrival) return;
        const long = i < firstGap;
        const delay = (long ? i : i - firstGap) * 0.14;
        const snap = !packed
          ? arrival
          : long
            ? ease(fit.longest, fit.longest + 0.58, t - delay)
            : ease(fit.interlock, fit.interlock + 0.43, t - delay);
        const dx = (start + size / 2) * 2.35 - 9.4;
        let center = x + dx * snap;
        let z = feed.v3.z + (rowZ(row) - feed.v3.z) * snap;
        let y = 0.49 + 0.32 * snap + 3.9 * Math.sin(Math.PI * snap);
        let width = 2.9 + (size * 2.35 - 0.14 - 2.9) * snap;
        if (packed) {
          const left = queueX(index) + sort * (queueX(i) - queueX(index));
          const back = queueZ(index) + sort * (queueZ(i) - queueZ(index));
          const lift = 2.25 + Math.sin(Math.PI * sort) * (1 + i * 0.23);
          center += (left + size * 0.59) * (1 - snap) * arrival;
          z += (back - feed.v3.z) * (1 - snap) * arrival;
          y = 0.49 + lift * arrival * (1 - snap) + 0.32 * snap + 1.7 * Math.sin(Math.PI * snap);
          width += (size * 1.18 - 3.04) * (1 - snap) * arrival;
        }
        const depth = 1.66 + (pitch - 1.8) * snap;
        const height = 0.7 + 0.66 * snap;
        p(
          bar,
          packed && snap ? (long ? ribbon : m.emerald) : m.ceramic,
          center,
          y,
          z,
          width,
          height,
          depth,
        );
        if (packed && snap === 1)
          p(box, m.mint, center, y + height / 2, z + depth * 0.42, width * 0.93, 0.035, 0.048);
      });
      if (packed && t >= fit.name && t < fit.result) {
        const u = ease(fit.name, fit.result, t);
        p(box, m.strip, x, 1.54, -261 + 18 * u, 18.8, 0.06, 0.072);
      }
    }
    if (t >= fit.from) {
      result.opacity = ease(fit.from, fit.from + 0.4, t);
      const final = t >= fit.identical;
      const width = final ? 49 + 1.5 * ease(fit.identical, fit.end, t) : 45;
      p(
        plane,
        result,
        0,
        3.55,
        -266.8,
        width,
        width / 21.5,
        1,
        -0.88,
      );
      if (t >= fit.before) {
        const showAfter = t >= fit.after;
        const badgeW = showAfter ? 18.5 : 9.8;
        p(plane, showAfter ? seconds : before, 0, 2.75, -264.1, badgeW, badgeW / (showAfter ? 8.6 : 4.5), 1, -0.88);
      }
    }
  }
  for (const group of groups) group.end();
  return {
    draw(t: number) {
      if (t >= vector.avx) {
        const { rail } = mistralCinema;
        view.position.copy(rail.position(t));
        view.lookAt(rail.lookAt(t));
        view.updateMatrixWorld();
      }
      const dim =
        ease(python.gil, project.all, t) -
        ease(cache.times, arrow.done, t) +
        ease(arrow.ipc, fit.finally, t);
      gil.opacity =
        1 -
        ease(python.pull, python.waiting, t) +
        ease(python.freeze, python.name, t) -
        ease(python.gil, python.gil + 0.42, t) +
        ease(project.fan, vector.next, t);
      for (const id of ids)
        id.opacity = 1 - ease(arrow.ipc, arrow.ipc + 0.6, t) + ease(fit.finally, fit.naive, t);
      floor.color.copy(warm).lerp(dark, dim);
      deck.root.visible = t >= file.parquet && t < project.unpack;
      raise(deck, ease(file.parquet, python.ready, t));
      simd.root.visible = t >= project.name && t < beltArrival;
      raise(simd, ease(project.name, vector.next, t));
      bpe.root.visible = t >= vector.avx && t < cacheArrival;
      l1.root.visible = t >= merge.acronym && t < fit.naive;
      raise(l1, ease(merge.acronym, cacheArrival, t));
      detour.root.visible = t >= arrow.copy && t < arrow.instead;
      ipc.root.visible = t >= cache.gain && t < fit.naive;
      outlets.root.visible = t >= arrow.ipc;
      raise(outlets, ease(arrow.ipc, fit.finally, t));
      moving.begin();
      documents(t);
      baseline(t);
      projection(t);
      scanner(t);
      encoding(t);
      tokenCache(t);
      transfer.begin();
      memory(t);
      packing(t);
      throughputRace(t);
      transfer.end();
      moving.end();
    },
    dispose() {
      scene.background = background;
      for (const group of groups) group.dispose();
      race.dispose();
      transfer.dispose();
      moving.dispose();
      for (const resource of [
        box,
        plane,
        orb,
        screw,
        disk,
        plate,
        bar,
        ring,
        ...channels,
        ...materials,
        ...textures,
      ])
        resource.dispose();
    },
  };
}
