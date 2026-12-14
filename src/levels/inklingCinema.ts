import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  PlaneGeometry,
  QuadraticBezierCurve3,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { batches } from '../engine/batches';
import { CameraRail, type CameraKey } from '../engine/cameraRail';
import type { CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

// Absolute Scribe word starts in seconds. Chapters open on the pauses before narration.
const duration = 132.0;
const rate = 2.329,
  picture = 6.729,
  workbench = 10.009,
  sramName = 13.129,
  warehouse = 14.409,
  capacity = 14.809,
  farther = 17.049,
  hbmName = 20.649,
  baselineStart = 21.969,
  arcs = [24.289, 25.649, 28.769],
  kernels = 30.969,
  carry = 34.889,
  firstHome = 36.729,
  slowHBM = 37.689,
  haul = 39.089,
  together = 40.249,
  instead = 42.209,
  ribbon = 43.049,
  benchTime = 44.249,
  pass = 45.049,
  intermediate = 46.409,
  fast = 48.249,
  cutTrips = 49.689,
  metric = 51.689,
  shape = 54.329,
  exact = 56.129,
  toBoards = 57.529,
  model = 58.606,
  mixture = 59.859,
  token = 63.006,
  route = 63.606,
  specialist = 64.766,
  launches = 66.526,
  serial = 68.926,
  idle = 70.606,
  batch = 72.526,
  unified = 74.446,
  grouped = 76.286,
  remove = 77.886,
  cpu = 78.366,
  toTank = 78.846,
  training = 79.986,
  saving = 81.326,
  backwardPass = 85.206,
  stack = 86.526,
  filled = 90.926,
  limitTime = 93.766,
  surge = 96.366,
  burst = 101.926,
  crash = 103.646,
  recompute = 105.126,
  saveAll = 108.206,
  planner = 111.446,
  expensive = 112.526,
  drops = 114.766,
  fly = 116.526,
  cutting = 117.766,
  savings = 118.046,
  rescue = 121.246,
  retainedGiB = 123.806,
  geomean = 126.366,
  checks = 129.406,
  greenTime = 131.086;

const beats: CinemaTourSpec['beats'] = [
  {
    title: 'SRAM vs HBM',
    paragraph:
      'Follow the gold token. The math units can reach the little [SRAM] workbench immediately. The much larger [HBM] warehouse sits at the far end of the bridge.',
    start: 0,
    captions: [
      [0.164, 'To see why Inkling-2-Mini runs at only'],
      [rate, '2,414 tokens per second on an H200,'],
      [picture, 'picture the chip as two places:'],
      [8.849, 'a tiny, instant workbench'],
      [10.529, 'sitting right next to the math units,'],
      [12.329, 'called on-chip SRAM,'],
      [13.969, 'and a massive 141-gigabyte warehouse'],
      [farther, '20 times farther away,'],
      [18.929, 'called High-Bandwidth Memory, or HBM.'],
    ],
  },
  {
    title: 'Unfused attention trips',
    paragraph:
      'Each red arc is a write to [HBM] and a read back. Three separate [kernels] leave their temporary results in the warehouse, even though the next step needs them right away.',
    start: 21.889,
    captions: [
      [baselineStart, 'In Halo’s baseline, computing attention’s'],
      [arcs[0], 'relative-position bias,'],
      [arcs[1], 'reordering key-and-value gradients, dK/dV,'],
      [28.649, 'and capping logits with softcap'],
      [30.329, 'happen as three separate programs, or kernels.'],
      [33.449, 'That forces the GPU to carry'],
      [35.129, 'gigabytes of temporary numbers'],
      [firstHome, 'all the way back to slow HBM'],
      [38.889, 'and haul them back to SRAM'],
      [together, 'three times per layer.'],
    ],
  },
  {
    dark: true,
    title: 'On-chip SRAM fusion',
    paragraph:
      'One kernel now passes the numbers directly between steps in [SRAM]. On short 1,000-token documents, this runs 6.338× faster with the same [BF16] arithmetic.',
    start: 41.969,
    captions: [
      [instead, 'Instead, we keep all three operations'],
      [44.049, 'on the workbench in a single fused pass'],
      [intermediate, 'so intermediate numbers never leave fast SRAM.'],
      [cutTrips, 'Cutting those HBM round-trips'],
      [51.209, 'drives a 6.338× speedup'],
      [53.809, 'on short 1,000-token documents'],
      [exact, 'without changing BF16 math.'],
    ],
  },
  {
    dark: true,
    title: 'SonicMoE grouped GEMM',
    paragraph:
      'Watch how much of the left board waits for a turn. On the right, [grouped GEMM] lets the GPU work on all the routed [experts] together, without waiting for the CPU to check the gradient norm.',
    start: 58.5,
    captions: [
      [model, 'Inkling is also a Mixture-of-Experts model,'],
      [61.246, 'meaning each word piece, or token,'],
      [63.406, 'is routed to a handful of specialist sub-networks.'],
      [launches, 'Launching dozens of tiny matrix multiplies'],
      [serial, 'one specialist at a time'],
      [70.246, 'leaves half the GPU idle,'],
      [72.099, 'so we batch every active expert'],
      [73.886, 'into one unified GPU wave,'],
      [76.086, 'called SonicMoE grouped GEMM,'],
      [77.779, 'and remove CPU pauses.'],
    ],
  },
  {
    title: 'The 32K memory wall',
    paragraph:
      'The red line marks the 141 GiB limit. Five medium 4,000-token documents leave only 4.4 GiB free. One massive 32,000-token document, roughly a 50-page book, needs more space for saved [activations] than the H200 has.',
    start: 79.866,
    captions: [
      [training, 'During training, the GPU'],
      [saving, 'saves every layer’s intermediate scratchwork'],
      [83.646, 'so it can compute gradients on the backward pass.'],
      [86.246, 'With five medium 4,000-token documents'],
      [88.726, 'trained at once, that stack already fills'],
      [filled, '136.6 of the H200’s 141 gigabytes.'],
      [95.699, 'And when you feed one massive'],
      [97.206, '32,000-token document,'],
      [99.286, 'roughly a 50-page book in a single pass,'],
      [101.806, 'it bursts straight through the ceiling'],
      [103.446, 'and crashes Out of Memory.'],
    ],
  },
  {
    dark: true,
    title: 'TapeSAC selective checkpointing',
    paragraph:
      '[TapeSAC] keeps the costly attention results and rebuilds cheaper ones as needed. The whole book now fits in 106.1 GiB. The geometric mean speedup is 4.064×, with all seven [parity checks] passing.',
    start: 105.046,
    captions: [
      [recompute, 'Recomputing everything from scratch wastes speed,'],
      [108.006, 'while saving everything crashes.'],
      [109.993, 'Our cost-aware planner, called TapeSAC,'],
      [112.179, 'keeps the expensive attention outputs in memory'],
      [114.526, 'and drops cheap pointwise scratchwork'],
      [116.366, 'to recompute on the fly,'],
      [cutting, 'cutting 29.8 gigabytes on five-document batches,'],
      [rescue, 'rescuing that full 32,000-token book'],
      [123.646, 'at 106.1 gigabytes,'],
      [125.699, 'and delivering a 4.064× average speedup'],
      [128.886, 'with all 7/7 accuracy checks green.'],
    ],
  },
];
// The player takes chapter-relative offsets, not absolute media time.
for (const beat of beats) for (const caption of beat.captions) caption[0] -= beat.start;

function shot(t: number, position: CameraKey['position'], lookAt: CameraKey['lookAt']): CameraKey {
  return { t, position, lookAt, fov: 24 };
}

export const inklingCinema: CinemaTourSpec = {
  id: 'opt-inkling',
  track: 2,
  title: 'How Inkling fits 32K on one H200',
  duration,
  audio: {
    voiceover: '/audio/opt-inkling-vo.mp3',
    music: '/audio/inkling-score.mp3',
    musicVolume: 0.16,
  },
  beats,
  glossary: {
    SRAM: 'Static random-access memory. A small store on the chip where nearby math units can share data.',
    HBM: 'High-bandwidth memory. It holds much more data than SRAM, but reaching it takes longer.',
    kernels: 'Programs the GPU runs on many pieces of data at once.',
    BF16: 'A 16-bit format for representing numbers during training.',
    experts: 'Specialist networks. A router chooses which ones process each token.',
    'grouped GEMM':
      'A way to launch several matrix multiplications together, even when their sizes differ.',
    activations:
      'Intermediate results that training can reuse when working backward to update the model.',
    TapeSAC:
      'A planner that chooses which results to save and which to calculate again during the backward pass.',
    'parity checks':
      'Tests that compare the optimized calculation with the original to check that their results agree.',
  },
  rail: new CameraRail([
    // One pullback reveals the bridge. Hold its full span through all three trips.
    shot(0, [12, 10, 22], [0, 1.5, -1.6]),
    shot(picture, [15, 10, 22], [0, 1.5, -1.6]),
    shot(warehouse, [47, 16, 17], [0, 3.4, -10.7]),
    shot(beats[1].start, [51, 18, 17], [0, 4, -11]),
    shot(beats[2].start, [51, 15, 10], [0, 4, -11]),
    // Follow the work back to SRAM, then keep the same stage for the matched cuts.
    shot(intermediate, [29, 11, 17], [0, 1.4, -3]),
    shot(metric, [6, 9, 20.5], [0, 1.4, -1.6]),
    shot(beats[3].start, [0, 9, 20.5], [0, 1.4, -1.6]),
    shot(beats[4].start, [0, 13, 17.6], [0, 1.4, -1.6]),
    shot(beats[5].start, [4, 9, 22], [0, 2, -1.6]),
    shot(rescue, [4, 9, 21.5], [0, 2, -1.6]),
    shot(duration, [6, 7, 18], [2, 1.4, -1.6]),
  ]),
  mount: mountInkling,
};

const flat = -Math.PI / 2;
function ease(start: number, end: number, t: number) {
  const u = clamp((t - start) / (end - start), 0, 1);
  return u * u * (3 - 2 * u);
}

function mountInkling(...[scene, m]: Parameters<CinemaTourSpec['mount']>) {
  const hardware = batches(),
    depot = batches(),
    moving = batches(),
    notes = batches();
  const put = hardware.put,
    store = depot.put,
    p = moving.put,
    n = notes.put;
  scene.add(hardware.root, moving.root, notes.root, depot.root);
  const box = new BoxGeometry(),
    plane = new PlaneGeometry(),
    plate = new RoundedBoxGeometry(1, 1, 1, 2, 0.028),
    cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.065),
    disc = new CylinderGeometry(1, 1, 1, 48),
    ball = new SphereGeometry(1, 24, 16);
  const floor = new MeshBasicMaterial(),
    paper = new Color('#fff3e3'),
    night = new Color('#202327');
  const owned: { dispose(): void }[] = [box, plane, plate, cube, disc, ball, floor];
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d')!);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    map.generateMipmaps = true;
    map.minFilter = LinearMipmapLinearFilter;
    const mat = new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    owned.push(map, mat);
    return mat;
  }
  const ink = '#191b1c',
    white = '#fffdf8',
    mint = '#8affdf',
    gold = '#f8cf8b';
  const display = "'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
  const mono = "'JetBrains Mono Variable', ui-monospace, monospace";
  function label(text: string, color = white, weight = 600, badge = false) {
    const w = 2 * (text.length * 58 + 80);
    return paint(w, 256, (c) => {
      if (badge) {
        c.fillStyle = '#fffaf1';
        c.beginPath();
        c.roundRect(4, 4, w - 8, 248, 124);
        c.fill();
        c.strokeStyle = '#877b70';
        c.lineWidth = 6;
        c.stroke();
      }
      c.fillStyle = color;
      const technical = /[0-9]|dK\/dV|^HBM$|^REL-BIAS$|^SOFTCAP$/.test(text);
      const dark = [ink, '#005744', '#a53116', '#982d17', '#ad301b'].includes(color);
      c.font = weight + (badge ? ' 144px ' : ' 184px ') + (technical ? mono : display);
      c.letterSpacing = '0.03em';
      c.shadowColor = dark ? 'rgba(248,246,240,0.75)' : 'rgba(8,10,16,0.65)';
      c.shadowBlur = dark ? 8 : 10;
      c.shadowOffsetY = dark ? 0 : 3;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, w / 2, 136, w - 76);
    });
  }
  function halo(color: string, opacity: number) {
    const mat = paint(128, 128, (c) => {
      const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      // The Gaussian is below one alpha step before the transparent gutter.
      for (let i = 0; i < 32; i++) {
        const r = (0.65 * i) / 32;
        const alpha = Math.round(255 * Math.exp(-18 * r * r));
        gradient.addColorStop(r, color + alpha.toString(16).padStart(2, '0'));
      }
      gradient.addColorStop(0.65, color + '00');
      c.fillStyle = gradient;
      c.fillRect(0, 0, 128, 128);
    });
    mat.opacity = opacity;
    if (color !== '#0c0907') mat.blending = AdditiveBlending;
    return mat;
  }
  const shadow = halo('#0c0907', 0.82),
    softbox = halo('#fff1df', 0.18),
    green = halo('#1fffc2', 0.16),
    amber = halo('#ffb347', 0.22),
    red = halo('#ff3618', 0.2);
  const contact = paint(512, 512, (c) => {
    c.shadowColor = '#120e0a';
    c.shadowBlur = 26;
    c.shadowOffsetX = 512;
    c.fillRect(-452, 60, 392, 392);
  });

  const signs = [-1, 1];
  const deck = m.silver.clone(),
    railBed = m.steel.clone(),
    crystal = m.jadeGlass.clone();
  crystal.color.set('#1e8980');
  crystal.emissive.set('#003832');
  crystal.roughness = 0.24;
  crystal.opacity = 0.53;
  crystal.envMapIntensity = 0.12;
  crystal.onBeforeCompile = m.jadeGlass.onBeforeCompile;
  const boardCut = (toBoards + beats[3].start) / 2;
  const tankCut = (toTank + beats[4].start) / 2;
  const dissolve = new MeshBasicMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const darkSteel = new Color('#242831');
  owned.push(deck, railBed, crystal, dissolve);
  function plinth(put: typeof hardware.put, x: number, z: number, w: number, d: number) {
    put(plane, shadow, x - 0.3, 0.01, z + 0.45, w * 1.85, d * 1.85, 1, flat);
    put(plane, contact, x - 0.15, 0.02, z + 0.23, w * 1.36, d * 1.36, 1, flat);
    put(plate, m.steel, x, 0.34, z, w, 0.66, d);
    put(plate, m.obsidian, x, 0.72, z, w - 0.34, 0.18, d - 0.34);
    put(plate, m.aluminum, x, 0.88, z, w, 0.16, d);
    for (const side of signs)
      for (const edge of signs)
        put(
          disc,
          m.steel,
          x + side * (w / 2 - 0.38),
          0.97,
          z + edge * (d / 2 - 0.38),
          0.085,
          0.03,
          0.085,
        );
  }
  // The bench, bridge and depot stay in the same coordinate system for all three passes.
  plinth(put, 0, -1.6, 11, 8);
  put(plate, deck, 0, 1.1, -1.25, 9.55, 0.29, 5.85);
  put(plane, shadow, 0, 1.26, 0, 12, 5, 1, flat);
  put(plate, crystal, 0, 1.97, 0, 8.8, 0.46, 3.15);
  put(plate, m.jadeGlass, 0, 2.16, 0, 8.78, 0.068, 3.12);
  for (const s of signs) {
    put(plate, m.aluminum, s * 3.6, 1.51, 0, 0.45, 0.54, 2.78);
    put(box, m.jadeGlass, s * 3.6, 1.51, 1.41, 0.47, 0.55, 0.06);
  }
  for (let i = -15; i <= 15; i++) {
    put(box, m.emerald, i * 0.26, 1.98, 0, 0.23, 0.32, 2.98);
    put(box, m.brass, i * 0.26, 1.69, 1.32, 0.12, 0.1, 0.28);
  }
  plinth(store, 0, -22, 10.4, 9);
  for (const s of signs) store(box, m.silver, s * 1.26, 1.77, -11.3, 0.1, 0.22, 15.3);
  store(plane, shadow, 0, 0.03, -11.6, 7, 22, 1, flat);
  store(plate, m.steel, 0, 1.46, -11.3, 2.64, 0.42, 15.2);
  store(box, railBed, 0, 1.68, -11.3, 2.38, 0.045, 15.2);
  store(plate, m.obsidian, 0, 1.12, -22, 8.7, 0.31, 7.46);
  store(plate, m.steel, 0, 4.43, -22, 7.96, 6.34, 6.6);
  for (let j = 0; j < 5; j++) {
    const y = 1.92 + j * 1.26;
    for (const s of signs) {
      store(plate, m.glass, s * 4, y, -22, 0.14, 1.11, 6.52);
      for (let i = -4; i <= 4; i++)
        store(box, m.aluminum, s * 4.04, y, -22 + i * 0.72, 0.13, 1.11, 0.055);
    }
    store(plate, m.glass, 0, y, -18.67, 7.97, 1.1, 0.13);
    for (let i = -5; i <= 5; i++) store(box, m.aluminum, i * 0.72, y, -18.6, 0.056, 1.1, 0.13);
    store(
      plate,
      j === 0 || j === 4 ? m.terracotta : m.aluminum,
      0,
      y + (j === 0 ? -0.59 : 0.59),
      -22,
      8.23,
      0.13,
      6.92,
    );
  }
  for (const s of signs) {
    store(plate, m.silver, s * 1.54, 4.47, -18.48, 0.36, 6.5, 0.42);
    store(plate, m.aluminum, 4.12, 4.47, -22 + s * 0.5, 0.31, 6.5, 0.9);
  }
  for (let i = -1; i <= 1; i++)
    for (const j of signs) store(plate, m.silver, i * 2.73, 7.77, -22 + j * 1.71, 2.71, 0.19, 3.4);
  store(box, m.obsidian, 0, 2.44, -18.46, 2.82, 2.33, 0.42);
  store(box, railBed, 0, 3.63, -18.44, 2.91, 0.14, 0.5);
  store(plane, label('HBM'), 0, 3.16, -18.21, 1.5, 0.6);
  for (let i = 0; i < 15; i++)
    for (const side of signs)
      store(box, m.steel, side * 1.08, 1.707, -4.4 - i * 0.94, 0.14, 0.02, 0.045);

  const cores = label('TENSOR CORES', ink),
    tokenTag = label('TOKEN', ink, 600, true),
    throughput = label('2,414 tok/s', ink),
    sram = label('228 KB SRAM', '#005744'),
    hbm = label('141 GiB HBM', ink),
    latency = label('20× FARTHER', '#a53116'),
    trips = label('3 ROUND-TRIPS / LAYER', '#a53116', 600, true),
    stages = ['REL-BIAS', 'dK/dV', 'SOFTCAP'].map((s) => label(s)),
    bench = label('SRAM WORKBENCH', mint),
    oneTrip = label('1 TRIP', mint),
    speedup = label('6.338×', mint),
    atShape = label('AT 1K×1'),
    bf16 = label('EXACT BF16', gold);

  for (let i = -4; i <= 4; i++) {
    store(box, m.steel, i * 0.24, 1.71, -11.3, 0.15, 0.025, 14.5);
    store(box, m.brass, i * 0.24, 1.73, -11.3, 0.018, 0.01, 14.5);
  }
  for (const s of signs) store(box, m.brass, s * 1.32, 2.46, -18.21, 0.055, 2.15, 0.06);
  const ignite = [ribbon, 43.729, benchTime, pass];
  const paths = ['1. RELATIVE BIAS', '2. dK/dV REORDER', '3. LOGIT SOFTCAP'].map((text, i) => {
    const curve = new QuadraticBezierCurve3(
      new Vector3(0, 2.5, 0),
      new Vector3(0, 13.6 - i * 3.45, -9.12),
      new Vector3(0, 2.48, -18.24),
    );
    const tube = new TubeGeometry(curve, 72, 0.055, 8, false);
    const glow = m.laser.clone();
    const aura = new TubeGeometry(curve, 72, 0.14, 8, false);
    const haze = m.laser.clone();
    haze.transparent = true;
    haze.depthWrite = false;
    glow.transparent = true;
    glow.depthWrite = false;
    owned.push(tube, glow, aura, haze);
    return { curve, tube, glow, aura, haze, tag: label(text, ink, 500, true) };
  });

  // Place callouts in a plane parallel to the rail camera. Units are % of the 16:9 frame height.
  const point = new Vector3(),
    glint = new Vector3();
  function tag(mat: MeshBasicMaterial, x: number, y: number, size: number, opacity: number) {
    mat.opacity = opacity;
    if (opacity > 0) {
      const { width, height } = mat.map!.image;
      n(plane, mat, x, y, 0, (size * width) / height, size);
    }
  }
  const leader = new MeshBasicMaterial({ transparent: true, depthWrite: false });
  owned.push(leader);
  function project(x: number, y: number, z: number) {
    point.set(x, y, z);
    moving.root.localToWorld(point);
    notes.root.worldToLocal(point);
    return point.multiplyScalar(1 / (1 - point.z / notesDistance));
  }
  function pin(x: number, y: number, z: number, endX: number, endY: number) {
    const { x: ax, y: ay } = project(x, y, z);
    const mid = endX + Math.sign(ax - endX) * 3;
    n(plane, leader, (endX + mid) / 2, endY, 0, 3.1, 0.17);
    n(
      plane,
      leader,
      (mid + ax) / 2,
      (endY + ay) / 2,
      0,
      Math.hypot(ax - mid, ay - endY),
      0.24,
      1,
      0,
      0,
      Math.atan2(ay - endY, ax - mid),
    );
    n(ball, leader, ax, ay, 0, 0.43, 0.43, 0.43);
  }
  let notesDistance = 0;
  function memory(t: number) {
    const fusion = ease(instead, ribbon, t);
    const near = ease(workbench, 11.009, t) - ease(warehouse, 15.289, t);
    const far = ease(capacity, 16.409, t) - ease(hbmName, 21.049, t);
    const pulse = reduced ? 1 : 0.5 + 0.5 * Math.sin(t * 5);
    deck.color.copy(m.silver.color).lerp(darkSteel, fusion);
    // Grow and retract the whole route from the bench end of the bridge.
    const lift = ease(warehouse, 16.409, t) - ease(42.849, benchTime, t);
    depot.root.visible = lift > 0;
    depot.root.scale.setScalar(lift);
    depot.root.position.z = -4 * (1 - lift);
    crystal.emissiveIntensity = 1 + 4 * near + 1.3 * fusion;
    leader.color.set(ink);
    if (t < beats[1].start) {
      const intro = 1 - ease(picture, 7.689, t);
      tag(cores, 0, 34, 5.7, intro * (1 - ease(2.089, rate, t)));
      tag(throughput, 0, 34, 9.8 + 0.35 * pulse, intro * ease(rate, 3.049, t));
      if (near) {
        p(plane, green, 0, 2.23, 0, 12 * near, 5, 1, flat);
        p(box, m.mint, 0, 2.16, 1.58, 8.53 * near, 0.034, 0.036);
        tag(sram, -38, 31, 6.2 + ease(sramName, warehouse, t), near);
      }
      if (far) {
        p(plane, amber, 0, 2.45 * lift, -4 - 14.1 * lift, 6 * far, 5 * lift);
        tag(hbm, 1, 30, 6, far);
        const distance = ease(farther, 17.849, t) * far;
        tag(latency, 1, 23, 4.65, distance);
        leader.opacity = far;
        if (t >= 16.409) pin(-3.95, 6.5, -18.35, 20, 30);
        for (let j = 0; j < 20 * distance; j++)
          p(box, m.gold, 0, 1.78, -4.44 - 0.7 * j, 0.34, 0.065, 0.5);
      }
    }
    for (let i = -1; i <= 1; i++)
      for (const s of signs) {
        const x = i * 2.5 + s * 0.55,
          y = 1.97 - 1.6 * fusion;
        p(cube, m.steel, x, y, -2.9, 1.04, 1.42, 1.57);
        p(plate, deck, x, y + 0.08, -2.9, 0.94, 1.38, 1.61);
        p(box, m.brass, x, y + 0.73, -2.9, 0.97, 0.06, 1.64);
        for (let j = -2; j <= 2; j++) {
          p(box, m.silver, x + j * 0.18, y + 0.88, -2.9, 0.115, 0.24, 1.55);
          p(box, m.gold, x + j * 0.18, y + 0.77, -2.112, 0.07, 0.08, 0.025);
        }
        if (t >= 4.369 && t < picture) {
          const sweep = ease(4.369, 5.609, t);
          const light = 1 - ease(0, 1.8, Math.abs(x + 4.8 - 9.6 * sweep));
          if (light) p(plane, amber, x, y + 1.02, -2.9, 2.6 * light, 3.2, 1, flat);
        }
        if (near) {
          const u = ((t - workbench) * (reduced ? 1 : 3.6) + 2 + x * 0.29) % 1;
          p(box, m.emerald, x, 2.2, -1.83, 0.055, 0.04, 0.55);
          p(box, m.strip, x, 2.24 + 0.78 * u, -0.35 - u * 3.1, 0.092 * near, 0.07, 0.55, 0.245);
          p(plane, green, x, 3.01, -2.9, 1.85 * near * u, 2.35, 1, flat);
        }
      }

    const cross = 1 - ease(instead, 42.849, t);
    tag(trips, 23, -26.5, 6.25, ease(together, 40.569, t) * cross);
    const move = ease(picture, workbench, t);
    const pos = point.set(0, 3.39 - 0.91 * move + 0.08 * pulse, -2.9 + 2.9 * move);
    const r = (0.56 - 0.12 * move + 0.045 * pulse) * (1 - fusion);
    function coin(x: number, y: number, z: number, primary: boolean) {
      p(disc, m.brass, x, y, z, r, 0.53 * r, r);
      p(disc, m.gold, x, y, z, r * 1.01, 0.067 * r, r * 1.01);
      p(disc, m.gold, x, y + 0.27 * r, z, r * 0.88, r * 0.04, r * 0.88);
      p(disc, m.brass, x, y + 0.3 * r, z, r * 0.75, r * 0.05, r * 0.75);
      for (let j = -1; j <= 1; j++)
        p(box, m.warm, x + j * 0.31 * r, y + 0.34 * r, z, 0.16 * r, 0.05 * r, r * (j ? 0.7 : 1.06));
      p(plane, amber, x, y + 0.15, z, 4 * r, 4 * r, 1, 0, move * 0.96);
      if (primary) {
        const anchor = project(x, y, z);
        // Clear the HBM sign while the coin waits at the warehouse door.
        const gap = 6.5 + ease(-12, -18, z);
        tag(tokenTag, anchor.x, anchor.y + gap, 4.8, cross);
      }
    }
    if (t < arcs[0] || (t >= firstHome && r)) coin(pos.x, pos.y, pos.z, true);

    const pills = ease(21.049, beats[1].start, t) * cross;
    // Each write waits at the depot before its read. Reveal only the rail already traversed.
    for (const [i, path] of paths.entries()) {
      const start = arcs[i];
      tag(path.tag, (i - 1) * 47, 33, 5.6, pills);
      if (!cross || t < start) continue;
      const arrive = [kernels, 35.129, slowHBM][i],
        leave = [33.449, 35.969, haul][i],
        home = [firstHome, 39.689, together][i];
      const outbound = (ease(start, arrive, t) + clamp((t - start) / (arrive - start), 0, 1)) / 2;
      const active = t < home ? 1 : 0;
      const count = Math.ceil(72 * outbound) * 8 * 6;
      path.tube.setDrawRange(0, count);
      path.aura.setDrawRange(0, count);
      path.glow.color.set('#b13921').multiplyScalar(1 + active * 1.4);
      path.glow.opacity = (0.85 + active * 0.15) * cross;
      path.haze.opacity = (0.07 + 0.13 * active) * cross;
      p(path.tube, path.glow, 0, 0, 0);
      p(path.aura, path.haze, 0, 0, 0);
      if (!active) continue;
      const travel = outbound - ease(leave, home, t);
      path.curve.getPoint(travel, pos);
      coin(pos.x, pos.y, pos.z, i === 0);
      const cargo = ease(carry, 35.129, t);
      for (let j = 1; j <= 6; j++) {
        const u = travel - (j + 0.4) * 0.032;
        if (u <= 0 || u >= 1) continue;
        path.curve.getPoint(u, glint);
        const size = 0.29 + 0.12 * cargo;
        p(cube, m.terracotta, glint.x, glint.y, glint.z, size, size, size);
        p(box, m.laser, glint.x, glint.y, glint.z, size + 0.02, 0.055, size + 0.02);
      }
      if (t >= arrive && t < leave) {
        p(plane, red, 0, 2.45, -18, 5, 5);
        for (const s of signs) p(box, m.laser, s * 1.32, 2.45, -18.15, 0.09, 2.15, 0.08);
      }
    }
    if (!fusion) return;
    const reveal = ease(ribbon, 43.729, t) - ease(toBoards, boardCut, t);
    tag(bench, 0, 31, 5.5, reveal * (1 - ease(48.649, cutTrips, t)));

    let span = 0;
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 2.83,
        h = 1.42 * fusion,
        light = ease(ignite[i], ignite[i + 1], t);
      span += 2.32 * light;
      p(plate, crystal, x, 2.2 + h / 2, 0, 1.83, h, 1.5);
      p(plate, m.steel, x, 2.24, 0, 1.85, 0.08, 1.52);
      p(plate, m.obsidian, x, 2.2 + h * 0.32, 0.747, 1.76, 0.52 * fusion, 0.045);
      if (light) {
        p(plate, m.emerald, x, 2.2 + h - 0.06, 0, 1.78, 0.095, 1.44);
        p(box, m.mint, x, 2.2 + h - 0.07, 0.76, 1.74 * light, 0.055, 0.04);
        p(plane, green, x, 2.21, 0, 4 * light, 4, 1, flat);
        p(plane, green, x, 3.2, 0.78, 2.6 * light, 2.2);
      }
      stages[i].opacity = reveal;
      p(plane, stages[i], x, 2.2 + h * 0.32, 0.78, 1.6, 0.415);
    }
    if (span) {
      const x = (span - 6.96) / 2;
      p(plate, m.jadeGlass, x, 3.14, 0, span, 0.36, 0.55);
      p(box, m.mint, x, 3.14, 0, span, 0.14, 0.29);
      p(box, m.strip, x, 3.14, 0.15, span, 0.04, 0.024);
      p(plane, green, x, 3.14, 0, span * 1.25, 1.25);
      const speed = reduced ? 2 : 3.2;
      const phase = (t - ribbon) * speed + (reduced ? 0 : Math.max(0, t - fast) * 3.2);
      for (let j = 0; j < 7; j++) {
        const dx = (phase + j * 0.995) % 6.96;
        if (dx < span) p(plate, j % 2 ? m.gold : m.strip, dx - 3.48, 3.14, 0.27, 0.34, 0.23, 0.21);
      }
    }
    const score = ease(cutTrips, 50.089, t) * reveal;
    const gain = ease(metric, 52.249, t);
    tag(oneTrip, -41 * ease(cutTrips, metric, t), 28, 5.6, score);
    tag(speedup, 0, 30, 9.6, gain * reveal);
    tag(atShape, 0, 23, 4.2, ease(shape, 55.569, t) * reveal);
    tag(bf16, 41, 28, 5.6, ease(exact, 56.729, t) * reveal);
  }

  const baseline = label('BASELINE MOE'),
    sonic = label('SONICMOE GROUPED GEMM', mint),
    single = label('ONE EXPERT AT A TIME', white, 500),
    wait = label('~50% GPU IDLE', gold),
    wave = label('1 UNIFIED GPU WAVE', mint),
    sync = label('CPU SYNC STALL', '#ff957d'),
    cleared = label('NO CPU SYNC STALL', mint);
  const angle = Math.PI / 4;
  const experts = [
    [-2.5, -2.5],
    [-0.5, -2.5],
    [2.5, -2.5],
    [2.5, -0.5],
    [2.5, 2.5],
    [0.5, 2.5],
    [-2.5, 2.5],
    [-2.5, 0.5],
  ];
  const fireTimes = [launches, 67.326, 67.886, serial, 69.606, 70.246, 70.926, 71.486, 72.099];
  function boards(t: number) {
    const opacity = ease(model, mixture, t) - ease(toTank, tankCut, t);

    const gather = ease(73.086, unified, t),
      lock = ease(unified, 75.006, t),
      fireAll = ease(75.006, 75.646, t);
    tag(baseline, -39, 27, 5.35, opacity);
    tag(sonic, 39, 27, 5.1, opacity * ease(grouped, 76.926, t));
    tag(single, -39, -28, 4.25, ease(launches, 67.006, t) - ease(70.246, idle, t));
    tag(wait, -39, -28, 5.3, ease(idle, 70.926, t) * (1 - ease(batch, 72.766, t)));
    tag(wave, 39, -28, 4.65, fireAll - ease(76.926, 77.246, t));
    const strike = ease(remove, cpu, t);
    const pause = ease(77.246, remove, t) - strike;
    tag(sync, 39, -28, 4.65, pause);
    if (pause && strike) {
      leader.color.set(mint);
      leader.opacity = pause;
      n(plane, leader, 39 - 17 * (1 - strike), -28, 0, 34 * strike, 0.47);
    }
    tag(cleared, 39, -28, 4.65, opacity * ease(cpu, toTank, t));
    for (const side of signs) {
      const right = side > 0,
        x = 25 + side * 6.5;
      // Coordinates on both dies use the same 45-degree grid.
      function tile(
        mat: Material,
        u: number,
        v: number,
        y: number,
        w: number,
        h: number,
        d: number,
      ) {
        p(
          plate,
          mat,
          x + (u + v) * Math.SQRT1_2,
          y,
          -2 + (v - u) * Math.SQRT1_2,
          w,
          h,
          d,
          0,
          angle,
        );
      }
      p(plane, contact, x - 0.15, 0.02, -1.8, 8.35, 8.35, 1, flat, angle);
      p(plane, shadow, x, 0.01, -2, 12, 9, 1, flat);
      tile(m.steel, 0, 0, 0.23, 6.24, 0.45, 6.24);
      tile(m.aluminum, 0, 0, 0.47, 6.14, 0.07, 6.14);
      tile(m.obsidian, 0, 0, 0.52, 6.08, 0.07, 6.08);
      for (let i = -3.5; i <= 3.5; i++)
        for (let j = -3.5; j <= 3.5; j++) {
          tile(m.steel, i * 0.742, j * 0.742, 0.61, 0.674, 0.13, 0.674);
          if (right && fireAll) {
            const front = ((t - 75.006) * (reduced ? 0.55 : 1.15)) % 1;
            const intensity = Math.max(0, 1 - Math.abs(Math.hypot(i, j) - front * 6) / 1.4);
            tile(crystal, i * 0.742, j * 0.742, 0.69, 0.674, 0.19 * fireAll, 0.674);
            if (intensity) tile(m.mint, i * 0.742, j * 0.742, 0.792, 0.54, 0.018, intensity * 0.54);
          }
        }
      const routing = ease(route, specialist, t);
      if (!right && t >= token && t < launches) {
        const r = 0.39 * (ease(token, route, t) - ease(65.326, launches, t));
        p(disc, m.brass, x, 1.31, -2, r, 0.64 * r, r);
        p(disc, m.gold, x, 1.31 + 0.34 * r, -2, 0.84 * r, 0.05, 0.84 * r);
        p(plane, amber, x, 1.5, -2, 6 * r, 6 * r, 1, flat);
      }
      for (const [i, [u, v]] of experts.entries()) {
        const a = u * 0.742,
          b = v * 0.742;
        if (!right) {
          const fire = Math.sin(Math.PI * ease(fireTimes[i], fireTimes[i + 1], t));
          const dx = (a + b) * Math.SQRT1_2,
            dz = (b - a) * Math.SQRT1_2;
          if (routing && t < launches) {
            const length = Math.hypot(dx, dz) * routing;
            p(
              box,
              m.brass,
              x + (dx * routing) / 2,
              0.76,
              -2 + (dz * routing) / 2,
              length,
              0.04,
              0.044,
              0,
              -Math.atan2(dz, dx),
            );
            const r = 0.112 * (1 - ease(specialist, 65.326, t));
            if (r) p(ball, m.gold, x + dx * routing, 1.41, -2 + dz * routing, r, r, r);
          }
          tile(m.aluminum, a, b, 0.72, 0.7, 0.12, 0.7);
          tile(m.steel, a, b, 1.06, 0.61, 0.57, 0.61);
          tile(m.aluminum, a, b, 1.35, 0.54, 0.03, 0.54);
          if (fire > 0.001) {
            tile(m.brass, a, b, 1.06 + 0.12 * fire, 0.62, 0.59, 0.62);
            tile(m.warm, a, b, 1.37 + 0.12 * fire, 0.56, 0.05, 0.56);
            // Spill sits just above the tiles; the HDR cap supplies the bloom.
            p(plane, amber, x + dx, 0.68, -2 + dz, 2.4 * fire, 2.4 * fire, 1, flat);
          }
        } else {
          const ux = a + (((i % 4) - 1.5) * 0.77 - a) * gather;
          const vz = b + ((Math.floor(i / 4) - 0.5) * 0.77 - b) * gather;
          const h = 1.08 + Math.sin(Math.PI * gather) * (reduced ? 0.28 : 0.88);
          tile(
            lock ? m.emerald : m.steel,
            ux,
            vz,
            h,
            0.62 + 0.15 * gather,
            0.56,
            0.62 + 0.15 * gather,
          );
          tile(m.jadeGlass, ux, vz, h + 0.28, 0.62 + 0.15 * gather, 0.085, 0.62 + 0.15 * gather);
          if (fireAll) {
            const size = fireAll * (reduced ? 0.64 : 0.6 + 0.09 * Math.cos((t - grouped) * 7));
            tile(m.mint, ux, vz, h + 0.33, size, 0.04, size);
          }
        }
      }
      if (right && gather) {
        const a = 1.65 + (1 - lock),
          b = 0.88 + (1 - lock),
          y = 1.06 + (reduced ? 0.35 : 1.65) * (1 - lock);
        for (const s of signs) {
          tile(m.brass, s * a, 0, y, 0.21, 0.65 * gather, 2 * b + 0.18);
          tile(m.brass, 0, s * b, y, 2 * a, 0.65 * gather, 0.21);
          if (lock) {
            tile(m.warm, s * a, 0, y + 0.33, 0.055 * lock, 0.02, 2 * b);
            tile(m.warm, 0, s * b, y + 0.33, 2 * a, 0.02, 0.055 * lock);
          }
        }
        if (fireAll) p(plane, green, x, 1.48, -2, 7 * fireAll, 5 * fireAll, 1, flat, angle);
      }
    }
  }
  const limit = label('H200 VRAM · 141 GiB LIMIT', '#982d17'),
    saved = label('SAVED ACTIVATIONS', ink),
    backward = label('BACKWARD PASS', ink, 500),
    full = label('136.6 GiB', ink),
    room = label('4.4 GiB LEFT', '#a53116'),
    oom = label('32K OOM', '#ad301b'),
    small = label('4K×5'),
    documents = label('5 DOCS × 4,000 TOKENS'),
    large = label('32K×1'),
    book = label('1 BOOK · 32,768 TOKENS'),
    slow = label('RECOMPUTE ALL', gold),
    excess = label('SAVE ALL', '#ff9375'),
    tape = label('TAPESAC', gold),
    drop = label('DROP & RECOMPUTE'),
    cheap = label('POINTWISE OPS', white, 500),
    keep = label('KEEP', mint),
    costly = label('ATTENTION OUTPUTS', white, 500),
    freed = label('−29.8 GiB', mint),
    used = label('106.1 GiB', gold),
    rescued = label('32K RESCUED', mint),
    result = label('4.064×', white),
    mean = label('GEOMEAN', white, 500),
    parity = label('7/7 PARITY PASS', mint);
  const falls = [
    saving,
    81.726,
    82.086,
    82.366,
    82.926,
    83.646,
    84.166,
    84.406,
    84.846,
    backwardPass,
    85.566,
    stack,
    87.246,
    88.366,
    89.086,
    90.126,
  ];
  const frost = m.glass.clone();
  frost.color.set('#8bb4be');
  frost.opacity = 0.29;
  frost.envMapIntensity = 0.12;
  const reflection = paint(512, 64, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 0);
    for (const [stop, opacity] of [
      [0, 0.22],
      [0.025, 0.03],
      [0.2, 0.07],
      [0.21, 0.015],
      [0.7, 0],
      [0.92, 0.05],
      [1, 0.15],
    ])
      g.addColorStop(stop, 'rgba(207,238,244,' + opacity + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 64);
  });
  const clay = m.terracotta.clone();
  clay.emissive.set('#bf3c23');
  clay.color.set('#cc4f30');
  clay.onBeforeCompile = m.ceramic.onBeforeCompile;
  owned.push(clay);
  const savedGlass = m.jadeGlass.clone();
  savedGlass.opacity = 0.58;
  savedGlass.color.set('#178e79');
  savedGlass.envMapIntensity = 0.1;
  const glassEdge = m.strip.clone();
  glassEdge.transparent = true;
  glassEdge.opacity = 0.52;
  glassEdge.depthWrite = false;
  owned.push(frost, savedGlass, glassEdge);
  const base = 0.45,
    height = 8.6,
    retained = (height * 106.1) / 141,
    high = (height * 136.6) / 141;
  function tank(t: number) {
    const plan = ease(planner, expensive, t);
    const half = 4.24 - 1.54 * plan,
      depth = 2.07,
      top = 9.74;
    const show = ease(training, 80.686, t) - ease(104.286, recompute, t);
    const finish = ease(expensive, 113.246, t);
    p(plane, shadow, 49.6, 0.01, -1.5, half * 4.5, 10, 1, flat);
    p(plane, contact, 50, 0.02, -2, half * 2.9, 6.5, 1, flat);
    p(plate, m.steel, 50, 0.16, -2, 2 * half + 0.4, 0.32, 4.58);
    p(plate, m.silver, 50, 0.37, -2, 2 * half + 0.36, 0.16, 4.54);
    p(box, frost, 50, 5, -2, 2 * half, 9.24, depth * 2);
    for (let i = 1; i < 20; i++)
      p(
        box,
        m.aluminum,
        50 + half - 0.26,
        base + (height * i) / 20,
        0.1,
        i % 5 ? 0.18 : 0.43,
        0.027,
        0.036,
      );
    p(plane, reflection, 50, 5, 0.08, 2 * half, 9.2);
    for (const s of signs)
      p(plane, reflection, 50 + s * half, 5, -2, depth * 2, 9.2, 1, 0, (s * Math.PI) / 2);
    for (const s of signs) {
      p(plate, m.silver, 50, top, -2 + s * depth, 2 * half + 0.3, 0.42, 0.33);
      p(plate, m.aluminum, 50 + s * half, top, -2, 0.32, 0.42, depth * 2);
      for (const edge of signs) {
        const x = 50 + s * half,
          z = -2 + edge * depth;
        p(plate, m.silver, x, 5, z, 0.235 - 0.16 * plan, 9.35, 0.235 - 0.16 * plan);
        for (const y of [0.56, 9.45]) {
          p(cube, m.brass, x, y, z, 0.52, 0.45, 0.48);
          p(disc, m.aluminum, x, y, z + 0.25, 0.09, 0.035, 0.09, flat);
          p(box, m.steel, x, y, z + 0.27, 0.11, 0.023, 0.01, 0, 0, 0.68);
        }
      }
    }

    function scaleLabel(
      x: number,
      y: number,
      title: MeshBasicMaterial,
      detail: MeshBasicMaterial,
      opacity: number,
    ) {
      title.color.set(show ? ink : white);
      detail.color.copy(title.color);
      tag(title, x, y, 5.4, opacity);
      tag(detail, x, y - 5.2, 3.9, opacity);
    }
    if (show) {
      leader.color.set(ink);
      leader.opacity = show;
      tag(limit, 47, 21, 3.9, show);
      if (t >= stack) pin(54.2, base + height, 0, 23, 21);
      const explain = ease(saving, 81.726, t) - ease(88.366, 88.926, t);
      tag(saved, 49, 2, 4.55, explain);
      tag(backward, 49, -3, 3.55, explain * ease(backwardPass, 85.566, t));
      scaleLabel(-48, -10, small, documents, show * ease(stack, 87.246, t));
      scaleLabel(48, -10, large, book, show * ease(surge, 97.206, t));
      const progress = ease(filled, 91.566, t) * show;
      tag(full, -51, 17, 6.8, progress);
      if (progress) pin(46.85, base + high - 0.26, 0, -36, 17);
      tag(room, -51, 10, 4.85, ease(limitTime, 94.326, t) * show);
      tag(oom, 49, 2, 7, ease(crash, 104.046, t) * show);
    }
    if (plan < 1) {
      const line = base + height;
      const flash =
        ease(burst, 102.486, t) -
        ease(103.046, crash, t) +
        ease(saveAll, 109.086, t) -
        ease(109.086, 109.993, t);
      p(box, m.laser, 50, line, 0.13, half * 2, (0.075 + 0.12 * flash) * (1 - plan), 0.06);
      p(plane, red, 50, line, 0.18, 12, (1.1 + 3 * flash) * (1 - plan));
      const pitch = high / falls.length;
      for (const [i, start] of falls.entries()) {
        if (t < start) break;
        const fall = clamp((t - start) / ((falls[i + 1] ?? filled) - start), 0, 1);
        const floorY = base + pitch * (i + 0.5);
        const y = floorY + (reduced ? 0 : (top - floorY) * (1 - fall * fall));
        p(
          plate,
          clay,
          48,
          base + (y - base) * (1 - plan),
          -2,
          2.98,
          (pitch - 0.036) * (1 - plan) * Math.min(1, fall * 4),
          3.35,
        );
      }
      if (t >= backwardPass && t < stack)
        p(
          box,
          m.warm,
          48,
          base + pitch * 10 * (1 - ease(backwardPass, stack, t)),
          -0.29,
          3,
          0.065,
          0.06,
        );
    }
    // The right column breaks the laser on “bursts”, then becomes the TapeSAC cutaway.
    const x = 52 - 2 * plan,
      w = 3.02 + 1.27 * plan;
    const layers = 18 * clamp((t - surge) / (burst - surge), 0, 1) + 6 * ease(burst, 102.766, t);
    const compact = ease(drops, cutting, t);
    const pitch = 0.47 + (retained / 24 - 0.47) * compact;
    const fade = 1 - ease(savings, rescue, t);
    glassEdge.opacity = 0.9 * fade;
    for (let i = 0; i < 24; i++) {
      const fill = clamp(layers - i, 0, 1);
      if (!fill) break;
      const offset = reduced ? 0 : ease(burst, 103.046, t) * Math.max(0, i - 17) * (1 - plan);
      const save = i % 2 === 0;
      const y = base + (i + (fill + (save ? compact : 0)) / 2) * pitch;
      const split = save
        ? ease(i / 28, (i + 6) / 28, ease(planner, 114.206, t))
        : ease((23 - i) / 32, (33 - i) / 32, compact);
      if (split < 1)
        p(
          plate,
          clay,
          x + 0.18 * offset * Math.sin(i * 4),
          y,
          -2,
          w,
          pitch * 0.89 * fill * (1 - split),
          3.35,
          0,
          offset * 0.09,
          offset * Math.sin(i) * 0.054,
        );
      if (!split) continue;
      if (save) {
        const h = pitch * (0.84 + compact * 0.84) * split;
        p(plate, savedGlass, x, y, -2, w, h, 3.35);
        p(plate, m.emerald, x, y, -2, w - 0.08, h * 0.75, 3.25);
        p(box, m.strip, x, y + h * 0.4, -0.32, w, 0.026 * split, 0.025);
      } else if (fade) {
        const level =
          y +
          (base + retained + 0.34 + i * 0.21 - y) * split +
          ease(fly, rescue, t) * (reduced ? 0 : 1.65);
        p(plate, frost, x, level, -2, w * fade, 0.028 * split, 3.35 * fade);
        for (const s of signs)
          for (let j = 0; j < 10; j++) {
            const u = (j + 0.5) / 10 - 0.5;
            p(box, glassEdge, x + u * w, level, -2 + s * 1.675, 0.18 * split, 0.034, 0.035);
            p(box, glassEdge, x + (s * w) / 2, level, -2 + u * 3.35, 0.035, 0.034, 0.15 * split);
          }
      }
    }
    if (t < recompute) return;
    if (t < 106.926) {
      const scan = ease(recompute, 106.926, t);
      p(box, m.gold, 52, base + scan * 11.28, -0.29, 3, 0.055, 0.045);
      p(plane, amber, 52, base + scan * 11.28, -0.26, 6, 2);
    }
    tag(slow, -50, 8, 4.8, ease(recompute, 105.806, t) * (1 - plan));
    tag(excess, 50, 8, 4.8, ease(saveAll, 109.086, t) * (1 - plan));
    if (!plan) return;
    const gauge = base + retained;
    const ring = ease(rescue, retainedGiB, t);
    if (ring)
      for (const s of signs) {
        p(box, m.brass, 50, gauge, -2 + s * depth, 2 * half + 0.16, 0.18 * ring, 0.13);
        p(box, m.brass, 50 + s * half, gauge, -2, 0.16, 0.18 * ring, depth * 2);
        p(box, m.warm, 50, gauge, -2 + s * depth, 2 * half * ring, 0.038, 0.15);
      }
    if (compact) p(plane, green, 50, 3.7, -0.2, 5 * compact, 7 * compact);
    tape.opacity = plan;

    p(plate, m.steel, 50, top, 0.29, 3 * plan, 0.62, 0.12);
    p(plane, tape, 50, top, 0.36, 2.6, 0.52);
    leader.color.set(white);
    const explain = 1 - ease(cutting, savings, t);
    const lift = ease(drops, 115.326, t) * explain;
    tag(drop, -49, 23, 4.3, lift);
    tag(cheap, -49, 18, 3.65, lift);
    tag(keep, -49, -8, 4.65, finish * explain);
    tag(costly, -49, -13, 3.65, finish * explain);
    leader.opacity = finish * explain;
    if (lift) pin(47.9, 9.05, -0.32, -29, 21);
    if (finish && explain) pin(47.9, 3.24, -0.32, -29, -11);
    const savedBatch = ease(savings, 118.846, t) * (1 - ring);
    tag(freed, -48, 4, 5.25, savedBatch);
    scaleLabel(-48, -3, small, documents, savedBatch);
    const orbit = ease(retainedGiB, geomean, t);
    const column = 48 - 14 * orbit;
    tag(rescued, column, 16, 6.7, ring);
    tag(used, column, 8.5, 6.5, ease(retainedGiB, 124.406, t));
    scaleLabel(column, -3, large, book, ring * (1 - ease(125.699, geomean, t)));
    const gain = ease(geomean, 126.966, t);
    tag(result, column, -3, 12, gain);
    tag(mean, column, -11, 3.5, gain);
    tag(parity, column, -22, 4.5, ease(checks, 130.006, t));
    for (let i = 0; i < 7; i++) {
      const lit = ease(i / 8, (i + 2) / 8, ease(checks, greenTime, t));
      if (lit) n(plane, m.mint, column + (i - 3) * 4, -17, 0, 3.25 * lit, 0.65);
    }
  }
  hardware.end();
  depot.end();
  const background = scene.background;
  scene.background = floor.color;
  return {
    draw(t: number) {
      const dark =
        ease(instead, ribbon, t) - ease(toTank, training, t) + ease(recompute, 105.806, t);
      floor.color.copy(paper).lerp(night, dark);
      softbox.opacity = 0.02 + 0.16 * (1 - dark);
      moving.begin();
      notes.begin();
      const rail = inklingCinema.rail,
        eye = rail.position(t),
        focus = rail.lookAt(t);
      notesDistance = 50 / Math.tan((rail.fov(t) * Math.PI) / 360);
      notes.root.position.lerpVectors(eye, focus, 0.5);
      notes.root.scale.setScalar((eye.distanceTo(focus) * 0.5) / notesDistance);
      notes.root.lookAt(eye);
      // Match the assemblies on one stage instead of racing past their edges.
      const memoryShot = t < boardCut;
      const boardShot = !memoryShot && t < tankCut;
      const center = memoryShot ? 0 : boardShot ? 25 : 50;
      const scale = memoryShot ? 1 : boardShot ? 0.61 : 0.5;
      const floorY = memoryShot ? 0 : boardShot ? 1 : -1.3;
      moving.root.scale.setScalar(scale);
      moving.root.position.set(-center * scale, floorY, -1.6 + 1.6 * scale);
      p(plane, floor, center, 0, 0, 760, 760, 1, flat);
      p(plane, softbox, center - 3, 0.005, focus.z - 4, 60, 54, 1, flat);
      hardware.root.visible = memoryShot;
      depot.root.visible = false;
      if (memoryShot) memory(t);
      else if (boardShot) {
        crystal.emissiveIntensity = 1;
        boards(t);
      } else tank(t);
      const cut = Math.min(Math.abs(t - boardCut), Math.abs(t - tankCut));
      dissolve.opacity = 1 - ease(0, 0.34, cut);
      if (dissolve.opacity) {
        dissolve.color.copy(floor.color);
        n(plane, dissolve, 0, 0, 1, 1000, 1000);
      }
      moving.end();
      notes.end();
    },
    dispose() {
      scene.background = background;
      hardware.dispose();
      depot.dispose();
      moving.dispose();
      notes.dispose();
      for (const resource of owned) resource.dispose();
    },
  };
}
