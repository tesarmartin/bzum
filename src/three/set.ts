// Kulisy studia: kulaté pódium, LED stěna, publikum, světla. Barvu určuje právě hrané kolo.
import * as T from 'three';
import { ball, cyl, Kit, pill, ring } from './kit.ts';

/** Společné barvy a čas pro všechny svítící plochy. */
export const GLOW = { k1: { value: new T.Color('#14c8dc') }, k2: { value: new T.Color('#0a4a78') }, t: { value: 0 }, hit: { value: 0 } };

const shader = (frag: string, o: T.ShaderMaterialParameters = {}) => new T.ShaderMaterial({
  uniforms: GLOW, toneMapped: false,
  vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `uniform vec3 k1; uniform vec3 k2; uniform float t; uniform float hit; varying vec2 u; varying vec3 w; float h(float n){ return fract(sin(n * 91.7) * 4371.3); } ${frag.replace(/\}\s*$/, '\n#include <colorspace_fragment>\n}')}`, ...o,
});

export class Studio {
  root = new T.Group();
  private beams: T.Mesh[] = [];
  private crowd: T.InstancedMesh[] = [];
  private rims: T.DirectionalLight[];
  key: T.SpotLight;
  private to1 = new T.Color(); private to2 = new T.Color();

  constructor() {
    const g = this.root;
    // podlaha haly
    const floor = new T.Mesh(new T.CircleGeometry(26, 64), shader(`void main(){ float r = length(w.xz - vec2(0., 0.)); float a = atan(w.x, w.z);
      float line = smoothstep(.985, 1., cos(a * 26.)) * smoothstep(24., 7., r) * .22;
      float rings = smoothstep(.93, 1., cos(r * 4.2 - t * .5)) * smoothstep(20., 6., r) * .10;
      vec3 c = vec3(.004,.012,.02) + k2 * (.5 * exp(-max(r - 6.2, 0.) * .42)) + k1 * (line + rings); c += k1 * .10 * smoothstep(-6., -13., w.z); gl_FragColor = vec4(c, 1.); }`));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.36; g.add(floor);
    // pódium: svítící mezikruží, tmavý lesklý střed
    const deck = new T.Mesh(new T.CircleGeometry(6, 96), new T.MeshStandardMaterial({ color: '#06131c', roughness: 0.3, metalness: 0.2, envMapIntensity: 0.35 }));
    deck.rotation.x = -Math.PI / 2; deck.receiveShadow = true; g.add(deck);
    const paint = new T.Mesh(new T.CircleGeometry(6, 96), shader(`void main(){ float r = length(w.xz); float a = atan(w.x, w.z);
      float outer = smoothstep(4.35, 4.42, r) * smoothstep(5.86, 5.8, r);
      float seg = smoothstep(.02, .05, abs(fract(a * 24. / 6.2832) - .5) * 2. - .04);
      float run = .55 + .45 * sin(a * 6. - t * 1.6); 
      float edge = smoothstep(.05, .0, abs(r - 5.92)) + .8 * smoothstep(.03, .0, abs(r - 4.3)) + .5 * smoothstep(.02, .0, abs(r - 2.2));
      float dots = smoothstep(.32, .2, length(fract(w.xz * 5.) - .5)) * smoothstep(4.2, 3.6, r) * .16;
      float glow = exp(-abs(r - 4.3) * 1.5) * .34 + exp(-r * .55) * .10;
      vec3 c = mix(k2 * 1.25, k1, run * .8) * outer * seg * (.85 + hit * .5) + mix(k1, vec3(1.), .35) * edge + k1 * dots * 1.6 + mix(k2, k1, .45) * glow * (1. - outer);
      gl_FragColor = vec4(c, clamp(outer * seg * .8 + edge + dots + glow * .6, 0., 1.)); 
    }`, { transparent: true, depthWrite: false }));
    paint.rotation.x = -Math.PI / 2; paint.position.y = 0.004; g.add(paint);
    const side = new T.Mesh(new T.CylinderGeometry(6, 6.12, 0.36, 96, 1, true), shader('void main(){ float e = smoothstep(.62, .7, u.y) * smoothstep(.95, .88, u.y); vec3 c = vec3(.01,.03,.045) + mix(k1, vec3(1.), .25) * e; gl_FragColor = vec4(c, 1.); }'));
    side.position.y = -0.18; g.add(side);
    // LED stěna
    const wall = new T.Mesh(new T.CylinderGeometry(15.5, 15.5, 11, 96, 1, true, Math.PI * 0.62, Math.PI * 0.76), shader(`void main(){ float x = u.x * 92.; float i = floor(x); float f = fract(x);
      float top = .34 + .22 * sin(i * .55 + t * .7) * sin(i * .21 - t * .4) + .10 * h(i + floor(t * 1.4)) + .16 * hit;
      float bar = smoothstep(.06, .12, f) * smoothstep(.94, .88, f); float cell = smoothstep(.1, .22, fract(u.y * 60.));
      float on = smoothstep(top + .01, top - .01, u.y); float peak = smoothstep(.02, .0, abs(u.y - top - .02));
      vec3 c = mix(k1 * .85, k2 * .75, smoothstep(0., .75, u.y / max(top, .1))) * on * bar * cell * .75;
      c += k1 * peak * bar * .9; c += k2 * .10 * bar * cell; gl_FragColor = vec4(c, 1.); }`, { side: T.BackSide }));
    wall.position.set(0, 4.1, 3); g.add(wall);
    // svítící oblouky
    const arcs = new T.MeshBasicMaterial({ color: '#ffffff' }); this.white = arcs;
    this.neon = new T.MeshBasicMaterial({ color: '#14c8dc' });
    for (const [r, tb, z, m] of [[7.2, 0.07, -9.6, arcs], [7.55, 0.15, -9.7, this.neon], [9.6, 0.05, -10.6, this.neon]] as [number, number, number, T.Material][]) { const a = new T.Mesh(new T.TorusGeometry(r, tb, 10, 90, Math.PI), m); a.position.set(0, -0.4, z); g.add(a); }
    // rampa a reflektory
    const rig = new Kit();
    for (const y of [6.5, 7]) for (const z of [-3.2, -2.7]) rig.add(cyl(0.035, 0.035, 26, 8), '#3a5663', 'metal', [0, y, z], [0, 0, Math.PI / 2]);
    for (let i = 0; i < 40; i++) rig.add(cyl(0.018, 0.018, 0.75, 6), '#3a5663', 'metal', [-12.6 + i * 0.65, 6.75, -2.7], [0, 0, i % 2 ? 0.8 : -0.8]);
    g.add(rig.build());
    const beam = shader(`void main(){ float e = pow(clamp(1. - abs(u.x - .5) * 2., 0., 1.), 1.7); float a = e * pow(u.y, 1.5) * .42; gl_FragColor = vec4(mix(k1, vec3(1.), .35 * u.y), a * (1. + hit * .8)); }`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const blade = new T.PlaneGeometry(1, 9); { const p = blade.attributes.position!; for (let i = 0; i < p.count; i++) { const down = p.getY(i) < 0; p.setX(i, p.getX(i) * (down ? 3.4 : 0.26)); p.setY(i, down ? -9 : 0); } }
    [-7.6, -4.6, -1.6, 1.6, 4.6, 7.6].forEach((x) => {
      const lamp = new Kit().add(cyl(0.16, 0.22, 0.42, 18), '#12222b', 'gloss').add(cyl(0.19, 0.19, 0.03, 18), '#ffffff', 'glow', [0, -0.22, 0]).add(ring(0.27, 0.03, Math.PI), '#12222b', 'metal', [0, 0.05, 0]).build();
      lamp.position.set(x, 6.25, -2.9); lamp.traverse((o) => { o.castShadow = false; }); g.add(lamp);
      const b = new T.Mesh(blade, beam); b.position.set(x, 6.05, -2.95); g.add(b); this.beams.push(b); b.userData.lamp = lamp;
    });
    // publikum
    const fan = new Kit().add(ball(0.17, 12, 9), '#8fb6c6', 'cloth', [0, 0.52, 0]).add(pill(0.2, 0.3), '#4d7486', 'cloth', [0, 0.12, 0]).build().children[0] as T.Mesh;
    const m = new T.MeshLambertMaterial({ vertexColors: true });
    const seats: [number, number, number, number][] = [];
    for (let row = 0; row < 5; row++) { const r = 8 + row * 0.95; for (let a = -1.5; a <= 1.5; a += 0.62 / r) if (Math.abs(a) > 0.0) seats.push([Math.sin(a) * r, 0.05 + row * 0.42, -Math.cos(a) * r + 0.6, Math.abs(Math.sin(seats.length * 78.2)) * 0.16]); }
    for (let k = 0; k < 3; k++) {
      const mine = seats.filter((_, i) => (i * 7) % 3 === k), mesh = new T.InstancedMesh(fan.geometry, m, mine.length), o = new T.Object3D(), c = new T.Color();
      mine.forEach(([x, y, z, j], i) => { o.position.set(x + j - 0.08, y - j, z); o.rotation.y = -Math.atan2(x, z - 0.6) * 0 + (j - 0.08) * 3; o.scale.setScalar(0.95 + j); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.setHSL((i * 0.37) % 1, 0.45, 0.62)); });
      g.add(mesh); this.crowd.push(mesh);
    }
    const steps = new Kit(); for (let r = 0; r < 5; r++) steps.add(new T.CylinderGeometry(8.4 + r * 0.95, 8.4 + r * 0.95, 0.42, 60, 1, true, Math.PI * 0.52, Math.PI * 0.96), '#0a1c26', 'soft', [0, -0.35 + r * 0.42, 0.6]);
    const st = steps.build(); st.traverse((x) => { if (x instanceof T.Mesh) { x.material = new T.MeshLambertMaterial({ vertexColors: true, side: T.BackSide }); x.castShadow = false; } }); g.add(st);
    // světla
    g.add(new T.HemisphereLight('#bfe6ff', '#0a2130', 0.5));
    this.key = new T.SpotLight('#fff3e2', 420, 40, 0.5, 0.7, 2);
    this.key.position.set(-3.5, 9, 9.5); this.key.target.position.set(0.3, 0.6, 0); this.key.castShadow = true;
    this.key.shadow.mapSize.set(1536, 1536); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.025; this.key.shadow.radius = 4; this.key.shadow.camera.near = 4; this.key.shadow.camera.far = 22;
    g.add(this.key, this.key.target);
    this.rims = [[5, 5, -6], [-5, 4.5, -6]].map(([x, y, z], i) => { const l = new T.DirectionalLight('#14c8dc', i ? 1.7 : 2.6); l.position.set(x!, y!, z!); g.add(l); return l; });
  }
  private white: T.MeshBasicMaterial;
  private neon!: T.MeshBasicMaterial;

