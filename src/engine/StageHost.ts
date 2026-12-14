import {
  WebGLRenderer,
  Vector2,
  Vector3,
  Spherical,
  Scene,
  ShaderMaterial,
  PerspectiveCamera,
  ACESFilmicToneMapping,
  HemisphereLight,
  DirectionalLight,
  Color,
  DepthTexture,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  InstancedMesh,
  Matrix4,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  WebGLRenderTarget,
} from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { CopyShader } from 'three/examples/jsm/shaders/CopyShader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { DT, FixedClock, clamp } from './physics';
import { ArchitecturalWorld } from './ArchitecturalWorld';
import { createPalette } from './materials';
import type { Timeline, CinemaTourSpec } from './cinema';

function studioEnvironment(renderer: WebGLRenderer) {
  const room = new Scene();
  room.background = new Color(0x5c626e);
  const plane = new PlaneGeometry();
  const panel = (
    color: number,
    power: number,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const material = new MeshBasicMaterial({ color });
    material.color.multiplyScalar(power);
    const mesh = new Mesh(plane, material);
    mesh.scale.set(w, h, 1);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel(0xfff3df, 0.44, 48, 48, 0, -5, 0);
  panel(0xfff7ec, 5.8, 9, 4, 3, 8, -4);
  panel(0xfffcf5, 3.6, 8, 2, -4, 8, 3);
  for (const side of [-1, 1]) {
    panel(0xc8e1ff, 3.4, 2.5, 8, side * 9, 2, side * 4);
    panel(0xffc67c, 2.6, 0.38, 6, side * 7, 1, -side * 6);
  }
  panel(0xe2eeff, 2.1, 11, 1.3, 0, 3, 10);
  const generator = new PMREMGenerator(renderer);
  const env = generator.fromScene(room, 0.025);
  generator.dispose();
  plane.dispose();
  for (const mesh of room.children) if (mesh instanceof Mesh) mesh.material.dispose();
  return env;
}

// HDR alpha is coverage for post effects: 2 receives AO, 1 is neutral, 0 emits bloom.
// Normal alpha blending reduces the effect under glass, text and other overlays.
const markSurface: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `#include <opaque_fragment>
    #ifdef OPAQUE
      #ifdef STANDARD
        gl_FragColor.a = 2.0;
      #else
        gl_FragColor.a = 0.0;
      #endif
    #endif`,
  );
};

