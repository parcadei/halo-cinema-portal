import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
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
    'Saving the forward pass',
    'Each layer saves its intermediate results as [activations]. The weights stay fixed.',
    [
      [0, 'When a model guesses wrong,'],
      [1.76, 'how does training know'],
      [2.88, 'which of its millions of'],
      [4.24, 'tunable weight knobs to turn?'],
      [6.4, 'First, before any knob moves,'],
      [8.88, 'data flows forward'],
      [10.08, 'through dozens of layers.'],
      [11.76, 'Along the way,'],
      [12.72, 'each layer leaves behind'],
      [14, 'intermediate scratch results'],
      [15.68, 'that training must remember'],
      [17.04, 'for the return trip,'],
      [18.48, 'temporary snapshots'],
      [19.76, 'called activations.'],
    ],
  ),
  chapter(
    'Tracing the error',
    'The return pass uses the saved [activations] to find a [gradient] for each weight.',
    [
      [22.64, 'Once data reaches the end,'],
      [24.44, 'training measures the prediction error'],
      [26.08, 'and traces that error backward'],
      [27.84, 'through every layer.'],
      [29.36, 'Using those saved activations,'],
      [31.2, 'that return trip calculates'],
      [32.8, 'how much each weight caused the mistake,'],
      [35.24, 'giving every knob a'],
      [36.32, 'directional nudge'],
      [37.52, 'called a gradient.'],
    ],
  ),
  chapter(
    'Steering the update',
    'An [optimizer] such as [AdamW] uses recent gradients to choose the direction and size of each step.',
    [
      [39.76, 'The catch is that one gradient'],
      [41.52, 'only reflects a single'],
      [43.04, 'noisy training sample,'],
      [44.64, 'so jumping blindly'],
      [45.88, 'risks bouncing past the goal.'],
      [47.84, 'Instead, a careful update engine'],
      [50, "tracks each weight's"],
      [51.16, 'running momentum and step scale'],
      [52.88, 'so millions of knobs'],
      [54.08, 'adjust smoothly without overshooting.'],
      [56.68, 'That steady steering rule'],
      [58.08, 'is an optimizer,'],
      [59.28, 'such as AdamW.'],
    ],
  ),
  chapter(
    'Measuring speed and accuracy',
    'The [geomean] summarizes speedups across document sizes. Separate [parity checks] compare the results.',
    [
      [61.728, 'When engineers accelerate'],
      [63, 'these training steps,'],
      [64.32, 'short notes and long books'],
      [65.84, 'rarely speed up equally.'],
      [67.6, "That's why we judge speedups"],
      [68.88, 'across many document sizes'],
      [70.68, 'using a fair average'],
      [71.84, 'called a geomean.'],
      [73.28, 'Finally, we'],
      [74.32, 'verify nothing broke'],
      [75.48, 'and every number still matches'],
      [77.36, 'using strict parity checks.'],
    ],
  ),
];

// Track the signal laterally while continuously opening the field of view in world units.
function key(t: number, x: number, z: number, offset: number): CameraKey {
  return { t, position: [x + offset, 11.3, z], lookAt: [x, 4.3, 0], fov: 26 };
}
const rail = new CameraRail([
  key(0, 1, 35, 6),
  key(8.88, 0.88, 35.6, 5),
  key(22.64, 1.4, 36.2, 4),
  key(26.24, 1.4, 36.4, 4),
  key(39.76, 0.6, 37, 3),
  key(47.84, 0.28, 37.3, 3),
  key(59.6, 0.6, 37.8, 2),
  key(61.728, 0.6, 38, 2),
  key(64.32, 32, 38.2, 2),
  key(78.48, 32, 38.6, 0),
]);

const headings: [number, string][] = [
  [6.4, 'Forward pass'],
  [18.48, 'Scratch snapshots'],
  [20.24, 'Scratch snapshots  ·  ACTIVATIONS'],
  [22.64, 'Prediction error'],
  [27.28, 'Backward pass'],
  [36.32, 'Directional nudge'],
  [37.84, 'Directional nudge  ·  GRADIENT'],
  [39.76, 'One noisy sample'],
  [47.84, 'Control the update'],
  [51.16, 'Momentum + step scale'],
  [58.64, 'Momentum + step scale  ·  OPTIMIZER'],
  [59.6, 'Momentum + step scale  ·  OPTIMIZER (AdamW)'],
];