  colors(k1: string, k2: string, now = false) { this.to1.set(k1); this.to2.set(k2); if (now) { GLOW.k1.value.copy(this.to1); GLOW.k2.value.copy(this.to2); } }
  /** Celé studio na chvíli zazáří. */
  flash(v = 1) { GLOW.hit.value = v; }
  tick(t: number, dt: number, cheer: boolean, calm: boolean) {
    const k = 1 - Math.exp(-dt * 4);
    GLOW.k1.value.lerp(this.to1, k); GLOW.k2.value.lerp(this.to2, k); GLOW.hit.value *= Math.exp(-dt * 2.4);
    this.neon.color.copy(GLOW.k1.value).multiplyScalar(1.15); this.rims.forEach((l) => l.color.copy(GLOW.k1.value).lerp(WHITE, 0.25));
    if (calm) return;
    GLOW.t.value = t;
    this.beams.forEach((b, i) => { const a = Math.sin(t * (0.32 + i * 0.045) + i * 1.9) * 0.36; b.rotation.z = a; (b.userData.lamp as T.Object3D).rotation.z = a; });
    this.crowd.forEach((m, i) => { m.position.y = cheer ? Math.abs(Math.sin(t * 5.4 + i * 1.05)) * 0.16 : Math.sin(t * 1.1 + i * 2) * 0.012; });
  }
}
const WHITE = new T.Color('#ffffff');
