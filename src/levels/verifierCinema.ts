import {
  AdditiveBlending,
  InstancedMesh,
  BoxGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  ShaderMaterial,
  SpotLight,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { batches } from '../engine/batches';
import { CameraRail, type CameraKey } from '../engine/cameraRail';
import type { CinemaTourSpec } from '../engine/cinema';

// Absolute Scribe word starts. The same edit drives narration, titles and the instrument readout.
type Cue = [time: number, caption: string, title: string, detail: string];
const chapters: [number, string, string, Cue[]][] = [
  [
    0,
    'The blind spot',
    'A [kernel] can pass every sampled size and still fail on an unseen input. Even one [ULP] can change a decision.',
    [
      [
        0.106,
        'When engineers test custom chip code,',
        'Proof before silicon',
        'Testing a GPU kernel',
      ],
      [2.426, 'called a GPU kernel,', 'A GPU kernel', 'One program, many input sizes'],
      [
        4.106,
        'they check three or four input sizes,',
        'Sample input sizes',
        '1,000 × 1       2,000 × 1       4,000 × 1',
      ],
      [
        6.186,
        'called tensor dimensions, and hope the rest hold.',
        'Tensor dimensions',
        'Three sizes pass. What about the rest?',
      ],
      [
        9.386,
        'Across billions of sizes, those tests',
        'Billions of input sizes',
        'Each light covers just one sample',
      ],
      [
        11.786,
        'are tiny flashlights over a dark ocean,',
        'Unit tests are flashlights',
        'The dark cells are untested',
      ],
      [14.186, 'so rare bugs hide.', 'Hidden failures', 'Four ways a kernel can fail'],
      [
        15.946,
        'A shared memory write crosses its wall,',
        'Out-of-bounds write',
        'Shared memory   /   A write crosses the limit',
      ],
      [
        18.306,
        'parallel threads collide in a warp race,',
        'Warp race',
        'Two threads write to the same address',
      ],
      [
        20.706,
        'scratchpad slots overflow in a register spill,',
        'Register spill',
        'The scratchpad runs out of slots',
      ],
      [
        23.426,
        'or a number drifts by one rounding tick,',
        'One rounding step',
        '16-bit number scale   /   BF16',
      ],
      [25.826, 'called one ULP.', '1 ULP', 'The gap between adjacent numbers'],
    ],
  ],
  [
    27.386,
    'The cost of a crash',
    'The [H200] costs money while a job runs. Check the code on a laptop before renting a chip.',
    [
      [
        27.466,
        'Hunting those flaws on rented cloud AI chips',
        'Rented GPU time',
        'NVIDIA H200   /   High-bandwidth memory on both sides',
      ],
      [29.866, 'like an H200 wastes hours', 'NVIDIA H200', 'Cloud GPU hours consumed'],
      [
        31.946,
        'before training crashes.',
        'Training crashes',
        'Not a number (NaN)   /   Out of memory',
      ],
      [
        33.546,
        'You burn expensive silicon to catch a bug',
        'The cost of a late catch',
        'The fault travels back to its source',
      ],
      [35.626, 'that existed before launch.', 'Before launch', 'The bug was already in the code'],
      [
        37.546,
        'Instead, our laptop gate runs in seconds',
        'A gate on a laptop',
        'Two checks run on the CPU in seconds',
      ],
      [
        40.146,
        'at zero GPU cost',
        '$0 GPU cost',
        'Lean   /   Math proofs                 Z3   /   Logic checks',
      ],
      [
        41.626,
        'and proves those bugs impossible upfront.',
        'Check before launch',
        'Lean   /   Math proofs                 Z3   /   Logic checks',
      ],
    ],
  ],
  [
    44.293,
    'Proof for every input',
    '[Lean] checks a proof for all valid inputs. Its 463 declarations span 19 modules without [Mathlib].',
    [
      [
        44.346,
        'Engine one is a mathematical proof checker',
        'A mathematical proof',
        'Engine 01   /   Formal proof checker',
      ],
      [46.586, 'called Lean 4.34.', 'Lean 4.34', 'A standalone proof checker'],
      [
        48.746,
        'Rather than sampling a few sizes,',
        'From samples to a proof',
        'Three examples are not a guarantee',
      ],
      [
        50.586,
        'a formal proof checks every valid input at once.',
        'Every valid input',
        'One proof covers the full domain',
      ],
      [53.973, 'We wrote it from scratch', 'Built from scratch', 'Standalone Lean 4.34'],
      [
        55.386,
        'with zero external packages, not even',
        '0 external packages',
        'No external Lean dependencies',
      ],
      [
        57.146,
        'the community math library called Mathlib.',
        '0 Mathlib',
        'No community math library required',
      ],
      [
        59.546,
        'Across nineteen modules, it live-audits',
        '19 proof modules',
        '17 in lean_certs/     +     2 in deepep_lean/',
      ],
      [
        61.946,
        '463 mathematical declarations,',
        '463 declarations',
        'Each crystal is one live-audited declaration',
      ],
      [
        64.826,
        'locking down memory walls, data layouts,',
        'Memory bounds & layouts',
        'Bounded writes     /     One-to-one index maps',
      ],
      [
        67.146,
        'recomputation, and multi-chip handoffs',
        'Recompute & hand off',
        'Replay saved work     /     8-chip ring',
      ],
      [
        69.306,
        'with zero warnings and zero gaps.',
        '463 / 463 verified',
        '0 warnings      ·      0 errors      ·      0 gaps',
      ],
    ],
  ],
  [
    72.1,
    'Machine instructions',
    '[Z3] compares the Triton blueprint with [PTX] instructions. The admission backtest matched 21 of 21 prior decisions.',
    [
      [
        72.206,
        'Proving the math is half the job,',
        'From proof to machine code',
        'Engine 02   /   The logic solver',
      ],
      [
        74.206,
        'because we still check the chip’s low-level',
        'Check the chip code',
        'The brass prism tests instructions',
      ],
      [
        76.126,
        'machine instructions, called PTX.',
        'PTX instructions',
        'Low-level assembly enters the solver',
      ],
      [
        78.846,
        'Engine two reads that assembly',
        'Two views of one kernel',
        'PTX   /   Compiled instructions',
      ],
      [
        80.446,
        'and its high-level blueprint, called Triton,',
        'PTX and Triton',
        'Chip assembly     /     High-level blueprint',
      ],
      [
        82.846,
        'testing every bit pattern with an',
        'Every bit pattern',
        'Binary inputs   /   0 and 1',
      ],
      [
        84.446,
        'automated logic solver, an SMT solver',
        'SMT logic solver',
        'Do the instructions match the blueprint?',
      ],
      [87.006, 'called Z3.', 'Z3', 'Automated logic checks'],
      [88.446, 'In 3.88 seconds, it audits', '3.88 seconds', 'Kernel audit   /   $0 GPU cost'],
      [
        90.646,
        '24 kernels across NVIDIA Hopper',
        '24 kernels',
        'NVIDIA Hopper (SM90)   /   Blackwell (SM100, SM103)',
      ],
      [
        92.606,
        'and Blackwell chips, matching',
        'Hopper & Blackwell',
        '24 PTX kernels audited in 3.88 s',
      ],
      [
        94.126,
        '21 out of 21 pass-or-reject',
        '21/21 verdicts matched',
        'Pass to GPU     /     Reject before launch',
      ],
      [
        96.366,
        'admission backtest verdicts before launch.',
        'Admission backtest',
        '21/21 matched   ·   Faulty code blocked before silicon',
      ],
    ],
  ],
  [
    98.953,
    'Three real bugs',
    'A [ULP] flipped a router. An unguarded lane leaked a [NaN]. A signed counter overflowed in Nemotron.',
    [
      [
        99.006,
        'That gate caught three real bugs before silicon.',
        'Three bugs caught early',
        'Gemma 4           Masked softmax           Nemotron',
      ],
      [
        102.166,
        'In Gemma 4, a combined multiply-and-add',
        'Gemma 4 router',
        'Combined multiply-add   /   fma.rn.bf16',
      ],
      [
        104.566,
        'drifted by one ULP,',
        '1 ULP of drift',
        'Combined operation vs. separate multiply and add',
      ],
      [
        106.246,
        'flipping a routing switch.',
        'The route flips',
        'Fix: mul.rn + add.rn   /   0.0 ULP',
      ],
      [
        107.726,
        'In a probability layer called masked softmax,',
        'Masked softmax',
        'Probability lanes   /   masked_softmax.py:37',
      ],
      [
        110.526,
        'missing guards leaked a silent math error',
        'Missing guard',
        'P1_HIGH   /   No fallback value for masked lanes',
      ],
      [
        112.486,
        'where a number turns into Not-a-Number, or NaN.',
        'Not a number (NaN)',
        'One unguarded lane corrupts the result',
      ],
      [
        115.646,
        'And in Nemotron, an exact input',
        'Nemotron memory offset',
        '32-bit counter   /   nemotron_gated_norm.py:263',
      ],
      [
        117.526,
        'made a counter roll past its maximum limit,',
        'Signed counter limit',
        'rows=2147483648   row=1305762399   stride=1073741825',
      ],
      [
        119.886,
        'called an int32 overflow.',
        'int32 overflow',
        'A positive offset wraps into negative territory',
      ],
    ],
  ],
  [
    121.993,
    'Inspect the proofs',
    '[NativeTrust] rejects shortcuts and empty proofs. A [SHA-256] receipt makes changes to the seven tracks detectable.',
    [
      [
        122.046,
        'Because proofs can be faked,',
        'Can we trust the proof?',
        'Unfinished proofs     /     Unproven assumptions',
      ],
      [
        123.686,
        'our proof inspector, called NativeTrust,',
        'NativeTrust',
        'Seven gates inspect the proof lattice',
      ],
      [
        126.126,
        'passes seven out of seven gates, guaranteeing',
        '7/7 gates passed',
        '0 solver bypasses   /   native_decide and bv_decide',
      ],
      [
        128.606,
        'zero unfinished sorry placeholders,',
        '0 unfinished proofs',
        'No sorry placeholders',
      ],
      [130.526, 'zero unproven custom axioms,', '0 custom axioms', 'No unproven shortcuts'],
      [
        132.526,
        'and live checks that no proof is empty.',
        '7/7 NativeTrust PASS',
        'Isolated rules   ·   Live checks   ·   Non-empty proofs',
      ],
      [
        135.006,
        'Then it seals every track with a',
        'Seven track receipts',
        'One seal for each optimization track',
      ],
      [
        136.846,
        'tamper-proof digital fingerprint',
        'Digital fingerprint',
        'Tamper-evident receipt   /   halo-receipt-v1',
      ],
      [138.366, 'called a SHA-256 receipt.', 'SHA-256', 'Seven track seals   /   halo-receipt-v1'],
    ],
  ],
  [
    140.966,
    'Open source',
    'The standalone verifier ships under Apache-2.0 with 289 passing [pytest] checks. Explore lean_certs/ for math proofs, deepep_lean/ for multi-chip proofs, src/halo_verifier/ for Z3 and native_trust_audit.py for the inspector.',
    [
      [
        141.006,
        'Backed by 289 passing standalone',
        '289 standalone tests',
        'Lean   463 declarations       Z3   21/21 verdicts       NativeTrust   7/7',
      ],
      [
        143.726,
        'pytest software checks, it ships',
        '289 / 289 pytest PASS',
        'Lean   463 declarations       Z3   21/21 verdicts       NativeTrust   7/7',
      ],
      [145.766, 'open-source under Apache-2.0', 'Apache-2.0', 'Standalone   ·   Open source'],
      [
        147.886,
        'at parcadei slash halo PTX verifier.',
        'github.com/parcadei/halo-ptx-verifier',
        'Proof before silicon     /     Apache-2.0',
      ],
    ],
  ],
];
const cues = chapters.flatMap((c) => c[3]);
const rail = new CameraRail(
  [0, 9.386, 27.466, 44.346, 59.546, 72.206, 88.446, 99.006, 122.046, 135.006, 147.886, 151].map(
    (t): CameraKey => {
      const u = Math.min(t / 147.886, 1);
      return {
        t,
        position: [0, 10.85 - u, 18 - 2 * u - 30 * u],
        lookAt: [0, 1.85, -30 * u],
        fov: 32,
      };
    },
  ),
);
export const verifierCinema: CinemaTourSpec = {
  id: 'halo-ptx-verifier',
  track: 8,
  title: 'Proof Before Silicon: Inside halo-ptx-verifier',
  duration: 151.0,
  audio: {
    voiceover: '/audio/halo-ptx-verifier-vo.mp3',
    music: '/audio/verifier-score.mp3',
    musicVolume: 0.16,
  },
  beats: chapters.map(([start, title, paragraph, lines]) => ({
    start,
    title,
    paragraph,
    dark: true,
    captions: lines.map(([time, line]) => [time - start, line]),
  })),
  glossary: {
    kernel: 'A program run in parallel on a GPU.',
    ULP: 'Unit in the last place, a single rounding step.',
    H200: 'An NVIDIA data-center GPU.',
    Lean: 'A language and checker for mathematical proofs.',
    Mathlib: 'A community mathematics library for Lean.',
    Z3: 'A solver for logical constraints.',
    PTX: 'Low-level instructions for NVIDIA GPUs.',
    NaN: 'Not a Number, an invalid numeric result.',
    NativeTrust: 'An inspector for proof shortcuts and empty claims.',
    'SHA-256': 'A 256-bit fingerprint for detecting changes.',
    pytest: 'A Python testing framework.',
  },
  rail,
  mount,
};
function mount(...[scene, p]: Parameters<CinemaTourSpec['mount']>) {
  const background = scene.background;
  scene.background = new Color('#090c12');
  const stage = batches();
  let scale = 1;
  const put: typeof stage.put = (g, m, x, y, z, w = 1, h = 1, d = 1, ...angles) =>
    stage.put(g, m, x * scale, y * scale, z * scale, w * scale, h * scale, d * scale, ...angles);
  stage.root.scale.setScalar(0.91);
  scene.add(stage.root);
  const box = new BoxGeometry(),
    slab = new RoundedBoxGeometry(1, 1, 1, 2, 0.075),
    disk = new CylinderGeometry(1, 1, 1, 64),
    gem = new OctahedronGeometry(),
    orb = new IcosahedronGeometry(1, 2),
    ring = new TorusGeometry(1, 0.012, 8, 96),
    prism = new CylinderGeometry(1, 1, 1, 3),
    plane = new PlaneGeometry(),
    cone = new ConeGeometry(1, 1, 48, 1, true);
  const emission = (color: string, power: number) => {
    const m = new MeshStandardMaterial({
      color: '#121820',
      emissive: color,
      emissiveIntensity: power,
      roughness: 0.28,
    });
    // StageHost uses zero HDR alpha as the bloom mask.
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a = 0.0;',
      );
    };
    return m;
  };
  const green = emission('#10b981', 4),
    red = emission('#e5484d', 4),
    gold = emission('#ffc568', 2.6),
    white = emission('#dcefff', 2);
  const glass = new MeshPhysicalMaterial({
    color: '#27efaf',
    transmission: 0.78,
    ior: 1.52,
    thickness: 1.4,
    roughness: 0.09,
    metalness: 0.08,
    clearcoat: 1,
  });
  const brass = p.brass.clone();
  brass.color.set('#d4a359');
  brass.roughness = 0.29;
  const half = Math.PI / 2,
    tau = Math.PI * 2,
    { sin, cos } = Math;
  const spots = Array.from({ length: 4 }, () => {
    const s = new SpotLight(0xe1f1ff, 0, 12, 0.155, 0.84);
    stage.root.add(s, s.target);
    return s;
  });
  const mist = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { gain: { value: 0 } },
    vertexShader: `varying vec2 v;
 void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v; uniform float gain;
 void main(){float x=sin(6.283185*v.x);
 gl_FragColor=vec4(.58,.78,1.,gain*exp(-4.*x*x)*smoothstep(0.,.22,v.y)*(1.-smoothstep(.42,1.,v.y)));}`,
  });
  // Four nested decades of input space. Rebase each decade to keep the grid subpixel-stable.
  const zoom = { value: 1 },
    wave = { value: 0 },
    dimmer = { value: 1 },
    darken = { value: 1 };
  const floor = new MeshStandardMaterial({ color: '#0b0d10', roughness: 0.78 });
  // Keep the animated measurement grid over the shared reflective stone.
  floor.transparent = true;
  floor.depthWrite = false;
  floor.blending = AdditiveBlending;
  floor.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { zoom, wave, dimmer, darken });
    s.vertexShader =
      'varying vec2 coord;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ncoord=position.xy*180.;',
      );
    s.fragmentShader =
      `varying vec2 coord; uniform float zoom,wave,dimmer,darken;
 float grid(vec2 q){
 vec2 d=abs(fract(q+.5)-.5)/max(fwidth(q),vec2(.00001));
 return exp(-2.*min(d.x*d.x,d.y*d.y));}
 ` +
      s.fragmentShader
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
 vec2 q=coord/zoom;
 float fade=exp(-.007*dot(coord,coord))*smoothstep(-5.,-1.5,coord.y);
 float a=log(zoom)/log(10.);
 float line=mix(grid(q),grid(q*10.),a)+.18*mix(grid(q*.1),grid(q),a);
 float lit=1.-smoothstep(wave-.8,wave,length(coord));
 totalEmissiveRadiance+=fade*dimmer*(vec3(.026,.052,.09)*line+vec3(.005,.44,.23)*lit*(line+.065));`,
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight = mix(vec3(.003,.004,.007), outgoingLight*.13 + totalEmissiveRadiance*.87, darken);\n#include <opaque_fragment>',
        );
  };
  const ocean = new Mesh(plane, floor);
  ocean.rotation.x = -half;
  ocean.scale.setScalar(180);
  ocean.receiveShadow = true;
  stage.root.add(ocean);
  const labels: Mesh<typeof plane, MeshBasicMaterial>[] = [];
  function type(name: string, w: number, h: number) {
    const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
    if (canvas) {
      canvas.width = w * 2;
      canvas.height = h * 2;
    }
    const ctx = canvas?.getContext('2d');
    const map = canvas ? new CanvasTexture(canvas) : null;
    if (map) {
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      map.generateMipmaps = true;
      map.minFilter = LinearMipmapLinearFilter;
    }
    ctx?.scale?.(2, 2);
    const m = new MeshBasicMaterial({
      map,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new Mesh(plane, m);
    mesh.name = name;
    mesh.renderOrder = 20;
    labels.push(mesh);
    scene.add(mesh);
    let prev = '';
    return (
      value: string,
      x: number,
      y: number,
      width: number,
      opacity: number,
      color: string,
      mono = false,
    ) => {
      mesh.visible = opacity > 0;
      if (!mesh.visible) return;
      const key = value + color;
      if (ctx && key !== prev) {
        ctx.clearRect(0, 0, w, h);
        ctx.font = mono
          ? `500 ${h * 0.61}px 'JetBrains Mono Variable', ui-monospace, monospace`
          : `600 ${h * 0.68}px 'Space Grotesk Variable', 'DM Sans Variable', sans-serif`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0.025em';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const backed = name !== 'Title' && name !== 'Chapter';
        const limit = w - (backed ? h * 0.5 : w * 0.03);
        const measured = ctx.measureText(value).width;
        if (measured > limit) {
          const size = (h * (mono ? 0.61 : 0.68) * limit) / measured;
          ctx.font = ctx.font.replace(/[0-9.]+px/, size + 'px');
        }
        if (backed && ctx.roundRect) {
          const pill = Math.min(w, ctx.measureText(value).width + h * 0.5);
          ctx.shadowColor = 'transparent';
          ctx.fillStyle = 'rgba(10, 12, 18, 0.68)';
          ctx.beginPath();
          ctx.roundRect((w - pill) / 2, h * 0.05, pill, h * 0.9, h * 0.45);
          ctx.fill();
        }
        ctx.shadowColor = 'rgba(8, 10, 16, 0.78)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 3;
        ctx.fillStyle = color;
        ctx.fillText(value, w / 2, h * 0.52, limit);
        if (map) map.needsUpdate = true;
        prev = key;
      }
      m.opacity = opacity;
      mesh.scale.set(width, (width * h) / w, 1);
      mesh.position.set(x, y, 0);
    };
  }
  const title = type('Title', 3072, 288),
    detail = type('Readout', 3072, 160),
    kicker = type('Chapter', 1536, 96),
    counter = type('Counter', 2048, 256);
  const cards = ['Mistral', 'Inkling', 'Nemotron', 'Meta', 'HF', 'GPT-OSS', 'Gemma'].map(
    (name) => ({ name, print: type(name, 320, 88) }),
  );
  const shade = new Mesh(
    plane,
    new MeshBasicMaterial({ color: 0, transparent: true, depthTest: false, depthWrite: false }),
  );
  shade.renderOrder = 22;
  scene.add(shade);
  const jade = '#66efc3',
    amber = '#ffcf86',
    ink = '#f4f3ee',
    coral = '#ff7975';
  const up = new Vector3(0, 2, -1).normalize();
  const bar = (
    m: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0,
  ) => put(box, m, x, y, z, w, h, d, 0, ry, rz);
  const plate = (
    m: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
  ) => put(slab, m, x, y, z, w, h, d, 0, ry);
  const hoop = (m: Material, x: number, y: number, z: number, r: number) =>
    put(ring, m, x, y, z, r, r, r, half);
  function base(x: number, r: number, m: Material) {
    put(disk, p.steel, x, 0.18, 0, r, 0.34, r);
    put(disk, m, x, 0.36, 0, r * 0.985, 0.05, r * 0.985);
    put(disk, p.obsidian, x, 0.44, 0, r, 0.12, r);
    hoop(p.silver, x, 0.505, 0, r * 0.94);
  }
  function crystal(x: number, y: number, r: number, a: number) {
    put(gem, glass, x, y, 0, r, r * 1.26, r, 0.08, a);
    put(gem, green, x, y, 0, r * 0.51, r * 0.75, r * 0.51, 0, a);
    for (let i = 0; i < 4; i++) {
      const angle = a + i * half;
      put(
        gem,
        p.emerald,
        x + r * 0.68 * sin(angle),
        y,
        r * 0.68 * cos(angle),
        r * 0.32,
        r * 0.53,
        r * 0.32,
        0,
        angle,
      );
    }
  }
  function solver(x: number, y: number, r: number, a: number) {
    for (let i = -3; i <= 3; i++) {
      const size = r * (1 - 0.035 * Math.abs(i));
      put(prism, brass, x, y + i * 0.224 * r, 0, size, r * 0.194, size, 0, a + i * 0.028);
      if (i < 3)
        put(
          prism,
          gold,
          x,
          y + (i + 0.5) * 0.224 * r,
          0,
          size * 0.94,
          r * 0.032,
          size * 0.94,
          0,
          a + i * 0.028,
        );
    }
  }
  function ruler(t: number, drift: number, flip: number) {
    plate(p.steel, 0, 1.25, 0, 11, 0.55, 2.5);
    plate(brass, 0, 1.52, 0, 10.5, 0.06, 2.15);
    plate(p.obsidian, 0, 1.57, 0, 10.36, 0.06, 2.04);
    for (let j = -16; j <= 16; j++)
      bar(j === 0 ? green : p.pearl, j * 0.3, 1.61, 0.4, 0.035, 0.035, j % 4 ? 0.48 : 1);
    bar(red, 0.3 * drift, 1.67, 0, 0.088, 0.09, 1.92);
    for (const side of [-1, 1]) {
      const live = side > 0 ? flip : 1 - flip;
      bar(p.silver, side * 1.3, 1.68, -2.22, 0.1, 0.08, 2.9, -side * 0.97);
      put(
        orb,
        side < 0 ? green : red,
        side * 2.5,
        1.7,
        -3,
        0.14 + live * 0.16,
        0.14 + live * 0.16,
        0.14 + live * 0.16,
      );
    }
    const a = 0.97 * (2 * flip - 1);
    bar(brass, sin(a), 1.84, -1.45 - cos(a), 0.25, 0.22, 2.3, -a);
    put(disk, p.silver, 0, 1.89, -1.45, 0.35, 0.26, 0.35, 0, t);
  }
  function lattice(t: number, growth: number, crown: number, scan = false) {
    const a = t * 0.28;
    let id = 0;
    for (let j = 0; j < 19; j++) {
      const count = j < 17 ? (j < 13 ? 24 : 23) : j === 17 ? 30 : 29;
      const angle = a + (tau * j) / 19;
      const x = 3.24 * sin(angle),
        z = 1.57 * cos(angle);
      const rise = MathUtils.smoothstep(growth * 1.28 - j * 0.015, 0, 1);
      bar(p.emerald, x, 0.56 + rise * 1.67, z, 0.044, 0.02 + rise * 3.34, 0.044);
      const dx = 3.24 * sin(angle + tau / 19) - x,
        dz = 1.57 * cos(angle + tau / 19) - z;
      const span = Math.hypot(dx, dz);
      for (let k = 0; k < 5; k++) {
        const dy = 0.655 * rise;
        bar(
          p.emerald,
          x + dx / 2,
          0.58 + (k + 0.5) * dy,
          z + dz / 2,
          Math.hypot(span, dy),
          0.024,
          0.024,
          -Math.atan2(dz, dx),
          Math.atan2(k % 2 ? dy : -dy, span),
        );
      }
      for (let k = 0; k < count; k++) {
        const f = MathUtils.smoothstep(growth * 1.22 - id++ / 463, 0, 0.22);
        if (f === 0) continue;
        const y = 0.58 + (3.28 * k) / (count - 1);
        const r = (scan ? 0.043 : 0.058 + 0.022 * (1 + sin(k * 0.35 + angle - t * 2))) * f;
        put(gem, j < 17 ? green : white, x, y, z, r, r, r, 0, angle);
      }
    }
    for (let i = 0; i < 6; i++)
      put(ring, p.emerald, 0, 0.58 + i * 0.655 * growth, 0, 3.24, 1.57, 2, half);
    if (crown > 0) {
      const y = 3.84 + 0.12 * crown;
      hoop(p.silver, 0, y, 0, 1.6 * crown);
      for (let i = 0; i < 8; i++) {
        const b = a + (i * tau) / 8;
        plate(green, 1.6 * sin(b) * crown, y, 1.6 * cos(b) * crown, 0.4, 0.15, 0.38, b);
      }
    }
  }

  return {
    draw(t: number) {
      const e = (at: number, length = 0.6) => MathUtils.smoothstep(t, at, at + length);
      const eye = rail.position(t),
        target = rail.lookAt(t);
      stage.root.position.z = target.z - 1.25;
      darken.value = 1 - e(145.766, 2.12);
      stage.root.rotation.y =
        0.21 * sin(t * 0.29) * (1 - e(14.306)) +
        0.24 * sin((t - 27.466) * 0.34) * (e(27.466) - e(37.546)) +
        0.2 * sin(t * 0.38) * (e(44.346) - e(72.206)) +
        0.16 * sin(t * 0.46) * (e(72.206) - e(99.006)) +
        0.14 * sin(t * 0.33) * (e(107.726) - e(115.646) + e(122.046) - e(135.006));
      const progress = e(0.106, 147.886 - 0.106);
      zoom.value = 10 ** ((4 * progress) % 1);
      wave.value = 22 * (e(51.586, 1.56) - e(53.973, 1.4));
      dimmer.value = 1 - 0.68 * e(15.946) + 0.68 * e(48.746) - 0.68 * e(53.973) - 0.32 * e(145.766);
      const index = Math.max(0, cues.filter((c) => t >= c[0]).length - 1);
      const [start, , headline, readout] = cues[index];
      const chapter = Math.max(0, chapters.filter((c) => t >= c[3][0][0]).length - 1);
      const accent =
        chapter === 3 ? amber : chapter === 4 || (t >= 14.186 && t < 37.546) ? coral : jade;
      const end = t >= 147.886;
      const opacity = e(start, 0.28) * (1 - e((cues[index + 1]?.[0] ?? 152) - 0.18, 0.18));
      const alpha = end ? e(147.886, 0.35) : opacity;
      title(headline, 0, (end ? 0.036 : 0.294) - 0.01 * (1 - alpha), 1.36, alpha, ink);
      detail(readout, 0, end ? -0.078 : -0.278, 1.36, alpha, end ? jade : '#dce6f2', true);
      kicker(
        [
          '01   /   THE BLIND SPOT',
          '02   /   GPU TIME',
          '03   /   LEAN 4.34',
          '04   /   Z3 SMT',
          '05   /   PRE-SILICON BUGS',
          '06   /   PROOF INTEGRITY',
          '07   /   OPEN SOURCE',
        ][chapter],
        0,
        0.37,
        0.68,
        1 - e(147.406, 0.48),
        accent,
        true,
      );
      const wrap = t >= 119.126;
      if (t >= 115.646 && t < 122.046)
        counter(
          wrap
            ? '−2,147,483,648'
            : (2147483640 + Math.floor(7 * e(116.686, 1.52))).toLocaleString('en-US'),
          0,
          -0.041,
          1.07,
          e(116.566, 0.25) * (1 - e(121.993, 0.053)),
          wrap ? coral : ink,
          true,
        );
      else if (t >= 88.446 && t < 93.726) {
        const seconds = Math.min(t - 88.446, 3.88);
        counter(
          (seconds === 3.88 ? '3.88' : (Math.floor(seconds * 10) / 10).toFixed(1)) + ' s',
          0,
          -0.228,
          0.49,
          e(88.446) * (1 - e(93.206, 0.24)),
          amber,
          true,
        );
      } else counter('', 0, 0, 0, 0, ink);
      const cardAlpha = e(135.526, 0.32) * (1 - e(140.046, 0.6));
      cards.forEach(({ print, name }, i) => {
        const u = i - 3;
        print(name, u * 0.126, -0.156 - u * u * 0.003, 0.124, cardAlpha, ink);
      });
      const height = 2 * 4 * Math.tan((rail.fov(t) * Math.PI) / 360);
      shade.visible = t >= 150.686;
      shade.material.opacity = e(150.686, 0.314);
      shade.scale.setScalar(height * 5);
      shade.position.set(0, 0, 0);
      for (const mesh of [...labels, shade]) {
        if (!mesh.visible) continue;
        mesh.scale.multiplyScalar(height);
        const { x, y } = mesh.position;
        mesh.position
          .copy(eye)
          .lerp(target, 4 / eye.distanceTo(target))
          .addScaledVector(up, y * height);
        mesh.position.x = x * height;
        mesh.lookAt(
          eye
            .clone()
            .addScaledVector(up, y * height)
            .setX(x * height),
        );
      }
      stage.begin();
      scale = 1;
      const beams = (1 - e(14.586, 1.36)) * (0.42 + 0.58 * e(11.786)) + e(48.746) * (1 - e(51.586));
      mist.uniforms.gain.value = beams * 0.42;
      spots.forEach((s, i) => {
        const x = (i === 3 ? 5.5 : (i - 1) * 3.8) + 0.54 * sin(0.77 * t + i),
          z = i === 3 ? -1.8 : 1.02 * cos(t * 0.51 + i);
        const f = beams * (i === 3 ? e(11.786) * (1 - e(14.586)) : 1);
        s.intensity = 75 * f;
        s.position.set(x, 5, z);
        s.target.position.set(x, 0, z);
        if (f > 0) put(cone, mist, x, 2.5, z, (0.82 * f) / beams, 5, (0.82 * f) / beams);
      });

      if (show(0, 15.946)) {
        for (let i = 0; i < 3; i++) {
          const x = (i - 1) * 3.8 + 0.54 * sin(0.77 * t + i),
            z = 1.02 * cos(t * 0.51 + i);
          const sample = [4.266, 4.626, 5.026][i];
          const r = (0.9 - 0.55 * e(7.826, 2.36)) * (0.45 + 0.55 * e(sample));
          put(disk, p.steel, x, 0.09, z, r, 0.17, r);
          hoop(white, x, 0.18, z, r);
          if (t >= sample) {
            bar(green, x - 0.22 * r, 0.2, z + 0.1 * r, 0.46 * r, 0.05, 0.13 * r, -0.78);
            bar(green, x + 0.15 * r, 0.2, z - 0.03 * r, 0.87 * r, 0.05, 0.13 * r, 0.85);
          }
        }
      }
      if (show(14.306, 23.426)) {
        const focus = [e(15.946) - e(18.306), e(18.306) - e(20.706), e(20.706), 0];
        for (let i = 0; i < 4; i++) {
          const x = (i - 1.5) * 3.25;
          const r = 0.22 + 0.1 * sin(t * 5 + i);
          const fade = 1 - e(15.946);
          if (fade) {
            put(orb, red, x, 0.35, 0, r * fade, r * fade, r * fade);
            hoop(red, x, 0.04, 0, 0.6 * fade);
          }
          if (focus[i]) hoop(red, 0, 0.05, 0, 3 * focus[i]);
        }
      }
      if (show(15.946, 18.306)) {
        const x = -3 + 5 * e(16.826, 0.88);
        for (let i = -5; i <= 5; i++) plate(p.steel, i * 0.88, 0.5, 0, 0.8, 0.92, 2);
        plate(p.glass, 0.42, 1.95, 0, 0.18, 3.8, 3);
        for (const z of [-1.5, 1.5]) bar(p.silver, 0.42, 1.95, z, 0.09, 3.8, 0.09);
        bar(red, x * 0.5 - 2, 1.6, 0, 4 + x, 0.32, 0.32);
        put(orb, red, x, 1.6, 0, 0.34, 0.34, 0.34);
      }
      if (show(18.306, 20.706)) {
        for (const side of [-1, 1]) {
          const f = e(18.586, 0.62);
          for (let j = 0; j < 40; j++) {
            const v = j / 39;
            const r = 0.035 + 0.085 * Number(v < f);
            put(
              orb,
              side < 0 ? red : gold,
              side * (1 - v) * 5,
              1.2 + sin(v * Math.PI) * 1.6,
              side * sin(v * 3.14),
              r,
              r,
              r,
            );
          }
        }
        const r = 0.25 + 0.45 * e(19.026);
        put(orb, red, 0, 1.2, 0, r, r, r);
      }
      if (show(20.706, 23.426)) {
        base(0, 2.38, brass);
        for (let i = 0; i < 255; i++) {
          const a = t * 0.24 + (tau * (i % 17)) / 17,
            y = 0.66 + Math.floor(i / 17) * 0.17;
          plate(i >= 238 ? red : p.silver, 1.73 * sin(a), y, 1.73 * cos(a), 0.56, 0.134, 0.25, a);
        }
        for (let i = 0; i < 32; i++) {
          const v = (Math.max(0, t - 21.546) * 0.83 + i / 32) % 1;
          const r = 0.12 * e(21.546) * sin(Math.PI * v);
          if (r)
            put(
              orb,
              red,
              (1.8 + 2 * v) * sin(i * 7),
              3.12 + 3 * v - 6 * v * v,
              (1.8 + 2 * v) * cos(i * 7),
              r,
              r,
              r,
            );
        }
      }
      if (show(23.426, 27.466)) ruler(t, e(24.026, 1.28), e(25.306));
      if (show(27.466, 37.546)) {
        const crash = e(32.266, 0.4),
          back = e(33.706, 2.68);
        const heat = crash > 0.5 ? red : white;
        plate(p.steel, 0, 0.57, 0, 8.2, 0.64, 4.84);
        plate(p.silver, 0, 0.9, 0, 7.84, 0.1, 4.52);
        plate(p.obsidian, 0, 1, 0, 7.42, 0.16, 4.26);
        plate(brass, 0, 1.15, 0, 3.38, 0.17, 3.38);
        plate(p.steel, 0, 1.31, 0, 3.15, 0.18, 3.15);
        for (let i = -5; i <= 5; i++)
          for (let j = -5; j <= 5; j++)
            bar(crash > 0.5 ? red : p.aluminum, i * 0.27, 1.42, j * 0.27, 0.228, 0.04, 0.23);
        for (const side of [-1, 1]) {
          for (let i = -1; i <= 1; i++) {
            plate(p.aluminum, side * 2.56, 1.22, i * 1.31, 1.34, 0.38, 1.16);
            plate(p.steel, side * 2.56, 1.43, i * 1.31, 1.21, 0.06, 1);
            for (let j = -3; j <= 3; j++)
              bar(heat, side * 2.56 + j * 0.14, 1.48, i * 1.31, 0.034, 0.05, 0.84 - 0.76 * crash);
          }
          for (const z of [-2, 2]) put(disk, brass, side * 3.64, 0.99, z, 0.15, 0.12, 0.15);
        }
        for (let i = 0; i < 60; i++) {
          const a = (tau * i) / 60;
          bar(
            i % 5 ? p.silver : heat,
            4.74 * sin(a),
            0.12,
            3.18 * cos(a),
            0.062,
            0.1,
            i % 5 ? 0.2 : 0.44,
            a,
          );
        }
        const a = 15 * e(30.986, 1.68);
        bar(heat, 4.74 * sin(a), 0.19, 3.18 * cos(a), 0.15, 0.1, 0.64, a);
        if (back > 0) {
          bar(p.silver, -3, 1.61, 0, 6, 0.14, 0.32);
          put(orb, red, -5.76 * back, 1.92, 0, 0.37, 0.37, 0.37);
        }
      }
      if (show(37.546, 44.346)) {
        plate(p.silver, 0, 0.4, 0, 9.5, 0.34, 4);
        plate(p.steel, 0, 0.6, 0, 9.1, 0.12, 3.64);
        for (const side of [-1, 1]) {
          const x = side * 2.24,
            m = side < 0 ? green : gold;
          for (const dx of [-1.97, 1.97]) plate(p.aluminum, x + dx, 2.17, -0.9, 0.23, 3.14, 0.56);
          plate(p.silver, x, 3.79, -0.9, 4.14, 0.24, 0.58);
          bar(m, x, 3.63, -0.9, 3.86, 0.085, 0.22);
          const r = 0.01 + e(side < 0 ? 38.466 : 39.146);
          if (side < 0) crystal(x, 2.08, r, t);
          else solver(x, 2.08, r, t * 0.7);
        }
      }
      if (show(44.346, 72.206)) {
        base(0, 3.54, green);
        const r = 1.53 - 1.53 * e(59.546, 1.52);
        if (r > 0) crystal(0, 2.38, r, t * 0.54);
        const ext = e(53.973) - e(55.386, 1.36);
        if (ext > 0)
          for (let i = 0; i < 3; i++) hoop(p.silver, 0, 1.54 + i * 0.65, 0, (4 - i * 0.2) * ext);
        if (t > 59.946) lattice(t, e(59.946, 4), e(68.306));
        for (let i = 0; i < 3; i++) {
          const v = e([65.386, 66.346, 67.146][i], 0.4) * (1 - e(68.306));
          if (!v) continue;
          const x = (i - 1) * 3.2;
          plate(p.steel, x, 1.95, 2, 2.84 * v, 1.92 * v, 0.15);
          for (let j = -1; j <= 1; j++) {
            if (i === 0) {
              bar(green, x, 1.95 + j * 0.32, 2.1, 1.7 * v, 0.06, 0.06);
              if (j) bar(white, x + j * v, 1.95, 2.1, 0.05, 1.22 * v, 0.05);
            }
            if (i === 1) bar(green, x, 1.95, 2.1, 1.8 * v, 0.06, 0.06, 0, j * 0.53);
            if (i === 2 && j === 0) put(ring, green, x, 1.95, 2.1, 0.62 * v, 0.62 * v, 2);
          }
        }
      }
      if (show(72.206, 99.006)) {
        const audit = e(88.446) - e(93.206, 0.52);
        const gate = e(93.726, 0.4);
        base(0, 2.56 - audit * 0.96, gold);
        solver(0, 2.14, 1.94 - 0.98 * audit - 0.5 * gate, t * 0.46);
        const flow = e(74.206) * (1 - e(88.446));
        if (flow > 0) {
          for (const side of [-1, 1]) {
            const f = flow * (side === 1 ? e(80.446) : 1);
            if (!f) continue;
            for (let i = 0; i < 16; i++) {
              const x = side * (1.26 + ((i + 16 - ((t * 3) % 16)) % 16) * 0.33);
              bar(brass, x, 1.46, 0, 0.29, 0.16, 1.56 * f);
              for (let j = 0; j < 4; j++)
                bar(
                  (i + j) % 3 ? p.steel : white,
                  x,
                  1.55,
                  (j - 1.5) * 0.32 * f,
                  0.2,
                  0.035,
                  0.17 * f,
                );
            }
          }
          for (let i = -4; i <= 4; i++) {
            const v = e(82.846, 1.6);
            if (!v) continue;
            for (let j = 0; j < 9; j++) {
              const s = (((j + t * 2) % 9) / 9) * v * flow;
              const x = i * 1.42 * s,
                y = 2.25 + 0.94 * s,
                z = -1.65 * s;
              if ((i * j + 2) % 3) put(ring, gold, x, y, z, 0.09, 0.14, 1.44);
              else bar(gold, x, y, z, 0.04, 0.28, 0.04);
            }
          }
        }
        if (audit > 0) {
          const f = MathUtils.clamp((t - 88.446) / 3.88, 0, 1);
          for (let i = 0; i < 24; i++) {
            const x = (i < 12 ? -1 : 1) * (2.2 + (i % 4) * 1.12);
            const z = (Math.floor((i % 12) / 4) - 1) * 1.5;
            plate(p.steel, x, 0.46, z, 1.04 * audit, 0.84 * audit, 1.37 * audit);
            const passed = x < -6 + 12 * f;
            plate(
              passed ? brass : p.aluminum,
              x,
              0.46 + 0.45 * audit,
              z,
              0.85 * audit,
              0.06 * audit,
              1.1 * audit,
            );
            if (passed)
              bar(gold, x, 0.46 + 0.49 * audit, z, 0.53 * audit, 0.03 * audit, 0.08 * audit);
          }
          bar(gold, -6 + 12 * f, 1.16, 0, 0.08, 0.08, 5.1 * audit);
        }
        if (gate > 0) {
          for (const side of [-1, 1]) bar(p.silver, 0, 0.8, side * 0.62, 11.8 * gate, 0.14, 0.16);
          for (let i = 0; i < 9; i++) {
            const x = -5.1 + (((t - 93.726) * 2.2 + i * 1.24) % 10.8);
            plate(x < 0 ? p.aluminum : green, x, 1, 0, gate, 0.3 * gate, 0.98 * gate);
          }
          const reject = e(95.646, 1.2);
          plate(
            red,
            -5.27 + 4.1 * e(94.126, 1.52) + reject * 4.68,
            1.34 + reject * 2 + 0.72 * sin(Math.PI * reject),
            1.86 * sin(Math.PI * reject),
            gate,
            0.38 * gate,
            gate,
          );
          plate(brass, 3.5, 2.94, 0, 1.62 * gate, 0.22 * gate, 1.62 * gate);
        }
      }
      if (show(99.006, 102.166)) {
        for (let i = -1; i <= 1; i++) {
          base(i * 4, 1.74, red);
          plate(p.glass, i * 4, 1.77, 0, 2.38, 2.54, 2.38, t * 0.14);
          put(i < 0 ? gem : i ? prism : orb, red, i * 4, 1.8, 0, 0.65, 1, 0.65, 0, t * 0.62);
        }
      }
      if (show(102.166, 107.726))
        ruler(t, e(104.566, 0.68) - e(107.086, 0.48), e(106.246, 0.32) - e(107.086, 0.48));
      if (show(107.726, 115.646)) {
        const leak = e(111.126, 2.6),
          seal = e(114.526);
        for (let i = -9; i <= 9; i++) {
          const h = 0.32 + 2.82 * Math.exp(-0.074 * i * i);
          const bad = i >= 3 && i <= 5;
          const v = bad ? 1 - e(110.526) + seal : 1;
          plate(p.steel, i * 0.56, h / 2 + 0.4, 0, 0.48, h, 1.42);
          if (v) plate(green, i * 0.56, h + 0.5, 0, 0.48, 0.16 * v, 1.42);
          if (bad && leak)
            for (let j = 0; j < 12; j++) {
              const u = (t + j / 12) % 1;
              put(
                orb,
                red,
                i * 0.56 + 0.2 * sin(j),
                h + 0.5 + u * leak * (1 - seal) * 2.16,
                0,
                0.09,
                0.09,
                0.09,
              );
            }
        }
      }
      if (show(115.646, 122.046)) {
        plate(p.aluminum, 0, 1.86, 0, 11.22, 2.68, 1.62);
        for (let i = -5; i <= 5; i++) {
          const a = tau * e(118.206 + Math.abs(i - 5) * 0.038, 0.92);
          put(disk, p.obsidian, i * 0.97, 1.86, 0, 1.18, 0.94, 1.18, a, 0, half);
          bar(
            t < 119.126 ? white : red,
            i * 0.97,
            2.61 + 0.19 * sin(a),
            1.02 + 0.05 * cos(a),
            0.66,
            0.06,
            0.05,
          );
        }
      }
      if (show(122.046, 135.006)) {
        lattice(t, 1, 0, true);
        for (let i = -3; i <= 3; i++) {
          const f = e([126.126, 126.486, 126.686, 126.846, 127.046, 127.246, 127.846][i + 3], 0.76);
          const x = i * 1.42,
            y = 3.42 - 2.82 * f;
          for (const z of [-2.1, 2.1]) bar(p.silver, x, 1.72, z, 0.075, 3.44, 0.09);
          bar(brass, x, y, 0, 0.26, 0.15, 4.38);
          bar(f ? green : white, x, y + 0.09, 0, 0.09, 0.065, 4.38);
          if (i === -1 || i === 1) {
            const r = 0.32 * (1 - e(i < 0 ? 128.606 : 130.526));
            if (r) put(gem, red, x, 2.3, 2.16, r, r, r, 0, t);
          }
        }
      }
      if (show(135.006, 147.886 - 0.35)) {
        const final = e(141.006),
          press = e(136.846, 1.52) - e(140.046, 0.92);
        for (let i = -3; i <= 3; i++) {
          const a = -i * 0.106 * (1 - final);
          const x = i * 1.58,
            z = i * i * 0.075 + final * 1.23;
          plate(p.silver, x, 0.58, z, 1.52, 0.18, 3.1, a);
          plate(p.steel, x, 0.68, z, 1.44, 0.04, 3.02, a);
          const lock = e([138.366, 138.606, 138.686, 139.326, 139.486, 140.046, 140.046][i + 3]);
          hoop(lock ? green : brass, x, 0.73, z, 0.45 + 0.045 * sin(lock * Math.PI));
          for (let j = -5; j <= 5; j++)
            bar(
              lock ? green : p.silver,
              x + j * 0.073,
              0.74,
              z,
              0.039,
              0.02,
              0.19 + ((j * j + 3 * i * i) % 7) * 0.06,
            );
        }
        if (final < 1) {
          const y = 2.87 - press * 1.85;
          put(disk, brass, 0, y, 0, 1.62 * (1 - final), 0.42, 1.62 * (1 - final));
          put(disk, p.silver, 0, y + 0.46, 0, 1.38 * (1 - final), 0.55, 1.38 * (1 - final));
          put(disk, p.steel, 0, y + 0.93, 0, 0.86 * (1 - final), 0.42, 0.86 * (1 - final));
        }
        if (final) {
          crystal(-2.24, 2.48, 1.3 * final, t * 0.54);
          solver(2.24, 2.48, 1.48 * final, t * 0.46);
          const count = e(141.566, 3.12);
          bar(green, 5 * (count - 1), 0.82, 3.18, 0.01 + 10 * count, 0.06, 0.06);
        }
      }
      if (t > 147.886) {
        scale = 1;
        const width = 5.6 * e(147.886, 0.48);
        for (const side of [-1, 1])
          bar(side < 0 ? green : gold, (side * width) / 2, 1.05, 0, width, 0.024, 0.024);
      }
      stage.end();
      for (const mesh of stage.root.children)
        if (mesh instanceof InstancedMesh) mesh.visible = mesh.count > 0;
      function show(from: number, to: number) {
        scale = (from ? e(from, 0.56) : 1) * (1 - e(to - 0.18, 0.53));
        return scale > 0;
      }
    },
    dispose() {
      scene.background = background;
      stage.dispose();
      for (const m of [...labels, shade]) {
        m.removeFromParent();
        m.material.map?.dispose();
        m.material.dispose();
      }
      for (const r of [
        box,
        slab,
        disk,
        gem,
        orb,
        ring,
        prism,
        plane,
        cone,
        green,
        red,
        gold,
        white,
        glass,
        brass,
        mist,
        floor,
      ])
        r.dispose();
    },
  };
}
