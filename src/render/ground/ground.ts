/** Surface unique du sol, avec ses textures dérivées de la carte. */
import {
  BufferAttribute, BufferGeometry, DataArrayTexture, DataTexture, GLSL3, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace,
  NoBlending, RawShaderMaterial, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector2, Vector3, type IUniform, type Texture,
} from 'three';
import type { BiomeId, MapData } from '../../sim/types.ts';
import type { SpriteLibrary } from '../../assets/library.ts';
import { ORDER } from '../order.ts';
import { hexRgb, type RGB } from '../util.ts';
import { buildMasks, type GroundMasks } from './masks.ts';
import { NOISE_SIZE, noisePixels } from './noise.ts';
import { GROUND_FRAG, GROUND_VERT } from './glsl.ts';

const LAYERS = ['grass', 'dirt', 'road', 'water', 'rock', 'forest'] as const;
type Layer = (typeof LAYERS)[number];
const TABLE = 90;
/**
 * Papiers de chaque ambiance. Le code fixe la teinte, l'image n'apporte que sa matière : quelle que soit son origine,
 * les terrains voisins restent accordés, et assez soutenus pour que le bord crème des découpes s'en détache.
 */
export const PAPERS: Record<BiomeId, Record<Layer, string>> = {
  meadow: { grass: '#8a9f60', dirt: '#b9926a', road: '#d6bd8f', water: '#6397a9', rock: '#968d7e', forest: '#698550' },
  snow: { grass: '#c6d0d4', dirt: '#a79d93', road: '#cfc6b8', water: '#6f99b3', rock: '#8791a0', forest: '#94abae' },
  desert: { grass: '#d7b277', dirt: '#b98354', road: '#e2c896', water: '#519b9c', rock: '#b2784f', forest: '#a59b5b' },
  swamp: { grass: '#848a5c', dirt: '#7e6951', road: '#a28e6b', water: '#53756b', rock: '#73756a', forest: '#5f6e48' },
};
const BLANK = '#ece1c9', MARGIN = '#c4a578', WOOD = '#59402c';
/** Part du motif de l'image conservée, et écart-type toléré (sur 255) : le sol reste un aplat, même sous une image chargée. */
const DETAIL = 0.35, RELIEF = 1.7;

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

/** Ramène une image à la teinte voulue : moyenne imposée, relief adouci. */
export function flatten(px: Uint8ClampedArray, tint: RGB, out: Uint8Array, at: number): void {
  const n = px.length / 4, mean = [0, 0, 0];
  let sq = 0;
  for (let i = 0; i < px.length; i += 4) { mean[0]! += px[i]!; mean[1]! += px[i + 1]!; mean[2]! += px[i + 2]!; sq += px[i + 1]! * px[i + 1]!; }
  for (let c = 0; c < 3; c++) mean[c]! /= n;
  const dev = Math.sqrt(Math.max(0, sq / n - mean[1]! * mean[1]!)), k = Math.min(DETAIL, RELIEF / Math.max(dev, 0.01));
  for (let i = 0; i < px.length; i += 4) {
    for (let c = 0; c < 3; c++) out[at + i + c] = Math.max(0, Math.min(255, Math.round(tint[c]! * 255 + (px[i + c]! - mean[c]!) * k)));
    out[at + i + 3] = 255;
  }
}

/** Empile les textures du biome dans un seul tableau : un échantillonneur, et seule la couche visible est lue. */
function layerArray(lib: SpriteLibrary, biome: BiomeId, size: number, anisotropy: number): DataArrayTexture {
  const sheets: [id: string, tint: string][] = [...LAYERS.map((l): [string, string] => [`t/${biome}_${l}`, PAPERS[biome][l]]), ['t/paper', BLANK]];
  const data = new Uint8Array(size * size * 4 * sheets.length);
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  sheets.forEach(([id, tint], i) => {
    // Une image trouée laisse un aplat crédible, jamais du noir.
    c.fillStyle = tint;
    c.fillRect(0, 0, size, size);
    c.drawImage(lib.texture(id), 0, 0, size, size);
    flatten(c.getImageData(0, 0, size, size).data, hexRgb(tint), data, i * size * size * 4);
  });
  cv.width = cv.height = 0;
  const t = new DataArrayTexture(data, size, size, sheets.length);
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
    const ta = maskTexture(a, w, h), tb = maskTexture(b, w, h), arr = layerArray(lib, map.biome, texSize, anisotropy);
    this.textures = [ta, tb, arr];
    const geo = new BufferGeometry();
    const x0 = -TABLE, x1 = map.w + TABLE, z0 = -TABLE, z1 = map.h + TABLE;
    geo.setAttribute('position', new BufferAttribute(new Float32Array([x0, 0, z0, x0, 0, z1, x1, 0, z0, x1, 0, z1]), 3));
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG,
      defines: fine ? { FINE: 1 } : {},
      uniforms: {
        uMaskA: { value: ta }, uMaskB: { value: tb }, uNoise: { value: noise }, uTex: { value: arr },
        uFog: shared.uFog, uTime: shared.uTime,
        uMap: { value: new Vector2(map.w, map.h) }, uWood: { value: new Vector3(...hexRgb(WOOD)) }, uMargin: { value: new Vector3(...hexRgb(MARGIN)) },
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
