import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** Měkké odrazy okolí, díky kterým plast a kov vypadají jako plast a kov. */
export function surroundings(r: T.WebGLRenderer): T.Texture {
  const gen = new T.PMREMGenerator(r), room = new RoomEnvironment();
  const env = gen.fromScene(room, 0.04).texture;
  gen.dispose();
  return env;
}
export function setup(r: T.WebGLRenderer) {
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.12;
}
