import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/jetbrains-mono';
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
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
import { CameraRail } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

const sans = "'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
const mono = "'JetBrains Mono Variable', ui-monospace, monospace";

// Absolute Scribe milliseconds throughout, excluding the two studio directions.
function beat(title: string, paragraph: string, lines: [number, string][]): CinemaBeat {
  const start = lines[0][0] === 106 ? 0 : lines[0][0] / 1000;
  return {
    title,
    paragraph,
    dark: true,
    start,
    captions: lines.map(([ms, text]) => [ms / 1000 - start, text]),
  };
}
const beats = [
  beat(
    'Two chips, one model',
    'A [token] goes only to the specialists it needs. [EP2] puts half the specialists on each H200. [NVLink] carries the tokens between them.',
    [
      [106, 'Instead of waking every neuron for every word,'],
      [3306, 'GPT-OSS-20B routes each word piece,'],
      [6506, 'or token, to a few specialist networks,'],
      [9279, 'called Mixture of Experts.'],
      [10946, 'We split those specialists across two H200 AI chips,'],
      [14586, 'linked by a fast bridge called NVLink.'],
      [17306, 'That two-chip split is two-way'],
      [19146, 'Expert Parallelism, or EP2.'],
    ],
  ),
  beat(
    'Two trips for the same data',
    'Both chips wait for transfers. Then the filter and expansion tables each fetch the same input from chip memory. Each table is stored as a separate [tensor].',
    [
      [21746, 'The catch is, in the default setup,'],
      [23866, 'that bridge stalls both chips.'],
      [26106, 'Two staggered transfers collide mid-layer,'],
      [28706, 'so both chips sit idle waiting.'],
      [30866, 'Worse, each specialist stores its paired'],
      [33226, 'filter and expand weight tables apart'],
      [35226, 'across 435 separate blocks, or tensors,'],
      [39146, 'so each chip reads the exact same token data'],
      [41546, 'from memory twice.'],
    ],
  ),
  beat(
    'One wave, one read',
    'Aligning the transfers keeps both chips busy. Packing each pair of tables lets one read feed both calculations. A grouped [GEMM] runs the active specialists together.',
    [
      [43359, 'Instead, we align those transfers'],
      [45066, 'into one synchronized NVLink wave,'],
      [47666, 'called single-wave EP2.'],
      [49706, 'Next, we merge those paired weight tables side by side,'],
      [52946, 'shrinking 435 blocks down to 387'],
      [56506, 'with gate-up packing.'],
      [58026, 'Now every active specialist runs'],
      [60266, 'its multiply-and-add math in one sweep,'],
      [62426, 'called a grouped GEMM.'],
    ],
  ),
  beat(
    'Math that stays on the chip',
    '[RoPE] encodes position by turning pairs of numbers. Both products still round to [BF16] before they combine. Scoring next words in slices avoids storing the whole score table at once.',
    [
      [64348, 'Next, we combine tiny math steps'],
      [66588, "inside each chip's fast workspace."],
      [69188, 'Word-position rotation runs in one exact'],
      [71628, 'sixteen-bit BF16 step, called fused RoPE,'],
      [75068, 'speeding up a 2,000-token essay'],
      [76988, 'by 1.205 times.'],
      [79708, 'Signal balancing and gating merge'],
      [81348, 'into RMSNorm and SwiGLU,'],
      [83228, 'while scoring next words in small slices'],
      [85308, 'prevents memory spikes through chunked cross entropy.'],
    ],
  ),
  beat(
    'Three jobs that now fit',
    'The H200 has 141 GiB of chip memory. Compacting temporary results frees 17.1 to 28.9 GiB. All three jobs that hit an [OOM] error now fit.',
    [
      [88188, 'That changes the memory ceiling.'],
      [90068, 'The default setup crashes past'],
      [91868, '141 gigabytes on three workloads:'],
      [94748, 'twelve 1,000-token articles at once,'],
      [96988, 'a 16,000-token report,'],
      [98868, 'and a 32,000-token book-length document,'],
      [101668, 'running out of memory, or OOM.'],
      [103948, 'Compacting temporary layer notes saves up to'],
      [106108, '28.9 gigabytes, pulling all three under the glass'],
      [109508, 'for three of three OOM rescues.'],
    ],
  ),
  beat(
    'Do all the weights still learn?',
    'The packed weights still receive updates. Seven checks on each of six workloads verify that the faster path preserves the results.',
    [
      [111921, 'Merging tables never cheats learning:'],
      [114108, 'tests prove every weight updates live,'],
      [116428, 'with zero frozen packed expert parameters.'],
      [119068, 'And all 42 accuracy checks'],
      [120828, 'across six workloads pass green in pure BF16,'],
      [124268, 'with zero hidden flags.'],
    ],
  ),
  beat(
    'Two H200s in lockstep',
    'All six shared workloads improved beyond measurement noise. The [geomean] speedup is 14.2%, with three additional workloads rescued and no packed expert weights frozen.',
    [
      [125948, 'Two H200s now move in lockstep.'],
      [128668, 'Speed climbs from 10,952.2'],
      [131708, 'to 12,511.4 tokens per second per GPU:'],
      [136348, 'a 1.142 times average speedup,'],
      [139068, 'three of three OOM rescues,'],
      [140908, 'and zero frozen parameters.'],
    ],
  ),
];

