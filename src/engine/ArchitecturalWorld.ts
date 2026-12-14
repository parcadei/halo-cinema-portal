import {
  BackSide,
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  PlaneGeometry,
  Scene,
  ShaderLib,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mulberry32 } from './physics';

const horizon = `
  uniform float dim;
  vec3 horizon() { return mix(vec3(1.42,.94,.52),vec3(.042,.061,.16),dim); }
`;

function stoneFloor() {
  const shadow = ShaderLib.shadow;
  const floor = new Reflector(new PlaneGeometry(900, 900), {
    textureWidth: 1,
    textureHeight: 1,
    multisample: 0,
    shader: {
      uniforms: {
        ...shadow.uniforms,
        textureMatrix: { value: new Matrix4() },
        tDiffuse: { value: null },
        rear: { value: 0 },
        dim: { value: 0 },
        paper: { value: new Color() },
      },
      vertexShader:
        `
        uniform mat4 textureMatrix;
        varying vec4 projected;
        varying vec3 point;
      ` +
        shadow.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        projected=textureMatrix*vec4(position,1.);
        point=(modelMatrix*vec4(position,1.)).xyz;
      `,
        ),
      fragmentShader:
        `
        ${horizon}
        uniform sampler2D tDiffuse;
        uniform vec3 paper;
        uniform float rear;
        varying vec4 projected;
        varying vec3 point;
        float joint(vec2 p,float width) {
          vec2 d=abs(fract(p+.5)-.5);
          vec2 aa=max(fwidth(p),vec2(.00001));
          vec2 line=1.-smoothstep(vec2(width)-aa*.55,vec2(width)+aa*.55,d);
          return max(line.x,line.y)*(1.-smoothstep(.12,.45,max(aa.x,aa.y)));
        }
        float grain(vec2 p) {
          vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
          a+=dot(a,a.yzx+33.33);
          return fract((a.x+a.y)*a.z)-.5;
        }
      ` +
        shadow.fragmentShader.replace(
          'gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );',
          `
        vec2 p=point.xz;
        float fleck=grain(floor(p*68.))*(1.-smoothstep(.01,.04,length(fwidth(p))));
        float sun=dot(p,vec2(.82,.46));
        float bay=abs(fract(sun/14.+.15)-.5);
        float light=smoothstep(.045,.13,bay)*smoothstep(.02,.12,abs(fract(sun/3.5+.1)-.5));
        vec3 base=mix(vec3(.64,.56,.45)+paper*.12,vec3(.009,.014,.024),dim);
        base*=mix(vec3(.51,.61,.76),vec3(1.16,1.06,.93),light)+.12*fleck+.035*grain(floor(p/3.5));
        vec2 foot=vec2(mod(p.x+14.,28.)-14.,min(abs(p.y-rear+22.),abs(p.y-rear+49.)));
        float ao=length(max(abs(foot)-vec2(1.35,1.5),vec2(0.)));
        base*=1.-.58*exp(-1.4*ao);
        float rib=abs(mod(p.x+.7*(p.y-rear+22.)+14.,28.)-14.);
        base*=1.-.36*(1.-smoothstep(.8,2.,rib))*smoothstep(2.,12.,rear-p.y);
        base*=1.-.22*joint(p/3.5,.001);
        base=mix(base,mix(vec3(.53,.32,.12),vec3(.12,.068,.025),dim),
                 .54*joint((p+vec2(.05,0.))/14.,.0009));
        vec3 view=normalize(cameraPosition-point);
        float edge=pow(1.-abs(view.y),3.);
        vec2 uv=projected.xy/projected.w;
        vec2 blur=vec2(.6,1.15)/vec2(textureSize(tDiffuse,0));
        uv.y+=fleck*.0012;
        vec3 mirror=texture2D(tDiffuse,uv).rgb*.4;
        mirror+=.15*(texture2D(tDiffuse,uv+blur).rgb+texture2D(tDiffuse,uv-blur).rgb
                    +texture2D(tDiffuse,uv+vec2(blur.x,-blur.y)).rgb
                    +texture2D(tDiffuse,uv+vec2(-blur.x,blur.y)).rgb);
        mirror=mirror/(1.+mirror*mix(.37,1.4,dim));
        vec3 stone=mix(base,mirror,mix(.28,.18,dim)+.27*edge);
        stone*=.52+.48*getShadowMask();
        gl_FragColor=vec4(mix(stone,horizon(),smoothstep(65.,205.,distance(cameraPosition,point))),2.);
      `,
        ),
    },
  });
  (floor.material as ShaderMaterial).lights = true;
  floor.receiveShadow = true;
  floor.rotation.x = -Math.PI / 2;
  return floor;
}

const bay = 28;
const concrete = 0xe7d4bc,
  titanium = 0x82929b,
  bronze = 0xbc7c42,
  glass = 0x497083;
const amber = new Color(2.6, 1.22, 0.37),
  cyan = new Color(0.24, 1.42, 1.85);

function structure(box: BoxGeometry, material: ShaderMaterial) {
  const pose = new Object3D();
  const parts: { matrix: Matrix4; color: Color }[] = [];
  function put(
    color: number | Color,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    ry = 0,
  ) {
    pose.position.set(x, y, z);
    pose.rotation.set(0, ry, rz, 'YXZ');
    pose.scale.set(w, h, d);
    pose.updateMatrix();
    parts.push({ matrix: pose.matrix.clone(), color: new Color(color) });
  }
  for (let x = -224; x < 224; x += bay) {
    for (const z of [-22, -49]) {
      put(concrete, x, 16, z, 1.75, 38, 2.3);
      put(titanium, x, 16, z + 1.19, 0.72, 38, 0.14);
      put(bronze, x, 16, z + 1.28, 0.23, 38, 0.08);
      put(amber, x + 0.48, 12, z + 1.16, 0.07, 23, 0.06);
      put(concrete, x, 2, z, 2.7, 7, 3);
      put(bronze, x, 0.29, z, 2.85, 0.58, 3.18);
      put(amber, x, 0.63, z, 2.8, 0.095, 3.1);
      for (let j = -4; j <= 4; j++) put(titanium, x + j * 0.28, 3, z + 1.52, 0.085, 4.5, 0.1);
      for (const side of [-1, 1]) {
        put(concrete, x + side * 2, 11, z, 0.7, 13, 1.8, -side * 0.31);
        put(bronze, x + side * 2, 11, z + 0.94, 0.12, 13, 0.12, -side * 0.31);
      }
      put(concrete, x + 14, 17.4, z, 28, 1.1, 2.2);
      put(bronze, x + 14, 16.79, z, 28, 0.15, 2.3);
      for (let i = 0; i < 24; i++) {
        const a = ((i + 0.5) * Math.PI) / 24;
        for (const r of [12.7, 14]) {
          put(
            r === 14 ? concrete : bronze,
            x + 14 + r * Math.cos(a),
            18 + r * Math.sin(a),
            z,
            (r * Math.PI) / 24 + 0.08,
            r === 14 ? 1.2 : 0.23,
            1.7,
            a + Math.PI / 2,
          );
        }
        put(titanium, x + 14 + 13.35 * Math.cos(a), 18 + 13.35 * Math.sin(a), z, 0.93, 0.12, 1, a);
      }
    }
    for (let i = 0; i < 4; i++) put(titanium, x + i * 7, 33, -35, 0.26, 0.47, 30);
    put(concrete, x, 6, -26, 11, 1.35, 6);
    put(glass, x, 7.6, -26, 10, 1.98, 4);
    put(bronze, x, 8.65, -26, 11, 0.23, 5);
    put(amber, x, 6.6, -22.97, 10, 0.12, 0.08);
    for (let j = -4; j <= 4; j++) put(titanium, x + j, 7.6, -23.9, 0.1, 2, 0.2);
    for (const [y, z] of [
      [7, -41],
      [15, -61],
    ]) {
      const curve = (u: number) => z + 3.4 * Math.cos((u * Math.PI) / bay);
      for (let i = 0; i < 14; i++) {
        const u = x + 2 * i,
          mid = (curve(u) + curve(u + 2)) / 2;
        const angle = Math.atan((curve(u) - curve(u + 2)) / 2);
        const length = 2.08 / Math.cos(angle);
        put(concrete, u + 1, y, mid, length, 1.26, 4.6, 0, angle);
        put(bronze, u + 1, y - 0.54, mid, length, 0.24, 4.8, 0, angle);
        put(titanium, u + 1, y - 0.84, mid + 0.1, 0.28, 0.51, 4.4, 0, angle);
        put(glass, u + 1, y + 1.13, mid, length, 1, 4, 0, angle);
        put(amber, u + 1, y + 1.7, mid, length, 0.12, 4.24, 0, angle);
      }
    }
  }
  // Repeat the same four bays so recentering never swaps a visible tower.
  for (let start = -224; start < 224; start += 112) {
    const random = mulberry32(743);
    for (const depth of [84, 116, 151]) {
      for (let x = start + 8; x < start + 112; x += 16) {
        const w = 5 + random() * 6,
          h = 5 + random() * (depth - 48) * 0.55,
          z = -depth + random() * 6;
        put(random() < 0.5 ? glass : titanium, x, h / 2 - 2, z, w, h + 4, 8);
        put(concrete, x, h + 1, z, w * 0.76, 2, 6);
        put(titanium, x, h + 3, z, w * 0.5, 2, 4);
        for (let i = 0; i < w; i += 1.4)
          put(i < 1 ? bronze : concrete, x - w / 2 + i, h / 2, z + 4, 0.26, h, 0.65);
        for (let y = 2; y < h; y += 2.4)
          put(random() < 0.3 ? cyan : amber, x, y, z + 4.06, w, 0.16, 0.1);
      }
    }
  }
  const mesh = new InstancedMesh(box, material, parts.length);
  parts.forEach(({ matrix, color }, i) => {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, color);
  });
  return mesh;
}

export class ArchitecturalWorld {
  private dim = { value: 0 };
  private floor = stoneFloor();
  private box = new BoxGeometry();
  private facade = new ShaderMaterial({
    uniforms: { dim: this.dim },
    vertexShader: `
      varying vec3 tint;
      varying float depth;
      varying vec3 local;
      varying vec2 screenY;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        depth=length(p.xyz);
        local=(instanceMatrix*vec4(position,1.)).xyz;
        float sun=max(0.,dot(normalize(mat3(instanceMatrix)*normal),normalize(vec3(.75,1.,.16))));
        tint=instanceColor*(vec3(.21,.32,.46)+sun*vec3(1.68,1.04,.47));
        if(max(max(instanceColor.r,instanceColor.g),instanceColor.b)>1.) tint=-instanceColor;
        gl_Position=projectionMatrix*p;
        screenY=gl_Position.yw;
      }`,
    fragmentShader: `
      ${horizon}
      varying vec3 tint;
      varying float depth;
      varying vec3 local;
      varying vec2 screenY;
      void main(){
        // Keep window and rail luminance below the titles and chapter furniture.
        float title=smoothstep(.23,.48,abs(screenY.x/screenY.y));
        vec3 c=tint.r<0.?-tint*mix(1.,mix(.14,.024,title),dim):tint*mix(vec3(1.),vec3(.026,.05,.11),dim);
        float band=fract((local.x-.59*local.y+.3*local.z)/8.);
        float shade=smoothstep(.03,.18,band)*(1.-smoothstep(.91,.99,band));
        if(tint.r>0.) c*=mix(vec3(.43,.59,.78),vec3(1.1),shade)*(.55+.45*smoothstep(0.,4.,local.y));
        float fog=1.-exp(-.000033*depth*depth);
        c=mix(c,horizon(),max(fog,smoothstep(135.,165.,depth)));
        gl_FragColor=vec4(mix(c,mix(vec3(.88,.77,.63),vec3(.006,.012,.03),dim),.23*title),1.);
      }`,
  });
  private hall = structure(this.box, this.facade);
  private sky = new Mesh(
    new SphereGeometry(380, 48, 24),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: { dim: this.dim },
      vertexShader: `
      varying vec3 direction;
      void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      ${horizon}
      varying vec3 direction;
      void main(){
        vec3 d=normalize(direction);
        vec3 zenith=mix(vec3(.26,.59,.95),vec3(.003,.008,.034),dim);
        vec3 sky=mix(horizon(),zenith,1.-exp(-4.*max(0.,d.y)));
        float sun=max(0.,dot(d,normalize(vec3(.38,.2,-1.))));
        gl_FragColor=vec4(sky+(1.-dim)*vec3(1.,.62,.28)*(pow(sun,24.)+5.*pow(sun,900.)),1.);
      }`,
    }),
  );
  private pods = new InstancedMesh(this.box, this.facade, 15);
  private pose = new Object3D();
  constructor(
    private scene: Scene,
    private eye: Vector3,
  ) {
    this.pods.frustumCulled = false;
    for (let i = 0; i < 15; i++)
      this.pods.setColorAt(i, [new Color(concrete), new Color(glass), cyan][i % 3]);
    scene.add(this.floor, this.hall, this.pods, this.sky);
  }
  resize(w: number, h: number) {
    this.floor.getRenderTarget().setSize(Math.ceil(w / 2), Math.ceil(h / 2));
  }
  update(center: Vector3, t: number, dim: number, bg: Color | null, y: number) {
    this.dim.value = dim;
    this.sky.position.copy(center);
    // A paused orbit can put the eye behind the bench.
    const rear = Math.min(center.z, this.eye.z);
    this.hall.position.set(4 * bay * Math.round(center.x / (4 * bay)), y, rear);
    this.floor.position.set(center.x, y - 0.015, center.z);
    const uniforms = (this.floor.material as ShaderMaterial).uniforms;
    uniforms.rear.value = rear;
    uniforms.dim.value = dim;
    if (bg) uniforms.paper.value.copy(bg);
    for (let i = 0; i < 5; i++) {
      const upper = i % 2;
      const span = upper ? 224 : 336;
      const x = i * 56 + t * (upper ? -4 : 3.2);
      const u = x + span * Math.round((center.x - x) / span);
      const a = (u * Math.PI) / bay;
      const pose = this.pose;
      pose.rotation.y = Math.atan(((3.4 * Math.PI) / bay) * Math.sin(a));
      pose.position.set(u, y + 9 + 8 * upper, rear - 41 - 20 * upper + 3.4 * Math.cos(a));
      const fade = Math.min(1, (span / 2 - Math.abs(u - center.x)) / 12);
      pose.scale.set(6, 0.58 * fade, 1.4 * fade);
      pose.updateMatrix();
      this.pods.setMatrixAt(i * 3, pose.matrix);
      pose.position.y += 0.49;
      pose.scale.set(5.15, 0.47 * fade, 1.28 * fade);
      pose.updateMatrix();
      this.pods.setMatrixAt(i * 3 + 1, pose.matrix);
      pose.position.y -= 0.21;
      pose.scale.set(5.95, 0.075 * fade, 1.42 * fade);
      pose.updateMatrix();
      this.pods.setMatrixAt(i * 3 + 2, pose.matrix);
    }
    this.pods.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.scene.remove(this.floor, this.hall, this.pods, this.sky);
    this.floor.geometry.dispose();
    this.floor.dispose();
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.hall.dispose();
    this.pods.dispose();
    this.facade.dispose();
    this.box.dispose();
  }
}