class ContactPass extends GTAOPass {
  constructor(scene: Scene, camera: PerspectiveCamera, depth: DepthTexture) {
    super(scene, camera, 1, 1);
    // Reuse opaque depth: glass and caption quads must never become solid occluders.
    this.setGBuffer(depth);
    this.updateGtaoMaterial({ radius: 0.52, thickness: 0.8, samples: 9, distanceExponent: 1.4 });
    this.updatePdMaterial({ radius: 3, samples: 6, depthPhi: 0.32 });
    // Combine during the copy instead of multiplying the entire HDR image by AO.
    this.output = GTAOPass.OUTPUT.Diffuse;
    Object.assign(this.copyMaterial.uniforms, {
      contacts: { value: this.gtaoMap },
      sceneDepth: { value: depth },
      inverseProjection: { value: camera.projectionMatrixInverse },
      eyeToWorld: { value: camera.matrixWorld },
      focus: { value: new Vector3() },
      haze: { value: 0 },
      seconds: { value: 0 },
    });
    this.copyMaterial.fragmentShader = `
      uniform sampler2D tDiffuse, contacts, sceneDepth;
      uniform mat4 inverseProjection, eyeToWorld;
      uniform vec3 focus;
      uniform float haze, seconds;
      varying vec2 vUv;
      // Integrate single scattering in two broad, tilted columns up to opaque depth.
      vec3 atmosphere() {
        float depth = texture2D(sceneDepth, vUv).r;
        vec4 hit = inverseProjection * vec4(vec3(vUv, depth) * 2.0 - 1.0, 1.0);
        vec3 ray = mat3(eyeToWorld) * (hit.xyz / hit.w);
        vec3 origin = eyeToWorld[3].xyz - focus;
        float scale = max(length(origin), 1.0);
        float path = min(length(ray) / scale, 1.35);
        vec3 stepRay = normalize(ray) * (path / 12.0);
        vec3 p = origin / scale + stepRay * 0.5;
        float scatter = 0.0;
        for (int i = 0; i < 12; ++i) {
          vec2 q = p.xz - p.y * vec2(0.404, -0.574);
          vec2 a = (q - vec2(0.08, 0.09)) * vec2(11.0, 4.5);
          vec2 b = (q + vec2(0.19, 0.04)) * vec2(17.0, 5.0);
          float light = exp(-dot(a,a)) + 0.48 * exp(-dot(b,b));
          scatter += light * smoothstep(-0.12, 0.44, p.y);
          p += stepRay;
        }
        // Sparse motes drift with film time so paused frames and seeks are deterministic.
        vec2 cell = gl_FragCoord.xy / 76.0 + seconds * vec2(0.021, -0.036);
        vec3 seed = fract(floor(cell).xyx * vec3(0.1031,0.1030,0.0973));
        seed += dot(seed, seed.yzx + 33.33);
        vec3 rnd = fract((seed.xxy + seed.yzz) * seed.zyx);
        vec2 delta = (fract(cell) - (0.12 + 0.76 * rnd.xy)) * 76.0;
        float dust = exp(-0.32 * dot(delta,delta)) * smoothstep(0.6,1.0,rnd.z);
        return mix(vec3(1.,.69,.32),vec3(.49,.85,1.),haze) * scatter * (path / 12.0) * (0.085 + dust * 0.48);
      }
      void main() {
        vec4 color = texture2D(tDiffuse, vUv);
        float receiver = clamp(color.a - 1.0, 0.0, 1.0);
        float shade = 1.0 - smoothstep(0.26, 0.72, luminance(color.rgb));
        float contact = 1.0 - texture2D(contacts, vUv).r;
        color.rgb *= 1.0 - 0.39 * receiver * shade * contact;
        color.rgb += atmosphere() * mix(.52+.48*shade,shade,haze);
        gl_FragColor = color;
      }`;
  }
  setSize(width: number, height: number) {
    super.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }
  dispose() {
    this.gtaoMaterial.dispose();
    this.blendMaterial.dispose();
    super.dispose();
  }
}