// Interpolate angles rather than Cartesian chords so a crane never pumps the zoom.
class Orbit extends CameraRail {
  position(t: number) {
    const { x, y, z } = super.position(t);
    return new Vector3().setFromSphericalCoords(25, Math.PI / 2 - y, x).add(new Vector3(0, z, 0));
  }
}
const rail = new Orbit(
  [
    [0, -14, 27, 0.36],
    [5146, -10, 33, 0.67],
    [11066, -6, 36, 0.86],
    [17306, 0, 39, 0.65],
    [21746, 4, 44, 0.6],
    [27386, 7, 52, 0.4],
    [30866, 7, 55, 0.37],
    [35226, 6, 62, 0.65],
    [42106, 0, 65, 0.65],
    [45066, -4, 55, 0.6],
    [49706, -6, 48, 0.55],
    [55386, -4, 61, 0.65],
    [62786, 0, 67, 0.65],
    [69188, 5, 65, 0.6],
    [75068, 6, 61, 0.48],
    [83228, 4, 57, 0.6],
    [88188, 0, 48, 0.85],
    [91868, -4, 23, 0.77],
    [101668, 0, 18, 0.57],
    [109748, 0, 18, 0.57],
    [111921, 0, 25, 0.72],
    [114908, 0, 63, 0.65],
    [119068, 0, 70, 0.65],
    [125948, 0, 70, 0.65],
    [128668, 0, 43, 0.75],
    [136508, 0, 32, 0.39],
    [141148, 0, 30, 0.39],
    [143000, 0, 30, 0.39],
  ].map(([ms, yaw, pitch, h]) => ({
    t: ms / 1000,
    position: [(yaw * Math.PI) / 180, (pitch * Math.PI) / 180, h],
    lookAt: [0, h, 0],
    fov: 32 - 1.5 * Math.min(ms / 141148, 1),
  })),
);

