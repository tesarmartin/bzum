// Stavebnice: z jednoduchých tvarů slepí díl postavy. Vše se stejným povrchem je jedna síť, aby to zvládla i slabší grafika.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
export type Skin = 'cloth' | 'soft' | 'gloss' | 'metal' | 'glow';

const std = (o: T.MeshStandardMaterialParameters) => new T.MeshStandardMaterial({ vertexColors: true, ...o });
export const SURFACE: Record<Skin, T.Material> = {
  cloth: std({ roughness: 0.82 }),
  soft: std({ roughness: 0.52 }),
  gloss: std({ roughness: 0.22, metalness: 0.05 }),
  metal: std({ roughness: 0.26, metalness: 0.85 }),
  glow: new T.MeshBasicMaterial({ vertexColors: true }),
};

export class Kit {
  private bag: Partial<Record<Skin, T.BufferGeometry[]>> = {};
  add(geo: T.BufferGeometry, color: string, skin: Skin = 'cloth', at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: V3 | number = 1, flip = false): this {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const s = typeof size === 'number' ? [size, size, size] as V3 : size;
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(...s)));
    if (flip) { // zrcadlo otočí i pořadí vrcholů
      g.applyMatrix4(new T.Matrix4().makeScale(-1, 1, 1));
      for (const a of [g.attributes.position!, g.attributes.normal!]) for (let i = 0; i < a.count; i += 3) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z); }
    }
    const c = new T.Color(color), n = g.attributes.position!.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    (this.bag[skin] ??= []).push(g);
    return this;
  }
  /** Totéž vlevo i vpravo. */
  pair(geo: T.BufferGeometry, color: string, skin: Skin, at: V3, turn: V3 = [0, 0, 0], size: V3 | number = 1): this {
    this.add(geo, color, skin, at, turn, size);
    return this.add(geo, color, skin, at, turn, size, true);
  }
  build(into = new T.Group()): T.Group {
    for (const [skin, list] of Object.entries(this.bag) as [Skin, T.BufferGeometry[]][]) {
      const m = new T.Mesh(mergeGeometries(list), SURFACE[skin]);
      m.castShadow = skin !== 'glow'; m.receiveShadow = skin !== 'glow';
      into.add(m);
      list.forEach((g) => g.dispose());
    }
    this.bag = {};
    return into;
  }
}

/** Malé kuličky mají méně plošek, aby to slabší grafika stíhala. */
export const ball = (r = 1, w = r < 0.06 ? 10 : r < 0.13 ? 16 : 26, h = r < 0.06 ? 7 : r < 0.13 ? 11 : 18) => new T.SphereGeometry(r, w, h);
/** Část koule: od pólu dolů po úhel `to`. */
export const cap = (r: number, to: number) => new T.SphereGeometry(r, 30, 14, 0, Math.PI * 2, 0, to);
export const pill = (r: number, len: number) => new T.CapsuleGeometry(r, len, r < 0.06 ? 3 : 5, r < 0.06 ? 8 : 14);
export const box = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (top: number, bottom: number, h: number, seg = Math.max(top, bottom) < 0.05 ? 8 : 26) => new T.CylinderGeometry(top, bottom, h, seg);
export const cone = (r: number, h: number, seg = 26) => new T.ConeGeometry(r, h, seg);
export const ring = (r: number, tube: number, arc = Math.PI * 2) => new T.TorusGeometry(r, tube, tube < 0.02 ? 6 : 10, r < 0.12 ? 20 : 34, arc);
export const lathe = (pts: [number, number][], seg = 34) => new T.LatheGeometry(new T.SplineCurve(pts.map(([x, y]) => new T.Vector2(x, y))).getPoints(26), seg);
/** Výseč oblečení, která přesně kopíruje tvar těla. */
export const panel = (pts: [number, number][], from: number, to: number, y0: number, y1: number, puff = 0.008) => new T.LatheGeometry(new T.SplineCurve(pts.map(([x, y]) => new T.Vector2(x, y))).getPoints(60).filter((v) => v.y >= y0 && v.y <= y1).map((v) => new T.Vector2(v.x + puff, v.y)), 18, from, to - from);
export const tube = (pts: V3[], r: number) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 16, r, 7);
export const plate = (pts: [number, number][], depth: number) => {
  const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
  return new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 });
};