export class StageHost {
  private renderer: WebGLRenderer;
  private composer: EffectComposer;
  private scene = new Scene();
  private environment: WebGLRenderTarget;
  private contacts: ContactPass;
  private disposed = false;
  private day?: WebGLRenderTarget;
  private night?: WebGLRenderTarget;
  private blend = new ShaderMaterial({
    uniforms: { day: { value: null }, night: { value: null }, dim: { value: -1 } },
    vertexShader: CopyShader.vertexShader,
    fragmentShader: `
      uniform sampler2D day, night;
      uniform float dim;
      varying vec2 vUv;
      void main() {
        gl_FragColor = mix(texture2D(day, vUv), texture2D(night, vUv), dim);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  private quad = new FullScreenQuad(this.blend);
  private reflections = new WeakMap<MeshStandardMaterial, number>();
  private floorPose = new Matrix4();
  private camera = new PerspectiveCamera(26, 1, 0.2, 540);
  private world = new ArchitecturalWorld(this.scene, this.camera.position);
  private palette = createPalette();
  private observer: ResizeObserver;
  private clock = new FixedClock();
  private last = 0;
  private level: ReturnType<CinemaTourSpec['mount']>;
  private sun = new DirectionalLight(0xfff1df, 2.25);
  private yaw = 0;
  private pitch = 0;
  private zoom = 1;
  private pan = new Vector3();
  private dirty = true;

  constructor(
    private canvas: HTMLCanvasElement,
    private timeline: Timeline,
    private report: () => void,
  ) {
    const r = (this.renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' }));
    r.toneMapping = ACESFilmicToneMapping;
    this.environment = studioEnvironment(r);
    this.scene.environment = this.environment.texture;
    this.composer = new EffectComposer(r, new WebGLRenderTarget(1, 1, { type: HalfFloatType }));
    // ContactPass and OutputPass swap twice, so only the scene buffer needs MSAA and depth.
    const sceneBuffer = this.composer.readBuffer;
    sceneBuffer.samples = 4;
    sceneBuffer.depthTexture = new DepthTexture(1, 1);
    this.composer.writeBuffer.depthBuffer = false;
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.contacts = new ContactPass(this.scene, this.camera, sceneBuffer.depthTexture);
    this.composer.addPass(this.contacts);
    const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.32, 0.46, 0.92);
    // Use peak radiance for saturated red/green emitters, never white panels or speculars.
    const highPass = bloom.materialHighPassFilter;
    highPass.uniforms.smoothWidth.value = 0.22;
    highPass.fragmentShader = highPass.fragmentShader.replace(
      'luminance( texel.xyz )',
      'max(max(texel.r, texel.g), texel.b) * clamp(1.0 - texel.a, 0.0, 1.0)',
    );
    this.composer.addPass(bloom);
    this.composer.addPass(new OutputPass());
    const sun = this.sun,
      rim = new DirectionalLight(0xd1e5ff, 0.72);
    rim.position.set(-9, 5, 12);
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFSoftShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.00018;
    sun.shadow.normalBias = 0.018;
    sun.shadow.camera.near = 8;
    sun.shadow.camera.far = 110;
    this.scene.add(new HemisphereLight(0xd9eaff, 0xffdfbd, 0.75), sun, sun.target, rim);
    const { gold, mint, strip, laser, warm } = this.palette;
    for (const light of [gold, mint, strip, laser, warm]) light.onBeforeCompile = markSurface;
    this.level = timeline.tour.mount(this.scene, this.palette);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(canvas);
    this.resize();
    canvas.addEventListener('wheel', this.wheel, { passive: false });
    r.setAnimationLoop(this.frame);
    const loader = new HDRLoader();
    for (const mode of ['day', 'night'] as const) {
      const file = mode === 'day' ? 'studio_gi.hdr' : 'studio_dark_gi.hdr';
      loader.load(
        `/env/${file}`,
        (hdr) => {
          if (!this.disposed) {
            const generator = new PMREMGenerator(r);
            this[mode] = generator.fromEquirectangular(hdr);
            generator.dispose();
            this.blend.uniforms.dim.value = -1;
            this.dirty = true;
          }
          hdr.dispose();
        },
        undefined,
        () => console.warn(`Studio lighting unavailable: ${file}`),
      );
    }
  }
  private resize = () => {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    const ratio = Math.min(
      Math.max(window.devicePixelRatio, 1.45),
      2,
      Math.sqrt(2300000 / (w * h)),
    );
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(this.canvas.width, this.canvas.height);
    this.world.resize(this.canvas.width, this.canvas.height);
    this.camera.aspect = w / h;
    this.dirty = true;
  };
  inspect(dx: number, dy: number, pan: boolean) {
    if (this.timeline.playing) return;
    if (pan) {
      const scale = (30 * this.zoom) / this.canvas.clientHeight;
      this.pan.add(
        new Vector3(-dx, dy, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(scale),
      );
    } else {
      this.yaw -= dx * 0.006;
      this.pitch -= dy * 0.005;
    }
    this.dirty = true;
  }
  private wheel = (e: WheelEvent) => {
    if (this.timeline.playing || e.ctrlKey) return;
    e.preventDefault();
    this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.001), 0.2, 1.5);
    this.dirty = true;
  };
  resetView(preserveOrbit = false) {
    if (!preserveOrbit) {
      this.yaw = this.pitch = 0;
      this.zoom = 1;
      this.pan.setScalar(0);
    }
    this.dirty = true;
    this.clock = new FixedClock();
    this.last = 0;
  }
  private frame = (now: number) => {
    const tl = this.timeline;
    if (!tl.playing && !this.dirty) return;
    const before = tl.time;
    if (tl.playing) {
      // Put the tick boundary between 120 Hz callbacks so jitter can't alternate 8/25 ms frames.
      this.clock.advance(this.last ? (now - this.last) / 1000 : DT / 4, () => {
        tl.step();
        this.yaw *= 0.87;
        this.pitch *= 0.87;
        this.pan.multiplyScalar(0.87);
        this.zoom = 1 + (this.zoom - 1) * 0.87;
      });
      this.last = now;
      if (before === tl.time && !this.dirty) return;
      if (before !== tl.time) this.report();
    }
    const t = tl.time,
      rail = tl.tour.rail,
      camera = this.camera;
    const center = rail.lookAt(t),
      eye = rail.position(t);
    const offset = new Spherical().setFromVector3(eye.sub(center));
    offset.theta += this.yaw;
    offset.phi = clamp(offset.phi + this.pitch, 0.06, 1.47);
    offset.radius *= this.zoom;
    center.add(this.pan);
    camera.position.setFromSpherical(offset).add(center);
    camera.lookAt(center);
    camera.fov =
      (360 / Math.PI) *
      Math.atan(Math.tan((rail.fov(t) * Math.PI) / 360) * Math.max(1, 16 / 9 / camera.aspect));
    camera.updateProjectionMatrix();
    this.sun.target.position.copy(center);
    this.sun.position.set(19, 47, -27).add(center);
    const span = clamp(
      offset.radius * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * 1.3,
      12,
      38,
    );
    const shadow = this.sun.shadow.camera;
    shadow.left = shadow.bottom = -span;
    shadow.right = shadow.top = span;
    shadow.updateProjectionMatrix();

    this.level.draw(t);
    this.updateLighting();
    this.composer.render();
    this.dirty = false;
  };
  private updateLighting() {
    const tl = this.timeline;
    // The tours animate their floor and background together, including during seeks.
    const bg = this.scene.background;
    const dim =
      bg instanceof Color
        ? clamp((0.89 - bg.g) / 0.865, 0, 1)
        : Number(!!tl.tour.beats[tl.beatIndex]?.dark);
    // Keep one stable cube-UV texture for the scene and explicit material bindings.
    // Both 1024-wide bakes match the procedural PMREM's 256-pixel faces.
    const mix = this.blend.uniforms;
    if (this.day && mix.dim.value !== dim) {
      mix.day.value = this.day.texture;
      mix.night.value = (this.night ?? this.day).texture;
      mix.dim.value = dim;
      this.renderer.setRenderTarget(this.environment);
      this.quad.render(this.renderer);
      this.renderer.setRenderTarget(null);
    }
    const air = this.contacts.copyMaterial.uniforms;
    air.focus.value.copy(this.sun.target.position);
    air.seconds.value = tl.time;
    air.haze.value = dim;
    this.renderer.toneMappingExposure = 1.01 + 0.16 * dim;
    this.scene.environmentIntensity = 0.44 + 0.12 * dim;
    let floorY = 0;
    this.scene.traverseVisible((mesh) => {
      if (!(mesh instanceof Mesh)) return;
      const m = mesh.material;
      // Some tours share the animated background Color with an otherwise unlit floor.
      if ((m instanceof MeshBasicMaterial && m.color === bg) || m.userData.stageFloor) {
        m.visible = false;
        mesh.updateWorldMatrix(true, false);
        const pose = this.floorPose;
        if (mesh instanceof InstancedMesh) {
          mesh.getMatrixAt(0, pose);
          pose.premultiply(mesh.matrixWorld);
        } else pose.copy(mesh.matrixWorld);
        // Unit boxes contribute half their height; a horizontal plane contributes zero.
        floorY = pose.elements[13] + Math.abs(pose.elements[5]) * 0.5;
        return;
      }
      if (!(m instanceof MeshStandardMaterial)) return;
      if (!m.transparent) {
        // The batcher checks the exact material type and misses physical metals and ceramics.
        if (m instanceof MeshPhysicalMaterial) mesh.castShadow = mesh.receiveShadow = true;
        if (m.onBeforeCompile === MeshStandardMaterial.prototype.onBeforeCompile) {
          m.onBeforeCompile = markSurface;
        }
      }
      // Three ignores per-material intensity unless the environment is bound explicitly.
      if (!m.envMap && m.envMapIntensity !== 1) {
        this.reflections.set(m, m.envMapIntensity);
        m.envMap = this.environment.texture;
      }
      const gain = this.reflections.get(m);
      if (gain !== undefined) m.envMapIntensity = gain * this.scene.environmentIntensity;
    });
    this.world.update(
      this.sun.target.position,
      tl.time,
      dim,
      bg instanceof Color ? bg : null,
      floorY,
    );
  }
  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.day?.dispose();
    this.night?.dispose();
    this.blend.dispose();
    this.quad.dispose();
    this.observer.disconnect();
    this.canvas.removeEventListener('wheel', this.wheel);
    this.level.dispose();
    this.palette.dispose();
    this.environment.dispose();
    this.world.dispose();
    this.composer.passes.forEach((pass) => {
      if (pass instanceof UnrealBloomPass) pass.materialHighPassFilter.dispose();
      pass.dispose();
    });
    this.composer.dispose();
    this.sun.dispose();
    // A new renderer on this canvas must be able to upload its 3D placeholder textures.
    const gl = this.renderer.getContext();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.renderer.dispose();
  }
}
