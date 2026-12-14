import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
} from 'three';
import { mulberry32 } from './physics';

function machiningGrain(turned: boolean) {
  const size = 256;
  const rand = mulberry32(turned ? 71 : 43);
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const streak = rand() * 46;
    for (let x = 0; x < size; x++) {
      const groove = turned ? 23 + 19 * Math.sin(2.3 * Math.hypot(x - 128, y - 128)) : streak;
      const value = 173 + groove + rand() * 32;
      const i = (y * size + x) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = value;
      pixels[i + 3] = 255;
    }
  }
  const canvas = typeof OffscreenCanvas !== 'undefined' && new OffscreenCanvas(size, size);
  const ctx = canvas && canvas.getContext('2d');
  if (ctx) ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), size), 0, 0);
  const grain = ctx ? new CanvasTexture(ctx.canvas) : new DataTexture(pixels, size, size);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  if (!turned) grain.repeat.set(2, 2);
  grain.generateMipmaps = true;
  grain.minFilter = LinearMipmapLinearFilter;
  grain.magFilter = LinearFilter;
  grain.anisotropy = 4;
  grain.needsUpdate = true;
  return grain;
}

// Etched glass scatters the body reflection but retains a polished grazing edge.
const frostFinish: MeshPhysicalMaterial['onBeforeCompile'] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `float edge = pow(1.0 - saturate(dot(normal, geometryViewDir)), 4.0);
     diffuseColor.a += (1.0 - diffuseColor.a) * 0.78 * edge;
     #include <opaque_fragment>`,
  );
};

export function createPalette() {
  const brushed = machiningGrain(false);
  const turned = machiningGrain(true);
  const pbr = (color: string, roughness: number, metalness: number) =>
    new MeshStandardMaterial({ color, roughness, metalness });
  const metal = (color: string, grain = brushed) => {
    const brass = grain === turned;
    const material = new MeshPhysicalMaterial({
      color,
      metalness: brass ? 0.86 : 0.72,
      clearcoat: brass ? 0 : 0.22,
      clearcoatRoughness: 0.28,
      roughness: brass ? 0.29 : 0.38,
      anisotropy: brass ? 0 : 0.58,
    });
    return Object.assign(material, {
      roughnessMap: grain,
      bumpMap: grain,
      bumpScale: brass ? 0.075 : 0.055,
    });
  };
  const frost = (color: string, opacity: number) => {
    const glass = new MeshPhysicalMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      roughness: 0.35,
      ior: 1.47,
      clearcoat: 0.46,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.94,
    });
    glass.onBeforeCompile = frostFinish;
    return glass;
  };
  const light = (color: string, intensity: number) => {
    const m = new MeshBasicMaterial({ color });
    m.color.multiplyScalar(intensity);
    return m;
  };
  const materials = {
    obsidian: pbr('#15181c', 0.47, 0.49),
    steel: metal('#1E2534'),
    aluminum: metal('#676864'),
    silver: metal('#a3a29f'),
    ceramic: new MeshPhysicalMaterial({
      color: '#EFECE4',
      roughness: 0.36,
      ior: 1.51,
      clearcoat: 0.34,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.53,
    }),
    pearl: pbr('#fffaf1', 0.29, 0.19),
    idle: pbr('#b7b0a5', 0.35, 0.32),
    glass: frost('#97a0a5', 0.66),
    redGlass: frost('#C84B28', 0.74),
    jadeGlass: frost('#10B981', 0.39),
    emerald: pbr('#10B981', 0.38, 0.56),
    terracotta: pbr('#C84B28', 0.33, 0.24),
    brass: metal('#e3bb7d', turned),
    gold: light('#F59E0B', 2.3),
    mint: light('#19ffb9', 1.75),
    strip: light('#a2ffec', 1.65),
    laser: light('#ff4721', 1.85),
    warm: light('#ffe1a0', 2.6),
  };
  materials.emerald.emissive.set('#00342a');
  materials.redGlass.emissive.set('#711500');
  materials.jadeGlass.emissive.set('#004d3a');
  materials.terracotta.emissive.set('#932008');
  return {
    ...materials,
    dispose() {
      brushed.dispose();
      turned.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    },
  };
}
