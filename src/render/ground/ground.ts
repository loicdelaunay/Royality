/** Surface unique du sol, avec ses textures dérivées de la carte. */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, DataArrayTexture, DataTexture, GLSL3, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace,
  NoBlending, RawShaderMaterial, RedFormat, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector2, Vector3, Vector4, type IUniform, type Texture,
} from 'three';
import type { BiomeId, MapData } from '../../sim/types.ts';
import type { SpriteLibrary } from '../../assets/library.ts';
import { ORDER } from '../order.ts';
import { buildMasks, type GroundMasks } from './masks.ts';
import { NOISE_SIZE, noisePixels } from './noise.ts';
import { drawDoodles } from './doodles.ts';
import { GROUND_FRAG, GROUND_VERT } from './glsl.ts';

const LAYERS = ['grass', 'dirt', 'road', 'water', 'rock', 'forest'] as const;
/** Teintes : seconde feuille de prairie, première feuille, sous-bois, libre. */
const SHEETS: Record<BiomeId, [number, number, number, number]> = {
  meadow: [1.06, 0.97, 0.94, 1], snow: [1.02, 0.96, 0.95, 1], desert: [1.05, 0.97, 0.95, 1], swamp: [1.1, 0.95, 0.95, 1],
};
const TABLE = 90;
/** Fonds unis sous chaque texture : une image absente ou trouée laisse un aplat crédible, jamais du noir. */
const BASE: Record<BiomeId, readonly string[]> = {
  meadow: ['#a9bf74', '#c9ad7a', '#ddc79a', '#6fa7b8', '#a59d8e', '#7d9a55'], snow: ['#e6ebea', '#c2b49f', '#d3c8b4', '#8fb6c9', '#a3a9b0', '#bccbc6'],
  desert: ['#e3c48a', '#cf9f66', '#ecd9ad', '#5fa9ab', '#c08a5c', '#b7a45f'], swamp: ['#8a8f5a', '#7f6b4c', '#a89470', '#5f7d6c', '#7b7a6c', '#646f44'],
};

export function noiseTexture(): DataTexture {
  const t = new DataTexture(noisePixels(), NOISE_SIZE, NOISE_SIZE, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.colorSpace = NoColorSpace; t.needsUpdate = true;
  return t;
}

function maskTexture(data: Uint8Array, w: number, h: number): DataTexture {
  const t = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType);
  t.magFilter = t.minFilter = LinearFilter; t.colorSpace = NoColorSpace; t.needsUpdate = true;
  return t;
}

/** Empile les textures du biome dans un seul tableau : un échantillonneur, et seule la couche visible est lue. */
function layerArray(lib: SpriteLibrary, biome: BiomeId, size: number, anisotropy: number): DataArrayTexture {
  const ids = [...LAYERS.map((l) => `t/${biome}_${l}`), 't/paper', 't/parchment'];
  const data = new Uint8Array(size * size * 4 * ids.length);
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  ids.forEach((id, i) => {
    c.fillStyle = BASE[biome][i] ?? (i === 6 ? '#f6efdf' : '#e3d2a8');
    c.fillRect(0, 0, size, size);
    c.drawImage(lib.texture(id), 0, 0, size, size);
    data.set(c.getImageData(0, 0, size, size).data, i * size * size * 4);
  });
  cv.width = cv.height = 0;
  const t = new DataArrayTexture(data, size, size, ids.length);
  t.format = RGBAFormat; t.type = UnsignedByteType; t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

export class Ground {
  readonly mesh: Mesh<BufferGeometry, RawShaderMaterial>;
  readonly masks: GroundMasks;
  private readonly textures: Texture[];

  constructor(map: MapData, lib: SpriteLibrary, noise: DataTexture, shared: { uTime: IUniform<number>; uFog: IUniform<Texture> }, texSize: number, anisotropy: number, fine: boolean) {
    this.masks = buildMasks(map);
    const { a, b, w, h } = this.masks;
    const doodle = new CanvasTexture(drawDoodles(map.seed));
    doodle.wrapS = doodle.wrapT = RepeatWrapping; doodle.format = RedFormat; doodle.flipY = false; doodle.colorSpace = NoColorSpace; doodle.anisotropy = anisotropy;
    const ta = maskTexture(a, w, h), tb = maskTexture(b, w, h), arr = layerArray(lib, map.biome, texSize, anisotropy);
    this.textures = [doodle, ta, tb, arr];
    const geo = new BufferGeometry();
    const x0 = -TABLE, x1 = map.w + TABLE, z0 = -TABLE, z1 = map.h + TABLE;
    geo.setAttribute('position', new BufferAttribute(new Float32Array([x0, 0, z0, x0, 0, z1, x1, 0, z0, x1, 0, z1]), 3));
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG,
      defines: fine ? { FINE: 1 } : {},
      uniforms: {
        uMaskA: { value: ta }, uMaskB: { value: tb }, uNoise: { value: noise }, uDoodle: { value: doodle }, uTex: { value: arr },
        uFog: shared.uFog, uTime: shared.uTime,
        uMap: { value: new Vector2(map.w, map.h) }, uWood: { value: new Vector3(0.34, 0.225, 0.145) },
        uSheet: { value: new Vector4(...SHEETS[map.biome]) },
      },
      transparent: true, blending: NoBlending, depthTest: false, depthWrite: false,
    });
    this.mesh = new Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = ORDER.ground;
  }

  setFine(fine: boolean): void {
    const m = this.mesh.material, has = 'FINE' in m.defines;
    if (has === fine) return;
    m.defines = fine ? { FINE: 1 } : {};
    m.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    for (const t of this.textures) t.dispose();
  }
}
