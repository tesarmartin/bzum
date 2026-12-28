// Vyfotí 3D postavy. Portréty pak používají mobily i seznamy na televizi, takže 3D grafiku nepotřebují.
import * as T from 'three';
import { Actor, type Face } from '../../src/three/cast.ts';
import { setup, surroundings } from '../../src/three/light.ts';

const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
setup(r); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
document.body.append(r.domElement);
const scene = new T.Scene(); scene.environment = surroundings(r); scene.environmentIntensity = 0.55;
const key = new T.DirectionalLight('#fff4e4', 2.5); key.position.set(-2, 4, 5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 5; Object.assign(key.shadow.camera, { left: -7, right: 7, top: 4, bottom: -4 });
const rim = new T.DirectionalLight('#7fdcff', 2.4); rim.position.set(3, 3, -4);
const rim2 = new T.DirectionalLight('#ff9ec0', 1.3); rim2.position.set(-4, 2, -3);
scene.add(key, rim, rim2);
const cam = new T.PerspectiveCamera(20, 1, 0.1, 50);

(window as any).sheet = (pose = 'idle', face = 0) => {
  const list = [...Array(12).keys(), 'host' as const].map((k, i) => { const a = new Actor(k, i); a.root.position.set((i % 7) * 1.15 - 3.45 + (i > 6 ? 0.55 : 0), i > 6 ? -2.5 : 0, 0); a.root.rotation.y = face; a.act(pose as never, 0); a.move(1.2, 9); scene.add(a.root); return a; });
  r.setSize(1900, 1200); cam.aspect = 1900 / 1200; cam.position.set(0, 0.1, 15); cam.lookAt(0, -0.2, 0); cam.fov = 21; cam.updateProjectionMatrix(); r.render(scene, cam);
  list.forEach((a) => scene.remove(a.root));
};
(window as any).portrait = (kind: number, face: Face, size = 1) => {
  const a = new Actor(kind, 0); a.act(face === 'radost' ? 'sly' : face === 'smutek' ? 'lose' : 'idle', 0); a.move(1, 9, [0, 0, face === 'smutek' ? 0.1 : -0.02, 0.1, face === 'smutek' ? 0.07 : -0.03, 0, 0.12, 0, 0, 0.12, 0, 0, 0]); a.face(face); scene.add(a.root);
  r.setSize(200 * size, 248 * size); cam.aspect = 100 / 124; cam.fov = 15.8; const hats: Record<number, number> = { 5: 0.12, 6: 0.02 };
  cam.position.set(0, 1.5 + (hats[kind] ?? 0), 5.1 + (kind === 5 ? 0.6 : 0)); cam.lookAt(0, 1.46 + (hats[kind] ?? 0), 0); cam.updateProjectionMatrix(); r.setClearColor(0, 0); r.render(scene, cam);
  scene.remove(a.root);
  return r.domElement.toDataURL('image/webp', 0.86);
};
document.title = 'ready';
