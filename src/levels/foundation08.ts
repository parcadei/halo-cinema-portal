import {
  BoxGeometry,
  Group,
  CanvasTexture,
  Color,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Material,
  type Scene,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { batches } from '../engine/batches';
import { CameraRail, type CameraKey } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import type { createPalette } from '../engine/materials';
import { clamp } from '../engine/physics';

// Keep Scribe onsets absolute until the player boundary.
function chapter(title: string, paragraph: string, lines: CinemaBeat['captions']): CinemaBeat {
  const start = lines[0][0];
  return { start, title, paragraph, captions: lines.map(([t, line]) => [t - start, line]) };
}

const beats = [
  chapter(
    'Splitting 128 experts',
    '[Expert Parallelism] splits the specialists across chips. Each GPU still keeps its own copy of the shared attention and dense weights.',
    [
      [0, 'Suppose a model holds'],
      [1.36, '128 specialist teams, called experts,'],
      [5, 'too heavy for one chip alone.'],
      [7.28, 'Rather than copy all 128 everywhere,'],
      [10.56, 'we split them across'],
      [11.6, 'two or eight graphics chips, called GPUs.'],
      [15.12, 'Two GPUs hold 64 each,'],
      [17.56, 'while eight hold 16 apiece,'],
      [19.76, 'a layout called Expert Parallelism,'],
      [22.24, 'EP2 or EP8.'],
    ],
  ),
  chapter(
    'Sending tokens to their experts',
    '[DeepEP] moves [tokens] to their experts with [all-to-all dispatch]. The return step, [combine], blends the results on each home GPU.',
    [
      [25.36, 'Since experts stay parked on home chips,'],
      [27.92, 'word pieces, called tokens,'],
      [30.08, 'travel to their match.'],
      [31.64, 'So every GPU'],
      [32.8, 'swaps token slices at once'],
      [34.64, 'in an outward trip'],
      [35.68, 'called all-to-all dispatch.'],
      [38.04, 'Once remote experts finish,'],
      [39.68, 'a return trip blends results home,'],
      [41.92, 'called combine.'],
      [43.52, 'Fast libraries coordinate both trips,'],
      [45.76, 'like DeepEP.'],
    ],
  ),
  chapter(
    'Two routes between GPUs',
    'A detour through host RAM uses [PCIe]. Direct [NVLink] offers about seven times the bandwidth in each direction. [HBM] is local to the GPU.',
    [
      [48.04, 'On every layer,'],
      [49.04, 'that exchange crosses a link.'],
      [51.2, 'Detouring through main computer RAM'],
      [53.24, 'uses a narrow country lane,'],
      [55.12, '64 gigabytes per second'],
      [56.8, 'each way, called PCIe.'],
      [59.44, 'Wiring GPUs directly'],
      [61.2, 'opens a superhighway'],
      [62.64, 'seven times wider,'],
      [64.08, '450 gigabytes per second'],
      [66.08, 'each way, called NVLink.'],
    ],
  ),
  chapter(
    'Computing while messages cross',
    '[Phase Split] runs independent math on the same queue during transfer. Only the part of the transfer that outlasts that work still costs waiting time.',
    [
      [69.32, 'Yet even on NVLink,'],
      [71.04, 'waiting for messages wastes cycles.'],
      [73.44, 'Instead,'],
      [74.36, 'overlapping live dense math'],
      [76, 'from the same layer'],
      [77.04, 'while tokens are in flight'],
      [78.48, 'cuts idle gaps,'],
      [79.92, 'a schedule called Phase Split.'],
      [82.08, 'Chips keep computing'],
      [83.36, 'while messages cross.'],
    ],
  ),
];

function key(t: number, x: number, height: number, z: number, focus = 1): CameraKey {
  const bay = t >= 49.64 ? 18 : 0;
  return { t, position: [bay + x, focus + height, z], lookAt: [bay, focus, 0], fov: 26 };
}
const rail = new CameraRail([
  key(0, -1.6, 7.2, 13.6, 1.29),
  key(10.8, -1, 7.8, 14, 1.29),
  key(12.96, -0.76, 8.2, 14.2, 0.95),
  key(17.76, 0, 9, 16.4, 0.8),
  key(25.36, 0, 10, 16.9, 0.8),
  key(31.64, -1.8, 9, 18.2, 0.83),
  key(39.76, 1.8, 8.8, 18.9, 0.86),
  key(48.04, 2, 8.8, 19.3, 0.9),
  key(49.64, 2, 8.8, 19.5, 0.9),
  key(59.44, 0, 8.6, 20.1),
  key(69.32, 0, 8.4, 20.7),
  key(82.72, 1.4, 8.4, 21),
  key(86, 1.4, 8.4, 21),
]);

export const foundation08Cinema: CinemaTourSpec = {
  id: 'foundations-f08',
  track: 18,
  title: 'Multi-GPU Scaling: NVLink, PCIe & EP',
  duration: 86,
  audio: { voiceover: '/audio/f08-vo.mp3', music: '/audio/f08-score.mp3', musicVolume: 0.16 },
  beats,
  rail,
  mount,
  glossary: {
    'Expert Parallelism':
      'Divide 128 specialists among two GPUs with 64 each (EP2) or eight with 16 each (EP8).',
    tokens: 'Small pieces of text processed by the model.',
    'all-to-all dispatch': 'Each GPU sends tokens to the GPUs that hold the selected experts.',
    combine: 'Bring expert outputs home and blend them using the routing weights.',
    DeepEP: 'A library that packs and exchanges token data for dispatch and combine.',
    PCIe: 'The Gen5 x16 bus can carry 64 GB/s each way between the GPU and host.',
    NVLink: 'On H200 SXM, direct GPU links carry 450 GB/s each way, or 900 GB/s total.',
    HBM: 'High bandwidth memory on the H200 package delivers 4.8 TB/s locally, not between GPUs.',
    'Phase Split':
      'Schedule independent dense math from the same layer while expert messages travel.',
  },
};

function ease(t: number, a: number, b: number) {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
function mix(a: number, b: number, u: number) {
  return a + (b - a) * u;
}

function mount(scene: Scene, p: ReturnType<typeof createPalette>) {
  const old = scene.background;
  scene.background = new Color('#f5f4f0');
  const stages = [batches(), batches()];
  stages.forEach(({ root }, i) => {
    root.position.x = i * 18;
    scene.add(root);
  });
  let { root, put } = stages[0];
  let alpha = 1;
  const tile = new RoundedBoxGeometry(1, 1, 1, 1, 0.075),
    box = new BoxGeometry(),
    bead = new SphereGeometry(1, 16, 12),
    plane = new PlaneGeometry();
  const cobalt = new MeshStandardMaterial({ color: '#2558a8', metalness: 0.34, roughness: 0.32 });
  function glow(color: string) {
    const m = new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2 });
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a = 0.0;',
      );
    };
    return m;
  }
  const red = glow('#ff481a'),
    ice = glow('#408cff'),
    amber = glow('#ffac23'),
    sage = glow('#18dc91');
  const bounce = new PointLight(0xffffff, 0, 4);
  scene.add(bounce);
  const labels = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>();
  const facing = new Group();
  const eye = new Vector3(),
    up = new Vector3(),
    focus = new Vector3();
  function label(
    text: string,
    x: number,
    y: number,
    z: number,
    size: number,
    limit: number,
    pill = true,
    mono = false,
  ) {
    if (!alpha) return;
    let mesh = labels.get(text);
    if (!mesh) {
      const canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d')!;
      const font = mono
        ? "600 64px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "700 64px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      ctx.font = font;
      const width = Math.ceil(ctx.measureText(text).width + 84);
      canvas.width = width * 2;
      canvas.height = 224;
      ctx.scale?.(2, 2);
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (pill) {
        ctx.fillStyle = 'rgba(17,24,34,0.98)';
        ctx.beginPath();
        ctx.roundRect(2, 2, width - 4, 108, 54);
        ctx.fill();
      }
      ctx.shadowColor = pill ? '#15181c' : 'rgba(248, 246, 240, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = pill ? '#fffaf1' : '#15181c';
      ctx.fillText(text, width / 2, 57);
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
      mesh.name = text;
      mesh.renderOrder = 6;
      labels.set(text, mesh);
      root.add(mesh);
    }
    const canvas = mesh.material.map!.image;
    const scale = Math.min(size / 128, limit / canvas.width);
    if (mesh.parent !== root) root.add(mesh);
    mesh.material.opacity = alpha;
    mesh.visible = true;
    mesh.scale.set(canvas.width * scale, canvas.height * scale, 1);
    mesh.position.set(x, y, z);
    mesh.quaternion.copy(facing.quaternion);
  }
  function heading(title: string, detail: string) {
    const unit = eye.distanceTo(focus) * Math.tan((13 * Math.PI) / 180);
    for (const [line, offset, size] of [
      [title, 0.69, 0.12],
      [detail, 0.49, 0.086],
    ] as const) {
      const pos = focus.clone().addScaledVector(up, offset * unit);
      label(
        line,
        pos.x - root.position.x,
        pos.y,
        pos.z,
        size * unit,
        2.65 * unit,
        line === detail,
        /\d|GPU|EP\b/.test(line) && line === detail,
      );
    }
  }
  function socket(x: number, z: number, w: number, d: number) {
    put(tile, p.obsidian, x, 0.22, z, w * 0.95, 0.44, d * 0.95);
    put(tile, p.aluminum, x, 0.45, z, w, 0.18, d);
    put(tile, p.steel, x, 0.59, z, w * 0.98, 0.14, d * 0.98);
    put(tile, p.ceramic, x, 0.68, z, w * 0.85, 0.06, d * 0.85);
    for (const side of [-1, 1]) {
      for (let j = -3; j <= 3; j++)
        put(box, p.brass, x + j * w * 0.095, 0.29, z + side * d * 0.477, 0.09, 0.17, 0.025);
      for (const end of [-1, 1])
        put(tile, p.silver, x + side * w * 0.46, 0.67, z + end * d * 0.44, 0.11, 0.05, 0.11);
    }
  }
  const lane = (i: number) => ((i % 4) - 1.5) * 2.74;
  const row = (i: number) => (i < 4 ? -1.72 : 1.72);
  function specialists(t: number) {
    const split = ease(t, 10.8, 12.96),
      spread = ease(t, 17.76, 19.68),
      lock = ease(t, 25.68, 26.72);
    const rise = ease(t, 1.36, 5.52);
    if (!spread)
      for (const side of [-1, 1]) {
        socket(side * mix(1.15, 2.42, split), 0, mix(2.3, 4.6, split), mix(3, 4.3, split));
        if (split === 1)
          label('GPU ' + (side + 1) / 2, side * 2.42, 0.6, 2.26, 0.24, 1.7, true, true);
      }
    if (!split) {
      for (const side of [-1, 1]) {
        put(tile, p.glass, side * 1.86, 1.37, 0, 0.08, 1.32, 1.1);
        put(tile, t >= 5 ? red : p.terracotta, 0, 2.06, side * 0.53, 3.8, 0.06, 0.06);
      }
      red.emissiveIntensity = 2.2 + Math.sin((t - 5) * 5);
      bounce.color.copy(red.emissive);
      bounce.position.set(0, 2.1, 0.85);
      bounce.intensity = t >= 5 ? red.emissiveIntensity : 0;
    }
    for (let i = 0; i < 8; i++) {
      const side = i % 4 < 2 ? -1 : 1;
      const x = mix(side * 2.42 * split, lane(i), spread),
        z = row(i) * spread;
      if (spread) {
        socket(
          mix(side * 2.42 + (i % 2 ? 1.15 : -1.15), lane(i), spread),
          mix(i < 4 ? -1.075 : 1.075, row(i), spread),
          mix(2.3, 2.5, spread),
          mix(2.15, 2.4, spread),
        );
        if (spread === 1) {
          label('GPU ' + i, x, 0.56, z + 1.26, 0.22, 1.25, true, true);
          if (t > 25.36)
            for (const end of [-1, 1])
              put(tile, p.silver, x + end * 0.91, 1.35 - 0.45 * lock, z, 0.13, 0.18, 1.84);
        }
      }
      for (let j = 0; j < 16; j++) {
        const col = (i % 2) * 4 + (j % 4),
          r = Math.floor(i / 4) * 4 + Math.floor(j / 4);
        const level = r + (side === 1 ? 8 : 0);
        const px = (col - 3.5) * 0.43 * (1 - spread) + ((j % 4) - 1.5) * 0.412 * spread;
        const py = mix(0.79 + level * (0.065 + 0.06 * rise), 0.84, split);
        const pz =
          mix(0, (r - 3.5) * 0.41, split) * (1 - spread) +
          (Math.floor(j / 4) - 1.5) * 0.412 * spread;
        put(
          tile,
          p.brass,
          x + px,
          py,
          z + pz,
          0.383,
          mix(0.057 + 0.057 * rise, 0.25, split),
          mix(0.74, 0.38, split),
        );
      }
    }
    if (t < 10.8)
      heading('128 specialist teams', t < 5 ? '1 GPU · 128 experts' : '1 GPU · Memory overflow');
    else if (t < 17.76) heading('Split the experts', 'EP2 · 2 GPUs · 64 each');
    else if (t < 25.36)
      heading(
        t < 20.64 ? 'Eight smaller groups' : 'Expert Parallelism',
        t < 22.24 ? 'EP8 · 8 GPUs · 16 each' : 'EP2 · 64 each     /     EP8 · 16 each',
      );
    else exchange(t);
  }
  function exchange(t: number) {
    const back = ease(t, 39.76, 41.84),
      out = ease(t, 32.8, 37.92);
    const lift = ease(t, 27.92, 30.08);
    if (t < 31.64)
      heading('Heavy experts stay parked', t < 27.92 ? '16 per GPU' : 'Tokens are word pieces');
    else if (t < 39.76)
      heading(
        'All-to-all dispatch',
        t < 38.04 ? 'Send tokens to their experts' : 'Remote experts compute',
      );
    else if (t < 43.52) heading('Combine', 'Blend the results back home');
    else heading('DeepEP', 'Dispatch + combine');
    put(tile, p.steel, 0, 0.22, 0, 10.4, 0.44, 0.84);
    put(tile, p.silver, 0, 0.47, 0, 10.1, 0.08, 0.68);
    for (let i = 0; i < 8; i++) {
      const target = i < 4 ? 4 + ((i + 1) % 4) : (i + 3) % 4;
      const x = lane(i),
        z = row(i);
      put(tile, p.obsidian, x, 0.54, 0, 2.38, 0.09, 0.42);
      if (!lift) continue;
      if (out === 1 && back < 1) put(tile, p.jadeGlass, x, 1.01, z, 1.66, 0.08, 1.66);
      for (let j = 0; j < 9; j++) {
        const progress = out - back;
        if (j && (progress === 0 || progress === 1)) break;
        const u = progress - 0.035 * j * Math.sin(Math.PI * progress);
        const arc = Math.sin(Math.PI * u);
        const px = mix(x, lane(target), u) + arc * (i < 4 ? 1 : -1) * (back > 0 ? 0.23 : -0.23);
        const pz = mix(z, row(target), u) * (0.94 + 0.06 * u);
        const py = 1.05 + 0.36 * lift + arc * (i < 4 ? 1.38 : 0.94) - 0.17 * u;
        const radius = (j === 0 ? 0.124 : 0.058) * lift;
        put(
          bead,
          t < 32.8 ? (i < 4 ? p.pearl : cobalt) : i < 4 ? amber : ice,
          px,
          py,
          pz,
          radius,
          radius,
          radius,
        );
      }
      if (t >= 43.52) {
        const wave = ((t - 43.52) * 0.72) % 1;
        put(
          tile,
          i < 4 ? p.mint : p.warm,
          x - 1 + 2 * wave,
          0.62,
          i < 4 ? -0.11 : 0.11,
          0.32,
          0.07,
          0.07,
        );
      }
    }
    if (out === 1 && back < 1) {
      bounce.color.copy(sage.emissive);
      bounce.position.set(1.37, 1.42, 1.72);
      bounce.intensity = 2 * (1 - back);
      for (let i = 0; i < 8; i++) put(tile, sage, lane(i), 1.07, row(i), 1.56, 0.04, 0.068);
    }
  }
  function links(t: number) {
    const bridge = ease(t, 59.44, 61.68),
      queue = ease(t, 69.32, 71.04),
      overlap = ease(t, 74.36, 75.92);
    const active = t >= 74.96;
    if (t < 51.2) heading('Moving between GPUs', 'Every layer needs a link');
    else if (t < 59.44)
      heading(
        'PCIe via host RAM',
        t < 55.12 ? 'One narrow lane' : '64 GB/s each way · 128 GB/s total',
      );
    else if (t < 69.32)
      heading(
        t < 62.64 ? 'Direct NVLink' : 'NVLink · 7× wider',
        t < 64.08 ? 'GPU to GPU' : '450 GB/s each way · 900 GB/s total',
      );
    else if (t < 74.36) heading('Waiting wastes cycles', 'Math stalls during transfer');
    else if (t < 82.08)
      heading(
        t < 80.88 ? 'Overlap work and transfer' : 'Phase Split',
        'Same layer · One work queue',
      );
    else heading('Compute while tokens cross', 'EP + NVLink + Phase Split');
    for (const side of [-1, 1]) {
      const x = side * 4.25;
      socket(x, 0, 3.4, 3);
      put(tile, p.obsidian, x, 0.78, 0, 2.56, 0.14, 2.32);
      for (let j = 0; j < 16; j++) {
        const dx = ((j % 4) - 1.5) * 0.54,
          dz = (Math.floor(j / 4) - 1.5) * 0.49;
        put(
          tile,
          active && j % 4 === Math.floor((t - 74.96) * 5) % 4
            ? ice
            : t >= 71.04 && !active
              ? p.idle
              : cobalt,
          x + dx,
          0.92,
          dz,
          0.5,
          0.14,
          0.44,
        );
      }
      label(side < 0 ? 'GPU 0' : 'GPU 1', x, 0.62 + 0.39 * queue, 1.62, 0.25, 1.6, true, true);
      if (side < 0 && bridge === 1 && !queue)
        label('On-chip HBM: 4.8 TB/s', x, 1.46, 0, 0.23, 3.4, true, true);
    }
    put(tile, p.obsidian, 0, 0.97, -2.2, 3.1, 1.94, 1.02);
    for (let j = -6; j <= 6; j++) put(tile, p.aluminum, j * 0.212, 0.97, -1.64, 0.105, 1.94, 0.1);
    if (!queue) label('Host computer RAM', 0, 1.38, -1.43, 0.244, 3.04);
    if (t >= 51.2) {
      for (const side of [-1, 1]) {
        const angle = -side * Math.atan2(0.99, 1.85);
        put(box, p.brass, side * 1.63, 0.67, -1.095, 2.09, 0.14, 0.11, 0, angle);
        put(box, p.terracotta, side * 1.63, 0.76, -1.095, 2.09, 0.035, 0.11, 0, angle);
      }
      if (!bridge)
        for (let j = 0; j < 14; j++) {
          const phase = ((t - 51.2) * 0.22 + j / 14) % 1;
          const x = 5 * phase * phase - 2.5;
          put(
            bead,
            amber,
            x,
            0.86,
            -1.49 + Math.max(0, Math.abs(x) - 0.7) * 0.5,
            0.078,
            0.078,
            0.078,
          );
        }
    }
    if (bridge) {
      put(tile, p.steel, 0, 0.48, 0, 5.1 * bridge, 0.26, 0.99);
      for (let i = -3; i <= 3; i++) {
        put(box, p.silver, 0, 0.643, i * 0.11, 5.08 * bridge, 0.065, 0.105);
        put(box, cobalt, 0, 0.696, i * 0.11, 5.08 * bridge, 0.04, 0.083);
        for (let j = 0; j < 6; j++) {
          const u = ((t - 59.44) * 0.68 + i * 0.16 + j / 6 + 1) % 1;
          put(
            tile,
            i % 2 ? amber : sage,
            (u - 0.5) * (i % 2 ? -4.84 : 4.84) * bridge,
            0.76,
            i * 0.11,
            0.205 * bridge,
            0.083,
            0.081,
          );
        }
      }
      bounce.color.copy(sage.emissive);
      bounce.position.set(0, 1.18, 0);
      bounce.intensity = 1.45 * bridge;
    }
    if (queue) timeline(t, queue, overlap);
  }
  function timeline(t: number, q: number, overlap: number) {
    const z = 2.44 + 0.5 * q;
    put(tile, p.steel, 0, 0.5, z, 9, 1, 0.58);
    put(tile, p.aluminum, 0, 1.02, z, 8.94, 0.06, 0.57);
    function block(m: Material, x: number, y: number, text: string) {
      put(tile, m, x, y, z + 0.46, 3.9, 0.36, 0.11);
      if (q === 1) label(text, x, y, z + 0.54, 0.22, 3.5);
    }
    const start = mix(-2, 0, overlap);
    if (overlap < 1) {
      put(tile, p.terracotta, start, 0.8, z + 0.33, 3.96, 0.42, 0.08);
      put(tile, p.obsidian, start, 0.8, z + 0.385, 3.82, 0.31, 0.03);
      if (q === 1 && !overlap) label('Idle wait', -2, 0.8, z + 0.54, 0.22, 3);
    }
    block(cobalt, mix(2, 0, overlap), 0.8, overlap === 1 ? 'Live dense math' : 'Dense math');
    block(p.gold, start, 0.25, overlap === 1 ? 'In-flight transfer' : 'NVLink transfer');
    for (let i = 0; i < 7; i++) {
      const on = t >= [82.08, 82.48, 82.72, 83.36, 83.8, 84, 84.08][i];
      put(bead, on ? sage : p.obsidian, (i - 3) * 0.46, 1.125, z, 0.075, 0.075, 0.075);
    }
    if (t >= 82.08) {
      bounce.position.set(0, 1.25, 3.22);
      bounce.intensity = 2.4 * ease(t, 82.08, 84.08);
    }
  }
  return {
    draw(t: number) {
      stages.forEach((stage) => stage.begin());
      labels.forEach((mesh) => (mesh.visible = false));
      bounce.intensity = 0;
      eye.copy(rail.position(t));
      focus.copy(rail.lookAt(t));
      const normal = eye.clone().sub(focus).normalize();
      facing.lookAt(normal);
      up.set(0, 1, 0).addScaledVector(normal, -normal.y).normalize();
      stages.forEach((stage, i) => {
        const distance = Math.abs(stage.root.position.x - focus.x);
        if (distance < 18) {
          ({ root, put } = stage);
          alpha = 1 - clamp(distance / 0.9, 0, 1);
          if (i) links(t);
          else specialists(t);
          if (bounce.intensity) bounce.position.x += root.position.x;
        }
        stage.end();
      });
    },
    dispose() {
      bounce.removeFromParent();
      stages.forEach((stage) => stage.dispose());
      labels.forEach(({ material }) => {
        material.map!.dispose();
        material.dispose();
      });
      labels.clear();
      for (const resource of [tile, box, bead, plane, cobalt, red, ice, amber, sage, bounce])
        resource.dispose();
      scene.background = old;
    },
  };
}