export const gptOssCinema: CinemaTourSpec = {
  id: 'opt-gpt-oss',
  track: 6,
  title: 'GPT-OSS-20B',
  duration: 143.0,
  audio: {
    voiceover: '/audio/opt-gpt-oss-vo.mp3',
    music: '/audio/gpt-oss-score.mp3',
    musicVolume: 0.16,
  },
  beats,
  rail,
  glossary: {
    token: 'A piece of text processed as one unit.',
    EP2: 'Two-way expert parallelism splits the specialist networks across two chips.',
    NVLink: 'A fast data connection between GPUs.',
    tensor: 'A block of numbers arranged along one or more axes.',
    GEMM: 'General matrix multiplication, a grid of multiply-and-add calculations.',
    RoPE: 'Rotary position embedding turns pairs of values by angles that depend on word position.',
    BF16: 'A 16-bit floating-point number format.',
    OOM: 'Out of memory. The chip cannot fit the data needed for a step.',
    geomean: 'Multiply the individual speed ratios and take the root for the number of workloads.',
  },
  mount(scene, m) {
    const old = scene.background;
    const bg = new Color('#0b0d11');
    scene.background = bg;
    const floor = new MeshBasicMaterial();
    floor.color = bg;
    const cube = new BoxGeometry(),
      plate = new RoundedBoxGeometry(1, 1, 1, 2, 0.065),
      prism = new CylinderGeometry(1, 1, 1, 3),
      pin = new CylinderGeometry(0.5, 0.5, 1, 24),
      lens = new SphereGeometry(0.5, 20, 12),
      ring = new TorusGeometry(0.5, 0.025, 8, 80),
      plane = new PlaneGeometry();
    const bronze = m.brass.clone();
    bronze.color.set('#bd853e');
    bronze.roughness = 0.54;
    const sapphire = m.emerald.clone();
    sapphire.color.set('#2464c8');
    sapphire.emissive.set('#071d54');
    const ceramic = m.steel.clone();
    ceramic.roughness = 0.63;
    const glass = m.glass.clone();
    glass.color.set('#e2e8f0');
    glass.opacity = 0.13;
    glass.clearcoat = 0;
    glass.roughness = 0.61;
    glass.envMapIntensity = 0.16;
    // StageHost selects bloom by HDR coverage. Tag only the emitting surfaces.
    function emitter(color: string, intensity = 1.65) {
      const mat = new MeshStandardMaterial({
        color: '#161a21',
        metalness: 0.45,
        roughness: 0.28,
        emissive: color,
        emissiveIntensity: intensity,
      });
      mat.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          '#include <opaque_fragment>\ngl_FragColor.a = 0.0;',
        );
      };
      return mat;
    }
    const green = emitter('#10d995'),
      red = emitter('#ff4536'),
      ivory = emitter('#ffe3aa'),
      ice = emitter('#a3deff'),
      signal = emitter('#10d995');
    const light = new PointLight(0xffdfaa, 9, 8);
    const hardware = batches(),
      rig = batches(),
      instrument = batches();
    rig.root.add(instrument.root);
    scene.add(hardware.root, rig.root, light);
    const { put } = hardware,
      add = instrument.put;
    const sides = [-1, 1];
    function frame(
      place: typeof put,
      x: number,
      y: number,
      z: number,
      w: number,
      d: number,
      mat: Material,
      th = 0.11,
    ) {
      for (const s of sides) {
        place(cube, mat, x, y, z + (s * d) / 2, w + th, th, th);
        place(cube, mat, x + (s * w) / 2, y, z, th, th, d);
      }
    }
    // A pair of camera-space type strips. Upload only on a change of copy.
    const hud = new Group();
    scene.add(hud);
    const mint = '#58f1bd',
      salmon = '#ff826d',
      gold = '#ffd999',
      white = '#f4f5f7';
    const pillPadding = 28;
    function strip(height: number, y: number) {
      const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
      if (canvas) {
        canvas.width = 2560 * 2;
        canvas.height = height * 2;
      }
      const ctx = canvas?.getContext('2d');
      const map = canvas ? new CanvasTexture(canvas) : null;
      if (map) {
        map.colorSpace = SRGBColorSpace;
        map.anisotropy = 8;
        map.generateMipmaps = true;
        map.minFilter = LinearMipmapLinearFilter;
      }
      ctx?.scale(2, 2);
      const material = new MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      });
      const mesh = new Mesh(plane, material);
      mesh.renderOrder = 10;
      mesh.scale.set(16 / 9, height / 1440, 1);
      mesh.position.y = 0.5 - y / 1440;
      hud.add(mesh);
      let last = '';
      if (ctx && document.fonts) {
        Promise.allSettled([
          document.fonts.load('600 83px ' + sans),
          document.fonts.load('600 124px ' + mono),
        ]).then(() => {
          last = '';
        });
      }
      return {
        write(
          key: string,
          paint: (
            line: (
              copy: string,
              x: number,
              y: number,
              size: number,
              color: string,
              width: number,
            ) => void,
          ) => void,
        ) {
          if (!ctx || !map || key === last) return;
          last = key;
          ctx.clearRect(0, 0, 2560, height);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          paint((copy, x, cy, size, color, width) => {
            const family = /[0-9×→±−]/.test(copy) ? mono : sans;
            ctx.font = '600 ' + size + 'px ' + family;
            if ('letterSpacing' in ctx) ctx.letterSpacing = '0.025em';
            ctx.shadowColor = 'rgba(8, 10, 16, 0.78)';
            ctx.shadowBlur = 14;
            ctx.shadowOffsetY = 3;
            if (height === 80) {
              const w = Math.min(width, ctx.measureText(copy).width) + 2 * pillPadding;
              ctx.fillStyle = 'rgba(10, 12, 18, 0.68)';
              ctx.beginPath();
              ctx.roundRect(x - w / 2, 4, w, height - 8, 36);
              ctx.fill();
            }
            ctx.fillStyle = color;
            ctx.fillText(copy, x, cy, width);
          });
          map.needsUpdate = true;
        },
        material,
        dispose() {
          map?.dispose();
          material.dispose();
        },
      };
    }
    const curtain = new MeshBasicMaterial({
      color: bg,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const blackout = new Mesh(plane, curtain);
    blackout.scale.set(4, 3, 1);
    blackout.renderOrder = 11;
    hud.add(blackout);
    const top = strip(224, 274),
      bottom = strip(80, 1120);
    function titles(kicker: string, title: string, labels: string[], color: string) {
      top.write(kicker + title + color, (line) => {
        line(kicker, 1280, 34, 34, color, 1980);
        line(title, 1280, 139, 83, white, 1970);
      });
      bottom.write(labels.join('|') + color, (line) => {
        const spacing = labels.length === 2 ? 875 : 700;
        const textWidth = labels.length === 1 ? 1940 : spacing - 32 - 2 * pillPadding;
        labels.forEach((label, i) =>
          line(
            label,
            1280 + (i - (labels.length - 1) / 2) * spacing,
            40,
            35.5,
            labels.length === 1 || (i === 1 && labels.length === 3) ? color : white,
            textWidth,
          ),
        );
      });
    }
    function draw(seconds: number) {
      const t = seconds * 1000;
      const ease = (a: number, b: number) => {
        const u = clamp((t - a) / (b - a), 0, 1);
        return u * u * (3 - 2 * u);
      };
      const windowed = (a: number, b: number, c: number, d: number) => ease(a, b) - ease(c, d);
      const target = rail.lookAt(seconds);
      hud.position.copy(rail.position(seconds));
      hud.lookAt(hud.position.clone().multiplyScalar(2).sub(target));
      hud.translateZ(-5);
      hud.scale.setScalar(10 * Math.tan((rail.fov(seconds) * Math.PI) / 360));
      const fade = 1 - ease(142148, 143000);
      curtain.opacity = 1 - fade;
      blackout.visible = fade < 1;
      hardware.begin();
      rig.begin();
      instrument.begin();
      put(cube, floor, 0, -1.24, 0, 120, 0.1, 120);
      const vault = windowed(30866, 32466, 43359, 44666) + windowed(49706, 50986, 64348, 65308);
      const math = windowed(64348, 65308, 88188, 89308);
      const memory = windowed(88188, 89308, 111921, 113148);
      const verify = windowed(111921, 113148, 125948, 127708);
      const stage = clamp(vault + math + memory + verify, 0, 1);
      const split = ease(11066, 14106);
      const bridge = ease(14586, 16186);
      const stall = windowed(24346, 25226, 43946, 45386);
      const sync = ease(43946, 45386);
      const collide = ease(26106, 27386);
      const hero = ease(125948, 127708);
      const lock = ease(136508, 141148);
      const travel =
        ease(16186, 17306) + ease(17546, 19146) + ease(19666, 21746) + ease(21746, 24346);
      const flow =
        t < 26106
          ? (travel % 1) * (1 - stall) + 0.5 * stall
          : t < 50986
            ? 0.5 * (1 - sync) + ease(45386, 47066)
            : t < 127708
              ? 0
              : ease(127708, 131708) - ease(131708, 136508) * 0.5;
      light.position.set((flow - 0.5) * 7 * (1 - stage), 1.35 + memory * 2, 0);
      light.color.copy(ivory.emissive).lerp(red.emissive, stall).lerp(green.emissive, sync);
      light.intensity = (5 + 24 * windowed(26826, 27386, 27946, 28706)) * (1 - stage) + stage * 3;
      signal.emissive
        .copy(ivory.emissive)
        .lerp(red.emissive, stall)
        .lerp(green.emissive, sync)
        .multiplyScalar(1 - 0.63 * lock);
      const deckY = -stage * 0.32;
      const awake = 1 - windowed(27386, 29706, 45386, 47066);
      for (const s of sides) {
        const x = s * 4.68;
        put(plate, m.steel, x, -0.62 + deckY * 0.5, 0, 5.42, 1.1 + deckY, 4.88);
        put(plate, m.silver, x, deckY - 0.35, 0, 5.46, 0.33, 4.92);
        put(plate, m.obsidian, x, deckY - 0.16, 0, 5.27, 0.25, 4.76);
        put(plate, m.aluminum, x, deckY - 0.045, 0, 4.85, 0.09, 4.38);
        put(plate, m.steel, x, deckY, 0, 4.72, 0.08, 4.24);
        for (const edge of sides) {
          for (let i = 0; i < 22; i++)
            put(cube, m.brass, x - 2.1 + i * 0.2, deckY - 0.66, edge * 2.45, 0.095, 0.31, 0.035);
          for (const end of sides) {
            const bx = x + edge * 2.51,
              bz = end * 2.22;
            put(pin, m.steel, bx, deckY - 0.032, bz, 0.25, 0.055, 0.25);
            put(pin, m.silver, bx, deckY, bz, 0.17, 0.034, 0.17);
            put(cube, m.obsidian, bx, deckY + 0.018, bz, 0.12, 0.008, 0.028, 0, 0.5);
          }
        }
        if (stage >= 1) continue;
        const power = (1 - stage) * awake;
        const pulse =
          windowed(17546, 18666, 19666, 20586) +
          hero * (0.6 + 0.4 * Math.cos((t - 127708) * 0.004) * (1 - lock));
        if (power > 0)
          put(
            cube,
            sync ? green : ice,
            x,
            deckY - 0.26,
            2.475,
            4.52 * power,
            0.026 + 0.075 * pulse,
            0.035,
          );
        for (let i = 0; i < 36; i++) {
          const dx = x + ((i % 6) - 2.5) * 0.55,
            dz = (Math.floor(i / 6) - 2.5) * 0.56;
          put(cube, m.aluminum, dx, deckY + 0.08, dz, 0.47, 0.1, 0.485);
          put(cube, m.steel, dx, deckY + 0.139, dz, 0.435, 0.03, 0.445);
          if (power > 0) {
            const active = sync || (i % 7 === 0 && (s < 0 || split > 0.5));
            put(
              cube,
              active ? (sync ? green : ivory) : m.silver,
              dx,
              deckY + 0.16,
              dz,
              0.35,
              0.013,
              (active ? 0.26 : 0.045) * power,
            );
          }
        }
        for (const edge of sides)
          for (let i = 0; i < 4; i++) {
            put(
              plate,
              m.aluminum,
              x + edge * 1.98,
              deckY + 0.12,
              (i - 1.5) * 0.94,
              0.49,
              0.19,
              0.84,
            );
            put(plate, glass, x + edge * 1.98, deckY + 0.25, (i - 1.5) * 0.94, 0.5, 0.14, 0.86);
          }
        frame(
          put,
          x,
          deckY + 0.16 + hero * 0.15,
          0,
          3.51,
          3.56,
          hero ? m.brass : m.silver,
          0.055 + hero * 0.1,
        );
      }
      // Two half-width stacks share the first socket until "split".
      const tower = windowed(106, 3306, 17306, 19146);
      if (tower > 0) {
        for (const s of sides) {
          const x = -4.68 + s * 0.83 + (s === 1 ? 8.53 * split : 0.83 * split);
          for (let i = 0; i < 24; i++) {
            const y = 0.24 + (i + 0.5) * 0.129 * tower;
            const hit = ease(5146, 7946) * 24;
            put(
              cube,
              Math.abs(i - hit) < 1.4 ? ivory : i % 4 === 0 ? m.brass : m.silver,
              x,
              y,
              0,
              1.49,
              0.043 * tower,
              2.65,
            );
            put(cube, m.steel, x, y + 0.038 * tower, 0, 1.45, 0.032 * tower, 2.6);
          }
          put(plate, glass, x, 0.24 + 1.58 * tower, 0, 1.56, 3.16 * tower, 2.73);
        }
        const route = windowed(5146, 6226, 9946, 11066);
        if (route > 0)
          for (let i = 0; i < 9; i++) {
            const u = (ease(5146, 9946) * 3 + i / 9) % 1;
            put(
              lens,
              ivory,
              -4.68 * u,
              1 + 2.4 * Math.sin(u * 2.1),
              1.54,
              0.19 * route,
              0.19 * route,
              0.19 * route,
            );
          }
      }
      if (bridge > 0 && stage < 1) {
        const spread = ease(24346, 26106);
        for (let i = 0; i < 8; i++) {
          const z = (i - 3.5) * 0.411;
          const span = 4.17 * bridge;
          put(cube, m.aluminum, 0, deckY - 0.19, z, span, 0.24, 0.31);
          put(cube, m.silver, 0, deckY - 0.058, z, span, 0.04, 0.235);
          put(cube, sync ? green : stall ? red : ivory, 0, deckY - 0.026, z, span, 0.022, 0.035);
          if (t < 16186) continue;
          for (const s of sides) {
            const approach = s < 0 ? collide : ease(26826, 27386);
            const pos = s * (1.45 - 0.1 * (i % 3)) * (1 - approach);
            const offset = stall * s * (0.18 + (i % 3) * 0.065) * (1 - approach);
            const px = (flow - 0.5) * 3.55 + pos * spread + offset;
            if (s > 0 && !stall) continue;
            const envelope = t < 24346 ? Math.min(1, Math.sin(Math.PI * flow) * 5) : 1;
            const width = (0.55 + 0.24 * sync + 2.9 * lock) * (s > 0 ? stall : 1) * envelope;
            if (width <= 0) continue;
            put(plate, signal, px, deckY + 0.092, z, width, 0.18, 0.215 - 0.112 * lock);
          }
        }
        for (const side of sides)
          put(cube, m.brass, side * 1.86 * bridge, deckY - 0.21, 0, 0.14, 0.26, 3.44);
        // Two compute lanes: the empty interval closes as the transfers align.
        const timing = windowed(26106, 27386, 30866, 32466) + windowed(43946, 44666, 49706, 50986);
        if (timing > 0)
          for (const side of sides) {
            const x = 4.68 * side;
            put(cube, m.obsidian, x, deckY + 0.26, 2, 3.36, 0.085, 0.246);
            for (const end of sides)
              put(
                cube,
                signal,
                x + end * (1.06 - 0.25 * sync),
                deckY + 0.32,
                2,
                1.1 + 0.52 * sync,
                0.058,
                0.097 * timing,
              );
          }
        const flash = windowed(26826, 27386, 27386, 28706);
        if (flash > 0)
          for (let j = 0; j < 8; j++)
            put(
              cube,
              ivory,
              0,
              0.16 + flash * 0.28,
              (j - 3.5) * 0.411,
              0.048,
              flash * 0.61,
              0.05,
              0,
              0,
              ((j % 3) - 1) * 0.54,
            );
      }
      // A single instrument bed rises over the two sockets for each close study.
      rig.root.visible = stage > 0;
      rig.root.scale.setScalar(Math.max(0.001, stage));
      rig.root.position.y = -0.31 * (1 - stage);
      if (stage > 0) {
        rig.put(plate, m.silver, 0, -0.235, 0, 14.2, 0.52, 4.98);
        rig.put(plate, m.steel, 0, 0.025, 0, 14, 0.14, 4.8);
        frame(rig.put, 0, 0.108, 0, 13.65, 4.46, m.aluminum, 0.052);
      }
      const pack = ease(52946, 56186);
      const update = ease(114108, 116588);
      // Retract into the same bed before raising the next mechanism.
      const retract =
        windowed(57426, 58026, 58026, 58626) +
        windowed(64348, 64988, 64988, 65308) +
        windowed(88188, 88428, 88428, 89308) +
        windowed(111921, 112268, 112268, 113148) +
        windowed(119068, 119548, 119548, 120028);
      instrument.root.scale.y = Math.max(0.0001, 1 - retract);
      instrument.root.position.y = 0.1 * retract;
      const board = t >= 112268 && t < 119548;
      const tables = (vault > 0 && t < 64988) || board;
      if (t >= 49706 && t < 58026) {
        const hub = 4,
          radius = 1.7,
          centerZ = -0.5;
        const pitch = (2 * Math.PI) / 32;
        const lead = -6.9 + 14 * ease(50506, 57726);
        const turn = lead / radius;
        add(pin, m.steel, hub, 0.29, centerZ, 4.18, 0.36, 4.18);
        for (const diameter of [2.6, 4.1])
          add(ring, m.brass, hub, 0.49, centerZ, diameter, diameter, diameter, -Math.PI / 2);
        for (let i = 0; i < 32; i++) {
          const angle = turn - i * pitch;
          const x = hub + radius * Math.sin(angle);
          const z = centerZ + radius * Math.cos(angle);
          add(plate, m.obsidian, x, 0.47, z, 0.26, 0.04, 0.64, 0, angle);
        }
        for (let i = -3; i <= 3; i++) {
          const r = 1.23 - Math.abs(i) * 0.055;
          add(prism, m.brass, hub, 1.21 + i * 0.21, centerZ, r, 0.18, r, 0, turn * 0.3 + i * 0.045);
        }

        // Even and odd strips share a pitch before the lanes meet the carousel tangent.
        for (let i = 0; i < 48; i++) {
          const distance = lead - i * pitch * radius;
          if (distance < -10.5) break;
          const gate = i % 2 === 0;
          const u = clamp((-distance - 3.2) / 4, 0, 1);
          const lane = u * u * (3 - 2 * u);
          const angle = Math.max(0, distance) / radius;
          const x = hub + Math.min(0, distance) + radius * Math.sin(angle);
          const z = centerZ + radius * Math.cos(angle) - (gate ? 2.28 : 0.36) * lane;
          const width = 0.23 * clamp((distance + 10.5) * 2, 0, 1);
          add(plate, gate ? sapphire : m.brass, x, 0.57, z, width, 0.16, 0.62, 0, angle);
          add(cube, gate ? m.silver : m.emerald, x, 0.66, z, width * 0.62, 0.03, 0.35, 0, angle);
        }
      } else if (tables) {
        const wave = ease(61546, 62426);
        const read = t < 42106 ? ease(39786, 41226) : ease(42106, 43359);
        const merged = t >= 49706;
        const rise = ease(32466, 35706);
        const height = 0.45 * rise;
        const brass = windowed(58026, 60266, 64348, 65308);
        for (let i = 0; i < 339; i++) {
          const x = ((i % 113) - 56) * 0.113;
          add(
            cube,
            board && update > (i % 113) / 113 ? m.brass : m.aluminum,
            x,
            0.22,
            -1.91 + Math.floor(i / 113) * 0.206,
            0.084,
            0.22,
            0.16,
          );
        }
        for (let i = 0; i < 48; i++) {
          const col = i % 12,
            row = Math.floor(i / 12);
          const x = (col - 5.5) * 1.045,
            z = (row - 1.5) * 0.698 + 0.22;
          const lit = board ? update > col / 12 : wave > col / 12;
          const h =
            height * (1 + 0.48 * Math.exp(-((16 * (board ? update : wave) - col - 2) ** 2)));
          if (h <= 0) continue;
          const fused = merged;
          for (let j = 0; j < (fused ? 1 : 2); j++) {
            const dx = x + (fused ? 0 : (j - 0.5) * 0.56);
            const w = fused ? 0.932 : 0.451;
            add(cube, m.obsidian, dx, 0.12 + h * 0.5, z, w, h, 0.59);
            add(
              cube,
              lit ? bronze : fused ? m.emerald : j ? ceramic : m.terracotta,
              dx,
              0.12 + h,
              z,
              w,
              0.055,
              0.566,
            );
            add(cube, lit ? ivory : fused ? green : red, dx, 0.156 + h, z, w * 0.68, 0.018, 0.074);
          }
          if (board && lit) add(ring, green, x, 0.18 + h, z, 0.41, 0.41, 0.41, -Math.PI / 2);
        }
        if (!board) {
          add(plate, glass, 0, 0.12 + height * 0.6, 0.2, 12.94, height * 1.25 + 0.01, 2.95);
          const bus = merged ? ease(58626, 60266) : read;
          for (let i = 0; i < 3; i++) {
            add(cube, m.silver, 0, 0.165, 1.82 + i * 0.118, 12.7, 0.054, 0.057);
            if (bus > 0 && bus < 1)
              add(
                cube,
                merged ? green : red,
                11.4 * bus - 5.7,
                0.225,
                1.82 + i * 0.118,
                1.18 * Math.sin(Math.PI * bus) ** 0.35,
                0.125,
                0.104,
              );
          }
          if (brass > 0)
            frame(add, 0, 0.76 + (1 - brass) * 1.63, 0.22, 12.86, 3.1, m.brass, 0.19 * brass);
        } else {
          for (const s of sides)
            for (let i = 0; i < 3; i++)
              add(
                plate,
                m.brass,
                s * (5.1 + i * 0.55),
                0.15 + 0.21 * update,
                1.95,
                0.44,
                0.4,
                0.32,
              );
        }
      }
      const essay = ease(75708, 78668);
      if (t >= 64988 && t < 88428) {
        const gauge = windowed(67868, 69188, 79708, 81108);
        const merge = ease(65308, 68108);
        const tile = 1 - ease(79708, 81108);
        if (tile > 0) {
          for (let i = -1; i <= 1; i++) {
            const x = i * (4.46 - merge * 0.55);
            add(plate, m.aluminum, x, 0.11 + 0.1 * tile, 0, 3.89, 0.2 * tile, 3.92);
            add(plate, m.steel, x, 0.11 + 0.21 * tile, 0, 3.81, 0.065 * tile, 3.83);
          }
          for (const s of sides)
            for (let i = 0; i < 16; i++) {
              const x = s * (4.46 - merge * 0.55) + ((i % 4) - 1.5) * 0.79;
              const z = (Math.floor(i / 4) - 1.5) * 0.79;
              add(cube, m.aluminum, x, 0.11 + 0.29 * tile, z, 0.73, 0.115 * tile, 0.73);
              add(
                cube,
                merge > (i + 1) / 17 ? green : m.obsidian,
                x,
                0.11 + 0.36 * tile,
                z,
                0.51,
                0.035 * tile,
                0.062,
              );
            }
        }
        if (gauge > 0) {
          const angle = ease(69988, 72428) * Math.PI * 0.75;
          add(ring, m.brass, 0, 0.45, 0, 3.49 * gauge, 3.49 * gauge, 3.49 * gauge, -Math.PI / 2);
          for (let i = 0; i < 64; i++) {
            const a = (i * Math.PI) / 32;
            add(
              cube,
              i === 24 ? green : m.silver,
              1.47 * Math.sin(a) * gauge,
              0.465,
              -1.47 * Math.cos(a) * gauge,
              0.045 * gauge,
              0.07,
              i % 4 ? 0.1 : 0.23,
              0,
              -a,
            );
          }
          for (const a of [angle, angle + Math.PI / 2]) {
            const x = Math.sin(a) * gauge,
              z = -Math.cos(a) * gauge;
            add(
              cube,
              a === angle ? green : ivory,
              x * 0.64,
              0.54,
              z * 0.64,
              0.108 * gauge,
              0.09,
              1.28 * gauge,
              0,
              -a,
            );
            add(
              lens,
              a === angle ? green : ivory,
              x * 1.28,
              0.54,
              z * 1.28,
              0.24 * gauge,
              0.24 * gauge,
              0.24 * gauge,
            );
          }
          add(pin, m.brass, 0, 0.55, 0, 0.37 * gauge, 0.23, 0.37 * gauge);
        }
        const meter = windowed(75068, 75708, 79708, 80548);
        if (meter > 0) {
          const length = ((10 * 8590) / 10350.3 + (10 - (10 * 8590) / 10350.3) * essay) * meter;
          add(cube, m.obsidian, 0, 0.44, 1.99, 10.1 * meter, 0.17, 0.26);
          add(cube, green, -5 * meter + length / 2, 0.55, 1.99, length, 0.08, 0.17);
        }
        const braid = ease(79708, 81108);
        if (braid > 0) {
          const scan = ease(84508, 87388);
          const aperture = ease(83388, 84508);
          for (const s of sides)
            for (let i = 0; i < 96; i++) {
              const u = i / 95,
                x = -6.25 + u * 7.38;
              const a = u * 10 - (t - 79708) * 0.003;
              const amp = (1 - u ** 3) * braid;
              add(
                lens,
                s < 0 ? green : ivory,
                x,
                0.83 + s * 0.49 * Math.cos(a) * amp,
                s * 1.23 * Math.sin(a) * amp,
                0.22 * braid,
                0.16 * braid,
                0.19 * braid,
              );
            }
          for (let i = 0; i < 80; i++) {
            const x = i % 10,
              z = Math.floor(i / 10);
            const h = 0.14 + (0.6 + 0.7 * Math.sin(i * 0.37) ** 2) * (1 - ease(85308, 86788));
            add(
              cube,
              scan * 10 > x ? m.emerald : m.aluminum,
              1.62 + x * 0.485,
              0.11 + h * braid * 0.5,
              (z - 3.5) * 0.442,
              0.4,
              h * braid,
              0.36,
            );
          }
          if (aperture > 0)
            frame(add, 1.62 + 4.365 * scan, 1.68, 0, 0.51, 3.64, m.brass, 0.095 * aperture);
        }
      }
      const save = ease(103948, 109188);
      const jobs = [94748, 97188, 99148];
      const impacts = [96028, 98188, 100428];
      const fit = ease(107948, 109188);
      if (t >= 88428 && t < 112268) {
        const ceiling = 3.21;
        add(plate, glass, 0, ceiling, 0, 13.77, 0.128, 3.1);
        frame(add, 0, ceiling, 0, 13.78, 3.1, ice, 0.043);
        signal.emissive.copy(red.emissive).lerp(green.emissive, save).multiplyScalar(0.38);
        jobs.forEach((start, i) => {
          const x = (i - 1) * 4.42;
          const amount = ease(start, impacts[i]);
          const h = amount * (3.34 + i * 0.136 - save * (1.26 + i * 0.31));
          add(plate, m.aluminum, x, 0.185, 0, 3.32, 0.16, 2.32);
          if (!h) return;
          add(plate, signal, x, 0.27 + h * 0.5, 0, 2.94, h, 1.97);
          for (let j = 1; j < 14; j++)
            add(cube, m.steel, x, 0.27 + (h * j) / 14, 0, 2.97, 0.041 * amount, 2.01);
          add(plate, glass, x, 0.27 + h * 0.5, 0, 3.06, h + 0.035 * amount, 2.13);
          if (h > ceiling - 0.27) {
            const stress = clamp((h - ceiling + 0.27) * 3, 0, 1);
            for (let j = 0; j < 7; j++)
              add(
                cube,
                ivory,
                x + Math.sin(j * 9) * 1.53,
                ceiling + 0.08,
                Math.cos(j * 9),
                0.031,
                0.025,
                stress * 0.99,
                0,
                j * 9,
              );
          }
          if (fit > 0) {
            add(cube, ivory, x - 0.124, 2.99, 1.14, 0.27 * fit, 0.063, 0.064, 0, 0, -0.74);
            add(cube, ivory, x + 0.119, 3.06, 1.14, 0.49 * fit, 0.063, 0.064, 0, 0, 0.84);
          }
        });
        if (save > 0 && save < 1)
          frame(add, 0, 4.09 - 1.49 * save, 0, 13.44, 2.48, green, 0.09 * Math.sin(Math.PI * save));
      }
      const checks = ease(119548, 122348);
      if (t >= 119548 && t < 127708) {
        for (let i = 0; i < 42; i++) {
          const x = (Math.floor(i / 7) - 2.5) * 2.11,
            z = ((i % 7) - 3) * 0.58;
          if (i % 7 === 0) add(plate, ceramic, x, 0.11 + 0.08, 0, 1.86, 0.16, 4.18);
          add(pin, m.obsidian, x, 0.11 + 0.19, z, 0.53, 0.11, 0.53);
          add(pin, m.silver, x, 0.11 + 0.25, z, 0.448, 0.04, 0.448);
          add(lens, checks * 42 >= i + 1 ? green : m.steel, x, 0.11 + 0.29, z, 0.346, 0.18, 0.346);
        }
      }
      hardware.end();
      rig.end();
      instrument.end();
      const chips = [
        'Chip 0   /   H200 SXM',
        t < 14586
          ? '24 specialist layers'
          : t >= 26106 && t < 30866
            ? 'Idle gap'
            : t >= 45386 && t < 49706
              ? 'No idle gap'
              : 'NVLink bridge',
        'Chip 1   /   H200 SXM',
      ];
      const weights = ['Coral: filter  /  gate', 'Chip memory  ·  HBM3e', 'Slate: expand  /  up'];
      const throughput = '10,952.2 → 12,511.4 tok/s/GPU';
      const jobLabels = ['12 articles  ·  1k × 12', 'Report  ·  16k × 1', 'Book  ·  32k × 1'].map(
        (name, i) =>
          t < impacts[i]
            ? name
            : t < 103948
              ? name + (i === 0 ? '   /   OOM 2 of 3' : '   /   OOM')
              : t < 109188
                ? name
                : name + '   /   Fits',
      );
      const count = 435 - Math.round(48 * pack);
      const number = (v: number) =>
        v.toLocaleString('en-US', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        });
      if (t < 5146)
        titles(
          'GPT-OSS-20B    /    2 × NVIDIA H200 SXM',
          'Which specialists wake up?',
          chips,
          gold,
        );
      else if (t < 11066)
        titles(
          t < 9279 ? 'WORD PIECE    /    TOKEN' : 'MIXTURE OF EXPERTS',
          'Only a few per token',
          chips,
          gold,
        );
      else if (t < 14586)
        titles('24 SPECIALIST LAYERS', 'Split the work across two chips', chips, gold);
      else if (t < 17306) titles('FAST CHIP BRIDGE', 'NVLink', chips, gold);
      else if (t < 21746)
        titles(
          'TWO-WAY EXPERT PARALLELISM',
          'Two chips, one model' + (t >= 20586 ? '   ·   EP2' : ''),
          chips,
          mint,
        );
      else if (t < 26106)
        titles(
          'DEFAULT SETUP',
          t < 24346 ? 'The cost of coordination' : 'The bridge stalls both chips',
          chips,
          salmon,
        );
      else if (t < 30866)
        titles(
          'TWO STAGGERED TRANSFERS',
          t < 27386 ? 'Two waves arrive out of sync' : 'Both chips wait',
          chips,
          salmon,
        );
      else if (t < 39146)
        titles(
          'SEPARATE WEIGHT TABLES',
          t < 35706
            ? 'One table for each operation'
            : '435 separate blocks' + (t >= 38266 ? '   ·   tensors' : ''),
          weights,
          salmon,
        );
      else if (t < 43359)
        titles(
          '10,952.2 TOK/S/GPU',
          'Same data, two reads',
          ['Chip memory', 'Read ' + (t < 42106 ? '1' : '2') + ' of 2', 'Compute grid'],
          salmon,
        );
      else if (t < 49706)
        titles(
          'NVLINK    /    SYNCHRONIZED TRANSFER',
          t < 47946 ? 'One wave keeps both chips busy' : 'Single-wave EP2',
          chips,
          mint,
        );
      else if (t < 58026)
        titles(
          t < 56746 ? 'FILTER + EXPAND' : 'GATE-UP PACKING',
          t < 52946 ? 'Two views of one input' : '435 → ' + count + ' weight blocks',
          pack < 1
            ? ['Sapphire  /  gate_proj', 'Interleaved weights', 'Gold  /  up_proj']
            : ['48 fewer blocks', 'One memory read', '24 layers'],
          mint,
        );
      else if (t < 64348)
        titles(
          'UNIFIED COMPUTE FRAME',
          t < 62786 ? 'One sweep for all specialists' : 'BF16 grouped GEMM',
          ['Multiply and add across every active specialist'],
          gold,
        );
      else if (t < 69188)
        titles(
          'FAST ON-CHIP WORKSPACE    /    SRAM',
          'Keep the math on the chip',
          ['Three steps share one workspace'],
          mint,
        );
      else if (t < 75068)
        titles(
          '16-BIT ROUNDING GAUGE',
          t < 74028 ? 'Rotate the position vectors' : 'Fused RoPE',
          [
            t < 72428
              ? 'Round each product to BF16 before combining them'
              : 'BF16(x₁ × cos θ)  ±  BF16(x₂ × sin θ)     ·     15-digit match',
          ],
          gold,
        );
      else if (t < 79708)
        titles(
          'ONE 2,000-TOKEN ESSAY    /    2k × 1',
          '8,590.0 → ' + number(8590 + 1760.3 * essay) + ' tok/s/GPU',
          ['Fused RoPE   ·   ' + (t < 77228 ? 'Exact BF16 rounding' : '1.205× speedup')],
          mint,
        );
      else if (t < 83228)
        titles(
          'SIGNAL BALANCING + GATING',
          t < 81548 ? 'Merge two steps' : 'RMSNorm + SwiGLU',
          ['Balanced signal', 'Feature gate'],
          mint,
        );
      else if (t < 88188)
        titles(
          'NEXT-WORD SCORES',
          t < 86788 ? 'Score a small slice at a time' : 'Chunked cross entropy',
          ['Combined signal', 'Sliding aperture   /   word scores'],
          mint,
        );
      else if (t < 103948)
        titles(
          'CHIP MEMORY LIMIT    /    HBM3e',
          t < 96028
            ? '141 GiB ceiling'
            : t < 101868
              ? 'Above the 141 GiB ceiling'
              : 'Out of memory   ·   OOM',
          jobLabels,
          salmon,
        );
      else if (t < 111921)
        titles(
          t < 109748 ? 'COMPACT TEMPORARY LAYER NOTES' : '12 ARTICLES    /    17,928.6 TOK/S/GPU',
          t < 105588
            ? 'Make the same work fit'
            : t < 109748
              ? '17.1 to 28.9 GiB saved'
              : '3/3 OOM rescues',
          jobLabels,
          mint,
        );
      else if (t < 119068)
        titles(
          '387 WEIGHT BLOCKS',
          t < 116588 ? 'Every weight updates live' : '0 frozen packed expert parameters',
          ['Rings mark live updates   ·   End stops guard empty slots'],
          gold,
        );
      else if (t < 125948)
        titles(
          '6 WORKLOADS    ×    7 CHECKS',
          Math.floor(checks * 42) + '/42 accuracy checks pass',
          [
            t < 122908
              ? 'Each column is one workload'
              : t < 124428
                ? 'Pure BF16'
                : 'Pure BF16    ·    0 hidden flags',
          ],
          mint,
        );
      else if (t < 128668) titles('GPT-OSS-20B    /    EP2', 'Two H200s in lockstep', chips, mint);
      else if (t < 136508)
        titles(
          '6/6 WORKLOADS FASTER BEYOND NOISE',
          t < 129468
            ? 'Tokens per second per chip'
            : t < 131708
              ? '10,952.2 tok/s/GPU'
              : '10,952.2 → ' + number(10952.2 + 1559.2 * ease(131708, 134108)) + ' tok/s/GPU',
          chips,
          mint,
        );
      else {
        const metrics = [
          ['1.142×', 'GEOMEAN SPEEDUP'],
          ['3/3', 'OOM RESCUES'],
          ['0', 'FROZEN PARAMETERS'],
        ];

        const reveal = [ease(136508, 137628), ease(139068, 139508), ease(141148, 141548)];
        top.write('hero' + reveal.join(), (line) => {
          metrics.forEach(([value, caption], i) => {
            const x = 1280 + (i - (reveal[1] + reveal[2]) / 2) * 665;
            if (!reveal[i]) return;
            line(value, x, 79, 124 * reveal[i], i === 0 ? mint : white, 640);
            line(caption, x, 184, 33 * reveal[i], white, 620);
          });
        });
        bottom.write(throughput, (line) => line(throughput, 1280, 40, 54, mint, 1960));
      }
    }
    return {
      draw,
      dispose() {
        scene.background = old;
        hardware.dispose();
        instrument.dispose();
        rig.dispose();
        hud.removeFromParent();
        light.removeFromParent();
        for (const r of [
          top,
          bottom,
          curtain,
          bronze,
          sapphire,
          prism,
          ceramic,
          glass,
          green,
          red,
          signal,
          ice,
          ivory,
          cube,
          plate,
          plane,
          lens,
          ring,
          pin,
          floor,
        ])
          r.dispose();
      },
    };
  },
};
