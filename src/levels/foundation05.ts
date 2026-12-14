import {
  CanvasTexture, Color, CylinderGeometry, Group, LinearMipmapLinearFilter, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, SRGBColorSpace,
  TorusGeometry, type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { batches } from '../engine/batches';
import { CameraRail, type CameraKey } from '../engine/cameraRail';
import type { CinemaBeat, CinemaTourSpec } from '../engine/cinema';
import { clamp } from '../engine/physics';

// Scribe gives absolute seconds; Timeline expects offsets within each beat.
function chapter(title: string, paragraph: string, cues: CinemaBeat['captions']): CinemaBeat {
  const start = cues[0][0];
  return { title, paragraph, start, captions: cues.map(([t, line]) => [t - start, line]) };
}

const beats = [
  chapter('Inside the H200',
    'A [CPU] makes decisions in sequence. A [GPU] runs many calculations at once. Data moves from [HBM] through [SRAM] to [registers].', [
      [0, 'A standard processor uses a few fast'],
      [2.56, 'general-purpose cores for step-by-step decisions,'],
      [5.72, 'a CPU.'],
      [7.08, 'AI instead runs matrix math'],
      [9.28, 'across huge grids at once,'],
      [11.36, 'using thousands of simple'],
      [12.8, 'parallel calculators, called GPUs.'],
      [15.76, 'Instead of reading normal CPU RAM,'],
      [18.12, 'an NVIDIA H200 keeps'],
      [20, 'dedicated video memory beside its silicon,'],
      [22.52, 'called VRAM.'],
      [23.76, 'That massive 141 GB warehouse'],
      [26.72, 'is high-bandwidth memory, or HBM.'],
      [29.6, 'Closer in, tiny blazing-fast'],
      [32.24, 'on-chip workbenches called SRAM'],
      [34.56, 'feed instant in-hand slots'],
      [36.32, 'right beside the math units,'],
      [37.96, 'called registers.'],
    ]),
  chapter('Waiting for data',
    'Fast cores can sit idle. Memory [bandwidth] limits how quickly new data reaches them.', [
      [40.56, 'The catch is,'],
      [41.72, 'even though those math cores are ridiculously fast,'],
      [44.68, 'they often sit idle waiting on'],
      [46.16, 'deliveries from HBM.'],
      [47.92, 'Carrying data down that warehouse corridor'],
      [50, 'is far slower than'],
      [51.36, 'multiplying in registers,'],
      [52.88, 'creating a memory bandwidth bottleneck.'],
    ]),
  chapter('The 141 GB ceiling',
    'Training saves [activations] for each [token]. When the model and its saved results exceed capacity, training stops with an [OOM] error.', [
      [56.24, 'Speed is not the only wall.'],
      [58.4, 'To learn backward during training,'],
      [60.36, 'each layer saves intermediate results,'],
      [62.68, 'called activations,'],
      [63.92, 'for every word piece, or token.'],
      [66.24, 'Long book-length documents'],
      [67.92, 'pile those notes past'],
      [69.32, 'the 141 GB ceiling,'],
      [71.52, 'crashing out of memory,'],
      [72.88, 'or OOM.'],
    ]),
  chapter('Making a book fit',
    '[TapeSAC] keeps costly [attention] results and uses spare compute time to rebuild cheaper ones. The same 32,000 tokens now fit.', [
      [75.2, 'Instead of saving everything,'],
      [76.8, 'we trade spare math speed'],
      [78.32, 'for warehouse space.'],
      [79.76, 'Keeping costly word-matching results, attention,'],
      [83, 'while rebuilding cheap math on chip'],
      [84.96, 'is selective recomputation,'],
      [87, 'called activation checkpointing,'],
      [88.76, 'or TapeSAC.'],
      [90.04, 'With it, 32,000-token books fit comfortably'],
      [93.36, 'under 141 GB.'],
    ]),
];
const duration = 96.64;
const glossary = {
  CPU: 'Central processing unit, a small set of versatile cores.',
  GPU: 'Graphics processing unit, a large array of parallel calculators.',
  HBM: 'High-bandwidth memory, the large store beside the GPU die.',
  SRAM: 'Small, fast working memory on the chip.',
  registers: 'Slots holding numbers right at the math units.',
  bandwidth: 'The amount of data that can move per second.',
  activations: 'Intermediate results a layer produces during training.',
  token: 'A piece of text processed as one unit.',
  OOM: 'Out of memory. The next allocation would exceed available space.',
  attention: 'A calculation that matches each token with relevant context.',
  TapeSAC: 'Selective activation checkpointing that saves expensive results and recalculates cheaper ones.',
};

const pitch = Math.PI / 6;
function key(t: number, x: number, radius: number): CameraKey {
  return {
    t, position: [x, 1.45 + radius * Math.sin(pitch), radius * Math.cos(pitch)],
    lookAt: [x, 1.45, 0], fov: 25.5,
  };
}
const rail = new CameraRail([
  key(0, -1.2, 20), key(7.08, -0.9, 20), key(15.76, 0, 19.8),
  key(29.6, 0.3, 19.6), key(30.56, 16.6, 19.6), key(39.76, 16.6, 18.8),
  key(40.56, 30, 18.8), key(55.44, 30.8, 18.6),
  key(56.24, 45, 18.6), key(74.4, 45, 18.4),
  key(75.2, 60, 18.4), key(95.44, 60.4, 18.2), key(duration, 60.4, 18.2),
]);

function ease(t: number, start: number, end: number) {
  const u = clamp((t - start) / (end - start), 0, 1);
  return u * u * (3 - 2 * u);
}

const mount: CinemaTourSpec['mount'] = (scene, p) => {
  const old = scene.background;
  const day = new Color('#f5f4f0'), night = new Color('#0d1118');
  const background = scene.background = new Color('#f5f4f0');
  const stages = Array.from({ length: 5 }, () => batches());
  const notes = new Group();
  notes.scale.setScalar(0.74);
  let batch = stages[0], opacity = 1;
  const tile = new RoundedBoxGeometry(1, 1, 1, 2, 0.075);
  const disc = new CylinderGeometry(1, 1, 1, 64);
  const sleeve = new CylinderGeometry(1, 1, 1, 64, 1, true);
  const ring = new TorusGeometry(1, 0.036, 10, 80);
  const plane = new PlaneGeometry();
  const cobalt = new MeshStandardMaterial({
    color: '#2159ba', metalness: 0.48, roughness: 0.3, emissive: '#071b49',
  });
  const alarm = new PointLight('#ff391b', 0, 7);
  alarm.position.set(46.8, 1.3, 1.6);
  scene.add(...stages.map(s => s.root), notes, alarm);
  const labels = new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>();
  function label(line: string, x = 0, y = 2.65, pill = false, mono = false) {
    const key = batch.root.id + line;
    let mesh = labels.get(key);
    if (!mesh) {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      const font = mono
        ? "500 64px 'JetBrains Mono Variable', ui-monospace, monospace"
        : "600 64px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif";
      ctx.font = font;
      const width = Math.ceil(ctx.measureText(line).width) + 80;
      canvas.width = width * 2;
      canvas.height = 208;
      ctx.scale(2, 2);
      ctx.font = font;
      if (pill) {
        ctx.fillStyle = 'rgba(13,17,24,0.95)';
        ctx.beginPath();
        ctx.roundRect(0, 0, width, 104, 52);
        ctx.fill();
      }
      ctx.shadowColor = pill ? '#0d1118' : 'rgba(248, 246, 240, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = pill ? '#fffaf1' : '#141d2b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, width / 2, 54);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      map.generateMipmaps = true;
      map.minFilter = LinearMipmapLinearFilter;
      mesh = new Mesh(plane, new MeshBasicMaterial({
        map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      }));
      mesh.renderOrder = 6;
      mesh.name = line;
      const scale = Math.min((mono ? 0.31 : 0.39) / 64, (x ? 5.4 : 10.8) / width);
      mesh.scale.set(width * scale, 104 * scale, 1);
      notes.add(mesh);
      labels.set(key, mesh);
    }
    mesh.position.set(x, y, 0);
    mesh.material.opacity = opacity;
    mesh.visible = opacity > 0;
    return mesh;
  }
  function box(m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    batch.put(tile, m, x, y, z, w, h, d);
  }
  function deck(x: number, w: number, d: number) {
    box(p.steel, x, 0.2, 0, w - 0.16, 0.4, d - 0.16);
    box(p.silver, x, 0.44, 0, w, 0.1, d);
    box(p.obsidian, x, 0.55, 0, w - 0.1, 0.12, d - 0.1);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        batch.put(disc, p.brass, x + side * (w / 2 - 0.2), 0.62, end * (d / 2 - 0.2), 0.07, 0.04, 0.07);
      }
    }
  }
  function warehouse(x: number, z: number, height: number) {
    for (let i = 0; i < 8; i++) {
      box(i % 2 ? cobalt : p.steel, x, 0.61 + (i + 0.5) * height / 8, z, 0.75, height / 9, 0.86);
    }
    box(p.silver, x, 0.65 + height, z, 0.76, 0.08, 0.87);
    box(p.strip, x, 0.65 + height, z + 0.44, 0.46, 0.026, 0.02);
  }
  function silicon(t: number, detail: boolean) {
    if (!detail) {
      const cpu = -3.6;
      deck(cpu, 3, 3);
      box(p.ceramic, cpu, 0.69, 0, 2.6, 0.16, 2.35);
      const step = (t * 8 / 5.84) % 8;
      for (let i = 0; i < 8; i++) {
        const x = cpu + ((i < 4 ? i : 7 - i) - 1.5) * 0.61;
        const z = i < 4 ? -0.5 : 0.5;
        const lift = Math.floor(step) === i ? 0.16 * Math.sin(Math.PI * (step % 1)) : 0;
        box(p.brass, x, 0.94 + lift, z, 0.53, 0.35, 0.84);
        box(lift ? p.gold : p.steel, x, 1.13 + lift, z, 0.39, 0.04, 0.68);
      }
      if (t >= 5.84 && t < 16.68) {
        label('Step-by-step cores · CPU', -2.8).material.opacity = ease(t, 5.84, 7.04);
      }
      if (t >= 16.68) {
        box(p.idle, cpu, 1.53, -1.14, 2.75, 0.95, 0.12);
        for (let i = -3; i <= 3; i++) box(p.steel, cpu + i * 0.36, 1.55, -1.03, 0.28, 0.59, 0.08);
        label('Normal CPU RAM', -2.8);
      }
    }
    if (t < 7.08) return;
    const gpu = 2.2;
    deck(gpu, 5.5, 4.1);
    const flash = t >= 8.48 && Math.cos((t - 10.64) * Math.PI * 3) > 0.32;
    if (!detail) {
      for (let i = 0; i < 256; i++) {
        const x = gpu + (i % 16 - 7.5) * 0.18, z = (Math.floor(i / 16) - 7.5) * 0.2;
        box(flash ? p.emerald : cobalt, x, 0.75, z, 0.162, 0.28, 0.18);
        box(flash ? p.mint : p.steel, x, 0.9, z, 0.09, 0.02, 0.11);
      }
      if (t >= 28.48) label('141 GB warehouse · HBM', 2.55);
      else if (t >= 24.64) label('141 GB warehouse', 2.55);
      else if (t >= 22.72) label('Video memory · VRAM', 2.55);
      else if (t >= 20.56) label('Video memory', 2.55);
      else if (t >= 14.56) label('Parallel calculators · GPU', 2.55);
      if (t >= 18.8) label('NVIDIA H200 SXM', 2.55, -2.39, true, true);
    }
    if (t >= 20) {
      for (const side of [-1, 1]) {
        for (let i = -1; i <= 1; i++) warehouse(gpu + side * 2, i * 1.12, 1.52 * ease(t, 20, 21.2));
      }
    }
    if (!detail) return;
    box(p.brass, 1.5, 0.81, 0, 1.25, 0.4, 2.7);
    box(p.jadeGlass, 1.5, 1.12, 0, 1.2, 0.22, 2.6);
    for (let i = 0; i < 6; i++) {
      box(p.ceramic, 2.57, 0.73 + i * 0.24, 0, 0.68, 0.12, 1.56);
      batch.put(disc, p.brass, 3.32, 1, (i - 2.5) * 0.48, 0.22, 0.78, 0.22);
      batch.put(disc, p.gold, 3.32, 1.4, (i - 2.5) * 0.48, 0.12, 0.03, 0.12);
      const u = ease(t, 30.8 + i * 0.32, 32.16 + i * 0.32);
      const v = ease(t, 34.56 + i * 0.42, 35.28 + i * 0.42);
      box(p.mint, 0.2 + 1.3 * u + 1.07 * ease(v, 0.5, 1),
        2.3 - ease(u, 0.52, 1) + ease(v, 0, 0.5) * (i * 0.24 - 0.45),
        (i - 2.5) * 0.4 * (1 - v), 0.48, 0.08, 0.32);
    }
    if (t >= 33.76) {
      label('On-chip workbench · SRAM', -2.8);
      label('228 KB/SM', -2.8, 1.98, true, true);
    }
    if (t >= 35.36) label(t >= 38.4 ? 'In-hand slots · Registers' : 'In-hand slots', 2.8);
    if (t >= 38.4) label('255/thread', 2.8, 1.98, true, true);
  }

  function delivery(t: number) {
    deck(-3, 2.5, 3.4);
    deck(2.9, 3.35, 3.4);
    for (const x of [-3.48, -2.52]) {
      for (const z of [-0.98, 0, 0.98]) warehouse(x, z, 1.74);
    }
    box(p.aluminum, -0.26, 0.58, 0, 3.22, 0.2, 0.9);
    for (const z of [-0.44, 0.44]) box(p.brass, -0.26, 0.7, z, 3.22, 0.07, 0.05);
    // A 440 ms burst per 2.6 s delivery cycle leaves the array idle about 83% of the time.
    const cycle = (t - 46.16 + 2.6) % 2.6;
    const burst = t < 46.16 ? t - 43.92 : cycle - 2.16;
    const busy = burst >= 0 && burst < 0.44;
    if (t >= 46.16 && !busy) {
      const x = -1.82 + 3.04 * cycle / 2.16;
      box(cobalt, x, 0.79, 0, 0.55, 0.22, 0.62);
      box(p.strip, x, 0.91, 0, 0.38, 0.03, 0.1);
    }
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * 0.47;
      box(p.ceramic, 1.78, 0.71, z, 0.5, 0.2, 0.4);
      if (burst < (i + 1) * 0.44 / 6 && t >= 42.32 && (t < 44.36 || busy))
        box(p.mint, 1.78, 0.88, z, 0.42, 0.14, 0.34);
      for (let j = 0; j < 4; j++) {
        const x = 2.4 + j * 0.53;
        box(busy || t < 45.36 ? p.brass : p.idle, x, 0.93, z, 0.47, 0.64, 0.42);
        box(busy ? p.gold : p.steel, x, 1.27, z, 0.35, 0.05, 0.3);
      }
    }
    if (t >= 42.32) label(t >= 45.36 && !busy ? 'Math cores · Idle waiting' : 'Math cores', 2.8, 1.82);
    if (t >= 46.88) label(t >= 49.52 ? 'HBM delivery corridor' : 'HBM', -2.8, 1.82);
    if (t >= 47.92) {
      label('4.8 TB/s', -2.8, -2.29, true, true);
      label('989 TFLOPS', 2.8, -2.29, true, true);
      for (let i = 0; i < 18; i++) {
        box(i < 3 ? p.mint : p.idle, 1.56 + i * 0.16, 2.06, 0, 0.12, 0.23, 0.2);
      }
      label('17% active', 2.8, 1.13, true, true);
    }
    if (t >= 54.08) label('Memory bandwidth bottleneck');
  }

  function storage(t: number, rescue: boolean) {
    const breach = !rescue && t >= 68.96;
    const scan = ease(t, 79.76, 83.2);
    const fit = ease(t, 90.72, 93.28);
    const book = ease(t, 66.24, 69.44);
    const tank = 1.8;
    deck(-2.56, 3.8, 3.2);
    batch.put(disc, p.steel, tank, 0.31, 0, 1.64, 0.62, 1.64);
    batch.put(disc, p.silver, tank, 0.64, 0, 1.61, 0.06, 1.61);
    batch.put(sleeve, breach ? p.redGlass : p.glass, tank, 1.63, 0, 1.55, 1.92, 1.55);
    batch.put(ring, p.brass, tank, 2.6, 0, 1.56, 1.56, 2, Math.PI / 2);
    label('Weights', 1.8, -1.71, true);
    if (t >= 69.44) label('141 GB ceiling', 2.8, 2.04, true, true);
    const bands = rescue ? 16 : 4 * ease(t, 60.88, 65.84) + 12 * book;
    for (let i = 0; i < bands; i++) {
      const saved = rescue && i % 2 === 1 ? 1 - scan : 1;
      const height = 0.11 * saved * Math.min(1, bands - i);
      if (height <= 0) continue;
      const y = 0.68 + i * (0.136 - 0.064 * fit) + height / 2;
      batch.put(disc, breach ? p.terracotta : fit > 0.5 ? p.emerald : cobalt,
        tank, y, 0, 1.43, height, 1.43);
      if (breach || fit > 0.5)
        batch.put(ring, breach ? p.laser : p.mint, tank, y, 0, 1.43, 1.43, 0.38, Math.PI / 2);
    }
    if (breach) alarm.intensity = 24 * ease(t, 68.96, 69.44) * (1 - ease(t, 74.4, 75.2));
    for (let i = 0; i < 5; i++) {
      const y = 0.78 + i * 0.4;
      box(breach ? p.idle : rescue ? cobalt : p.aluminum, -3, y, 0, 2.1, 0.24, 2.08);
      const removed = scan * 5 > 4 - i;
      if (removed) {
        for (const side of [-1, 1]) {
          for (let j = 0; j < 6; j++) {
            box(p.silver, -3.85 + j * 0.34, y + 0.2, side, 0.2, 0.035, 0.04);
            box(p.silver, -3 + side, y + 0.2, -0.85 + j * 0.34, 0.04, 0.035, 0.2);
          }
        }
      } else box(rescue ? p.jadeGlass : breach ? p.steel : cobalt, -3, y + 0.2, 0, 2, 0.11, 2);
    }
    if (scan > 0 && scan < 1) box(p.strip, -3, 2.65 - scan * 2, 0, 2.28, 0.035, 2.28);
    if (!rescue) {
      if (t >= 58.4 && !breach) {
        const u = ((t - 58.4) / 1.24) % 1;
        box(p.ceramic, -3, 0.85, 2.26 - u * 0.98, 0.69, 0.13, 0.42);
        if (t >= 60.88) {
          const x = -1.5 + 3.3 * ease(u, 0.18, 0.86);
          const y = 1.1 + 1.95 * ease(u, 0, 0.46) - 0.18 * ease(u, 0.86, 1);
          batch.put(disc, cobalt, x, y, 0, 0.35, 0.12, 0.35);
        }
      }
      if (t >= 62.88) label(t >= 65.36 ? 'Saved activations · per token' : 'Saved activations', -2.8, 1.98, true);
      if (t >= 66.24) {
        const count = 1 + 31 * book;
        label(count < 8 ? '1K' : count < 16 ? '8K' : count < 32 ? '16K' : '32,000-token book', -2.8, -2.1, true, true);
        box(p.steel, -2.56, 0.34, 1.66, 3.68, 0.14, 0.06);
        box(breach ? p.laser : p.strip, -4.4 + 1.84 * book, 0.34, 1.72, 3.68 * book + 0.01, 0.09, 0.04);
      }
      if (t >= 71.96) label(t >= 73.12 ? 'OUT OF MEMORY (OOM) · >141 GB' : 'Out of memory', 0, 2.7, true);
      return;
    }
    const active = t >= 83.2 && t < 93.28;
    box(p.jadeGlass, -1.46, 1.42, 0, 0.76, 0.12, 2.6);
    for (let i = 0; i < 5; i++) {
      const z = (i - 2) * 0.51;
      box(p.ceramic, -1.46, 1.94, z, 0.56, 0.09, 0.38);
      box(active ? p.brass : p.idle, -1.46, 0.91, z, 0.66, 0.6, 0.45);
      box(active ? p.gold : p.steel, -1.46, 1.23, z, 0.46, 0.04, 0.3);
      if (active) {
        const u = ((t - 83.2 + i * 0.2) % 1);
        box(p.mint, -1.46, 1.54 + ease(u, 0.3, 0.7) * 0.3, z, 0.44, 0.09, 0.3);
      }
    }
    if (t >= 82.28) label('Keep costly attention', -2.8, 1.98, true);
    else if (t >= 79.76) label('Keep costly results', -2.8, 1.98, true);
    else if (t >= 77.04) label('Trade math time for storage', 0, 2.65, true);
    if (t >= 83.2) label('Drop & rebuild cheap math', -2.8, -2.1, true);
    if (t >= 92.48) label('32,000-token book fits under 141 GB');
    else if (t >= 87.2) label(t >= 88.96 ? 'Activation checkpointing · TapeSAC' : 'Activation checkpointing');
    else if (t >= 85.32) label('Selective recomputation');
  }

  return {
    draw(t) {
      background.copy(day).lerp(night, ease(t, 56.24, 62.88) - ease(t, 75.2, 79.56));
      alarm.intensity = 0;
      labels.forEach(mesh => mesh.visible = false);
      const focus = rail.lookAt(t), eye = rail.position(t);
      notes.position.copy(focus).lerp(eye, 0.26);
      notes.lookAt(eye);
      stages.forEach((stage, i) => {
        const distance = Math.abs(focus.x - 15 * i);
        stage.root.visible = distance < 13.3;
        if (!stage.root.visible) return;
        opacity = 1 - ease(distance, 1.6, 2.6);
        batch = stage;
        batch.root.position.x = 15 * i;
        batch.begin();
        if (i < 2) silicon(t, i === 1);
        else if (i === 2) delivery(t);
        else storage(t, i === 4);
        batch.end();
      });
    },
    dispose() {
      scene.background = old;
      scene.remove(notes, alarm);
      stages.forEach(stage => stage.dispose());
      labels.forEach(({ material }) => {
        material.map!.dispose();
        material.dispose();
      });
      labels.clear();
      notes.clear();
      for (const resource of [tile, disc, sleeve, ring, plane, cobalt, alarm]) resource.dispose();
    },
  };
};

export const foundation05Cinema: CinemaTourSpec = {
  id: 'foundations-f05',
  track: 15,
  title: 'Inside a GPU: HBM, SRAM & OOM',
  duration,
  audio: { voiceover: '/audio/f05-vo.mp3', music: '/audio/f05-score.mp3', musicVolume: 0.16 },
  beats, rail, mount, glossary,
};