const mount: CinemaTourSpec['mount'] = (scene, p) => {
  const old = scene.background;
  scene.background = new Color('#f5f4f0');
  const bench = batches(),
    rig = batches(),
    gallery = batches(),
    parity = batches();
  gallery.root.position.x = 32;
  const lamp = new PointLight(0xffb040, 0, 4);
  scene.add(bench.root, rig.root, gallery.root, parity.root, lamp);
  const box = new BoxGeometry();
  const casework = new RoundedBoxGeometry(1, 1, 1, 3, 0.065);
  const drum = new CylinderGeometry(1, 1, 1, 48).rotateX(Math.PI / 2);
  const ring = new TorusGeometry(1, 0.09, 10, 56);
  const ball = new SphereGeometry(1, 32, 20);
  const prism = new OctahedronGeometry();
  const plane = new PlaneGeometry();
  const labels = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>();

  function label(
    text: string,
    x: number,
    y: number,
    z: number,
    size: number,
    light = false,
    mono = false,
  ) {
    let mesh = labels.get(text);
    if (!mesh) {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      const font = mono
        ? "600 128px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "700 128px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      ctx.font = font;
      canvas.width = Math.ceil(ctx.measureText(text).width) + 96;
      canvas.height = 192;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (light && typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(0, 0, canvas.width, canvas.height, 48);
        ctx.fillStyle = 'rgba(16, 20, 25, 0.95)';
        ctx.fill();
      }
      ctx.fillStyle = light ? '#fffaf1' : '#15181c';
      ctx.shadowColor = light ? '#15181c' : 'rgba(248, 246, 240, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillText(text, canvas.width / 2, 96);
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
      scene.add(mesh);
      labels.set(text, mesh);
    }
    mesh.visible = true;
    mesh.position.set(x + origin, y, z);
    mesh.scale.set((size * mesh.material.map!.image.width) / 128, size * 1.5, 1);
  }

  let origin = 0;
  function draw(t: number) {
    const ease = (a: number, b: number) => {
      const u = clamp((t - a) / (b - a), 0, 1);
      return u * u * (3 - 2 * u);
    };
    labels.forEach((m) => (m.visible = false));
    bench.begin();
    rig.begin();
    gallery.begin();
    parity.begin();
    lamp.intensity = 0;
    const slide = ease(39.76, 40.96);
    rig.root.position.x = -26 * (1 - slide);
    origin = 0;
    if (t < 64.32) {
      const put = bench.put;
      const forward = ease(8.88, 11.76),
        backward = ease(26.24, 29.36);
      const update = ease(54.08, 56.68);
      const head = backward ? 10 - 19.6 * backward : -9.6 + 19.6 * forward;
      if ((forward > 0 && forward < 1) || (backward > 0 && backward < 1)) {
        const color = backward ? p.laser : p.gold;
        lamp.color.copy(color.color);
        lamp.intensity = 3;
        lamp.position.set(head, 2.85, 1.15);
        put(
          box,
          color,
          (head + (backward ? 10 : -9.6)) / 2,
          2.85,
          0.97,
          Math.abs(head - (backward ? 10 : -9.6)),
          0.1,
          0.12,
        );
        put(ball, color, head, 2.85, 1.12, 0.2, 0.2, 0.2);
      }
      for (let i = 0; i < 8; i++) {
        const x = -8.4 + i * 2.4;
        put(casework, p.steel, x, 0.32, 0, 2.38, 0.64, 2.5);
        put(casework, p.aluminum, x, 3, -0.23, 2.25, 5, 1.4);
        put(casework, p.ceramic, x, 3.1, 0.52, 2.16, 4.95, 0.1);
        put(box, p.obsidian, x, 2.85, 0.62, 2.4, 0.65, 0.1);
        put(drum, p.steel, x, 2.85, 0.76, 0.55, 0.55, 0.16);
        const turn = clamp((forward * 19.6 - x + 0.2) / 2.8, 0, 1);
        put(box, p.silver, x, 2.85, 0.87, 0.84, 0.1, 0.05, 0, 0, turn * Math.PI);
        put(box, p.silver, x, 1.12, 1.24, 2, 0.13, 1.52);
        put(box, p.obsidian, x, 1.69, 0.61, 1.86, 0.86, 0.1);
        const saved = ease(11.76 + (i * (17.68 - 11.76)) / 7, 12.72 + (i * (17.68 - 11.76)) / 7);
        const delay = ((7 - i) * (35.24 - 30.16)) / 7;
        const read = ease(29.36 + delay, 30.16 + delay);
        const slab = saved * (1 - read);
        if (slab > 0) {
          const z = 0.79 + slab;
          put(casework, p.glass, x, 1.61, z, 1.72, 0.83, 0.21);
          put(box, p.jadeGlass, x, 1.97, z + 0.14, 1.7, 0.13, 0.05);
          for (let j = 0; j < 5; j++)
            put(
              box,
              p.strip,
              x + (j - 2) * 0.26,
              1.58,
              z + 0.13,
              0.09,
              0.14 + 0.08 * ((i + j) % 4),
              0.03,
            );
          if (read > 0.65) put(box, p.warm, x, 1.6, 0.72, 1.6, 0.14, 0.05);
        }
        for (const side of [-1, 1]) {
          const cx = x + side * 0.5;
          for (let tick = -3; tick <= 3; tick++) {
            const theta = tick * 0.39;
            put(
              box,
              p.silver,
              cx + 0.416 * Math.sin(theta),
              4.18 + 0.416 * Math.cos(theta),
              0.8,
              0.024,
              0.065,
              0.022,
              0,
              0,
              -theta,
            );
          }
          put(drum, p.aluminum, x + side * 0.91, 5.35, 0.61, 0.066, 0.066, 0.05);
          const direction = (i % 2 ? side : -side) * (0.58 + 0.15 * (i % 3));
          const angle = direction * update;
          put(drum, p.steel, cx, 4.18, 0.68, 0.47, 0.47, 0.2);
          put(drum, p.brass, cx, 4.18, 0.92, 0.38, 0.38, 0.28);
          put(
            box,
            update === 1 ? p.mint : p.obsidian,
            cx + 0.23 * Math.sin(angle),
            4.18 + 0.23 * Math.cos(angle),
            1.08,
            0.072,
            0.27,
            0.03,
            0,
            0,
            -angle,
          );
          if (read > 0.9 && !update) {
            const a = direction * (1 + 0.13 * Math.sin((t - 35.24) * 26 + i)) * ease(35.24, 37.04);
            put(
              box,
              p.brass,
              cx + 0.31 * Math.sin(a),
              4.68 + 0.31 * Math.cos(a),
              1.15,
              0.09,
              0.65,
              0.1,
              0,
              0,
              -a,
            );
            put(
              box,
              p.terracotta,
              cx + 0.63 * Math.sin(a),
              4.68 + 0.63 * Math.cos(a),
              1.15,
              0.16,
              0.16,
              0.1,
              0,
              0,
              0.785,
            );
          }
        }
      }
      const gap = ease(24.72, 25.68);
      put(casework, p.steel, 10.8, 2.8, 0, 2.32, 5.6, 1.6);
      for (const side of [-1, 1]) {
        const h = 1.26 + side * gap * 0.56;
        put(
          box,
          side < 0 ? p.ceramic : p.terracotta,
          10.8 + side * 0.4,
          0.6 + h / 2,
          0.9,
          0.58,
          h,
          0.16,
        );
      }
      const pulse = t < 1.04 ? 0.15 : 0.15 + 0.06 * Math.sin(7 * (t - 1.04));
      put(ball, t < 1.04 ? p.idle : p.terracotta, 10.8, 5.14, 0.9, pulse, pulse, pulse);
      if (t <= 61.728) {
        label('Predicted', 10.8, 4.62, 0.83, 0.28, true);
        label('cloud', 10.8, 4.06, 0.83, 0.37, true);
        label('Target', 10.8, 3.48, 0.83, 0.28, true);
        label('rain', 10.8, 2.92, 0.83, 0.37, true);
        let heading = 'Which weights should change?';
        for (const [start, title] of headings) {
          if (t < start) break;
          heading = title;
        }
        label(heading, 0, 7.35, 0, t >= 59.6 ? 0.72 : 0.84);
      }
    }
    if (slide > 0 && t < 64.32) {
      const put = rig.put;
      for (const z of [3, 5]) bench.put(box, p.brass, 0, 0.025, z, 20, 0.05, 0.08);
      put(casework, p.steel, 0, 0.51, 4, 16, 1.02, 2.6);
      put(casework, p.aluminum, 0, 1.05, 4, 15.8, 0.16, 2.4);
      const valley = (x: number) => 1.25 + 0.145 * x * x;
      for (let j = -20; j <= 20; j++) {
        const x = j * 0.17;
        put(
          box,
          p.ceramic,
          x - 4,
          valley(x),
          4,
          0.18 * Math.hypot(1, 0.29 * x),
          0.22,
          1.36,
          0,
          0,
          Math.atan(0.29 * x),
        );
      }
      const smooth = t >= 47.84;
      const x = smooth
        ? -3 * (1 - ease(52.4, 56.68))
        : -3 + 6 * ease(44.8, 45.88) - 5.6 * ease(45.88, 46.64) + 4.8 * ease(46.64, 47.84);
      put(ball, smooth ? p.emerald : p.terracotta, x - 4, valley(x) + 0.49, 4, 0.38, 0.38, 0.38);
      put(
        ring,
        !smooth && t >= 45.88 ? p.redGlass : p.brass,
        -4,
        1.28,
        4,
        0.49,
        0.49,
        0.49,
        Math.PI / 2,
      );
      const lean = t < 43.04 ? 1 : t < 43.92 ? -1 : 1.3 - 0.85 * ease(47.84, 51.36);
      put(box, p.brass, -4, 3.25, 4.54, Math.abs(lean) * 1.6, 0.1, 0.12);
      for (const side of [-1, 1])
        put(
          box,
          p.terracotta,
          -4 + lean * 0.8,
          3.25 + side * 0.12,
          4.54,
          0.43,
          0.11,
          0.14,
          0,
          0,
          -side * Math.sign(lean) * 0.75,
        );
      put(casework, p.steel, 4, 2.55, 3.35, 7.6, 3.0, 0.72);
      put(casework, p.glass, 4, 2.55, 3.84, 7.32, 2.76, 0.22);
      const spin = 12 * ease(50, 56.68);
      put(ring, p.brass, 2, 2.55, 4.35, 0.84, 0.84, 0.84);
      put(drum, p.silver, 2, 2.55, 4.35, 0.28, 0.28, 0.36);
      for (let j = 0; j < 3; j++)
        put(box, p.brass, 2, 2.55, 4.34, 1.62, 0.12, 0.15, 0, 0, spin + (j * Math.PI) / 3);
      put(box, p.silver, 5.55, 2.55, 4.65, 3.85, 0.22, 0.22);
      for (let j = 0; j < 9; j++) {
        const h = 0.66 - j * 0.045;
        put(
          drum,
          p.aluminum,
          4.25 + j * (0.34 - 0.18 * ease(52.08, 54.08)),
          2.55,
          4.65,
          h,
          h,
          0.14,
          0,
          Math.PI / 2,
        );
      }
      if (slide === 1 && t <= 61.728) {
        label(
          smooth ? 'Measured step' : t >= 45.88 ? 'Overshoot' : 'Raw gradient',
          -4,
          0.65,
          4.22,
          0.55,
          true,
        );
        if (t >= 51.16) label('Momentum', 2, 0.65, 4.22, 0.5, true);
        if (t >= 52.08) label('Step scale', 5.8, 0.65, 4.22, 0.5, true);
      }
    }
    if (t > 61.728) {
      const put = gallery.put;
      origin = gallery.root.position.x;
      const ratios = [1.2, 1.8, 2.4, 4.1];
      const names = ['Short note', 'Medium essay', 'Long report', 'Full book'];
      put(casework, p.steel, -5.5, 0.65, 0, 11, 1.3, 2.4);
      if (t >= 64.32) label('Speedup by document size', -5.72, 8.25, 0, 0.62);
      const combine = ease(68.88, 71.36);
      for (let i = 0; i < 4; i++) {
        const x = -9.4 + i * 2.55;
        const h = ratios[i] * 1.2 * ease([64.32, 64.56, 65.04, 65.36][i], 67.6);
        put(casework, p.aluminum, x, 3.87, -0.55, 1.55, 5.2, 0.46);
        if (t >= 64.32) label(names[i], x, 0.7, 1.22, 0.32, true);
        if (h > 0) {
          put(casework, p.jadeGlass, x, 1.3 + h / 2, 0.16, 1.46, h, 0.87);
          put(box, p.mint, x, 1.34 + h, 0.18, 1.43, 0.08, 0.91);
          label(ratios[i].toFixed(1) + '×', x, 2.04 + h, 0.96, 0.51, true, true);
        }
        if (combine > 0) {
          const dx = (0.65 - x) * combine,
            dy = (3.7 - 1.3 - h) * combine;
          put(
            box,
            p.gold,
            x + dx / 2,
            1.3 + h + dy / 2,
            0.81,
            Math.hypot(dx, dy),
            0.045,
            0.045,
            0,
            0,
            Math.atan2(dy, dx),
          );
        }
      }
      put(casework, p.steel, 0.98, 0.65, 0, 1.9, 1.3, 2.4);
      put(drum, p.brass, 0.65, 2.15, 0, 0.22, 0.22, 1.8, Math.PI / 2);
      put(prism, p.glass, 0.65, 3.7, 0.55, 1.08, 1.1, 1.08, 0, combine * 2);
      const mean = ratios.reduce((a, b) => a * b, 1) ** 0.25;
      const height = mean * 1.2 * ease(71.36, 72.24);
      if (height > 0) put(casework, p.brass, 0.65, 4.8 + height / 2, 0.55, 1.18, height, 0.89);
      if (t >= 72.24) {
        label('GEOMEAN', 0.65, 8.25, 0, 0.55);
        label(mean.toFixed(2) + '×', 0.65, 5.94, 1.04, 0.46, true, true);
      }
      const gate = ease(73.28, 74.32);
      if (gate > 0) {
        const put = parity.put;
        parity.root.position.x = origin + 15 * (1 - gate);
        put(casework, p.steel, 7, 3.15, 0, 9, 6.3, 1.7);
        if (gate === 1) {
          label('Original math', 7, 5.49, 0.88, 0.53, true);
          label('Accelerated step', 7, 3.48, 0.88, 0.53, true);
        }
        for (const y of [2.42, 4.43]) put(box, p.silver, 7, y - 0.53, 1.24, 8.5, 0.12, 0.74);
        for (let i = 0; i < 7; i++) {
          const x = 3.7 + i * 1.1;
          const delay = (i * (78.48 - 75.76)) / 6;
          const travel = ease(74.32 + delay, 75.76 + delay);
          const pass = travel === 1;
          for (const y of [2.42, 4.43]) {
            put(ring, p.brass, x, y, 1.35, 0.43, 0.43, 0.43, 0, Math.PI / 2);
            put(ball, p.pearl, x - 0.52 + travel * 0.82, y, 1.35, 0.27, 0.27, 0.27);
          }
          put(drum, pass ? p.emerald : p.obsidian, x, 1, 0.94, 0.3, 0.3, 0.15);
          put(drum, pass ? p.mint : p.idle, x, 1, 1.06, 0.18, 0.18, 0.08);
        }
        if (gate === 1) label(t >= 78.48 ? 'PARITY CHECKS  ·  PASS' : 'Compare outputs', 7, 8.25, 0, 0.65);
      }
    }
    bench.end();
    rig.end();
    gallery.end();
    parity.end();
  }
  return {
    draw,
    dispose() {
      scene.background = old;
      lamp.removeFromParent();
      lamp.dispose();
      bench.dispose();
      rig.dispose();
      gallery.dispose();
      parity.dispose();
      for (const mesh of labels.values()) {
        mesh.removeFromParent();
        mesh.material.map!.dispose();
        mesh.material.dispose();
      }
      labels.clear();
      for (const geometry of [box, casework, drum, ring, ball, prism, plane]) geometry.dispose();
    },
  };
};

export const foundation04Cinema: CinemaTourSpec = {
  id: 'foundations-f04',
  track: 14,
  title: 'Activations, Gradients & AdamW',
  duration: 80.32,
  audio: { voiceover: '/audio/f04-vo.mp3', music: '/audio/f04-score.mp3', musicVolume: 0.16 },
  beats,
  rail,
  mount,
  glossary: {
    activations:
      'Intermediate layer results saved during the forward pass so training can compute weight updates on the return pass.',
    gradient:
      'A directional nudge showing how much changing a single weight shifts the final prediction error.',
    optimizer:
      'The update rule that turns noisy per-step gradients into smooth, stable weight adjustments.',
    AdamW:
      "An optimizer that tracks each weight's running momentum and recent step scale while gently shrinking oversized weights.",
    geomean:
      'Geometric mean: multiply speedup ratios across all tested document sizes and take the matching root so no single size dominates.',
    'parity checks':
      'Strict tests comparing optimized outputs against the exact baseline to verify that speedups never change the math.',
  },
};
