// The shape of the Lantern Isles: heights, colours, paths and the sea.
import * as THREE from 'three';
import { G, clamp, lerp } from '../engine.js';

export const ss = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = ss(0, 1, x - i),
    v = ss(0, 1, y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1;
}

// Places other files need to agree on.
export const AT = {
  village: [0, 14],
  castle: [-36, -40],
  mountain: [48, -50],
  cave: [31, -22],
  lighthouse: [-74, 14],
  crypt: [52, 14],
  pond: [-36, 46],
  dock: [8, 80],
  temple: [44, 114],
  dragon: [-58, 166],
  forest: [2, -48],
};
const ISLETS = [
  [96, 130, 3, 9],
  [-4, 138, 2.6, 8],
  [-104, 96, 3.4, 9],
  [70, 176, 4.5, 10],
];
export const PATHS = [
  [AT.village, [-9, 0], [-21, -14], [-31, -26], [-36, -36]],
  [AT.village, [14, 17], [32, 20], [50, 20]],
  [
    [6, 6],
    [17, -6],
    [29, -19],
  ],
  [
    [4, 8],
    [5, -6],
    [6, -20],
    [4, -34],
    [8, -48],
    [16, -61],
  ], // into the forest, to the clearing with the flat rock
  [
    [8, -48],
    [0, -55],
    [-9, -60],
  ], // and to the Mushroom King
  [AT.village, [3, 30], [6, 52], [8, 76]],
  [AT.village, [-16, 13], [-32, 10], [-46, 10], [-68, 14]],
];
const segDist = (x, z, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};
export function pathDist(x, z) {
  let d = 99;
  for (const p of PATHS) for (let i = 1; i < p.length; i++) d = Math.min(d, segDist(x, z, p[i - 1], p[i]));
  return d;
}
const to = (p, x, z) => Math.hypot(x - p[0], z - p[1]);

function raw(x, z) {
  const a = Math.atan2(z, x),
    wob = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.045 * Math.sin(a * 7 + 2),
    d = Math.hypot(x / 1.1, z) / wob;
  let h = lerp(3.2, -11, ss(68, 104, d));
  h += (noise(x * 0.045, z * 0.045) * 1.5 + noise(x * 0.13, z * 0.13) * 0.45) * (1 - ss(60, 78, d));
  h += 10 * (1 - ss(14, 40, to(AT.castle, x, z)));
  const m = to(AT.mountain, x, z);
  h += (25 + noise(x * 0.12, z * 0.12) * 3.5) * (1 - ss(3, 29, m));
  h += 9 * (1 - ss(8, 17, to(AT.lighthouse, x, z)));
  const level = (p, r, fall, y) => {
    h = lerp(y, h, ss(r, r + fall, to(p, x, z)));
  };
  level(AT.castle, 13, 9, 13.2);
  level(AT.village, 27, 10, 3.2);
  level(AT.crypt, 13, 8, 3.4);
  level(AT.cave, 5, 5, 3.6);
  level(AT.pond, 12, 9, 0.9);
  level(AT.pond, 3, 9, -3.4);
  level(AT.lighthouse, 7, 4, 12.2);
  // the ramp up to the lighthouse
  const t = clamp((-x - 45) / 22, 0, 1),
    side = segDist(x, z, [-45, 10], [-67, 14]);
  h = lerp(lerp(3.2, 12.2, t), h, ss(2.8, 6.5, side));
  // the sea floor around the temple, and the other islands
  h = lerp(-13, h, ss(13, 30, to(AT.temple, x, z)));
  const g = to(AT.dragon, x, z);
  h = Math.max(h, lerp(4.2, -13, ss(15, 38, g)) + noise(x * 0.16, z * 0.16) * 0.8 * (1 - ss(20, 30, g)));
  for (const [ix, iz, y, r] of ISLETS) h = Math.max(h, lerp(y, -13, ss(r * 0.45, r * 2.3, Math.hypot(x - ix, z - iz))));
  return Math.max(h, -13);
}

const X0 = -134,
  Z0 = -110,
  CELL = 2,
  NX = 135,
  NZ = 162,
  H = new Float32Array(NX * NZ);
let ready = false;
function fill() {
  if (ready) return;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = raw(X0 + i * CELL, Z0 + j * CELL);
  ready = true;
}
// Height of the ground, exactly as drawn (two triangles per cell).
export function heightAt(x, z) {
  const u = (x - X0) / CELL,
    v = (z - Z0) / CELL,
    i = Math.floor(u),
    j = Math.floor(v);
  if (i < 0 || j < 0 || i >= NX - 1 || j >= NZ - 1) return -13;
  const a = u - i,
    b = v - j,
    k = j * NX + i,
    h00 = H[k],
    h10 = H[k + 1],
    h01 = H[k + NX],
    h11 = H[k + NX + 1];
  return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
export const slopeAt = (x, z) =>
  Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2;

export function buildTerrain(parent) {
  fill();
  const g = new THREE.BufferGeometry(),
    pos = new Float32Array(NX * NZ * 3),
    col = new Float32Array(NX * NZ * 3),
    idx = [];
  const C = {
    grass: new THREE.Color('#7fb552'),
    grass2: new THREE.Color('#6aa347'),
    wood: new THREE.Color('#5a8f42'),
    dry: new THREE.Color('#b99a55'),
    sand: new THREE.Color('#ead29a'),
    deep: new THREE.Color('#5f8f8a'),
    rock: new THREE.Color('#8d8791'),
    snow: new THREE.Color('#f4f3f6'),
    path: new THREE.Color('#c9a877'),
    ash: new THREE.Color('#7b6a66'),
  };
  const c = new THREE.Color();
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const k = j * NX + i,
        x = X0 + i * CELL,
        z = Z0 + j * CELL,
        h = H[k],
        s = slopeAt(x, z);
      pos.set([x, h, z], k * 3);
      c.copy(C.grass).lerp(C.grass2, noise(x * 0.09, z * 0.09) * 0.5 + 0.5);
      c.lerp(C.wood, 1 - ss(20, 36, to(AT.forest, x, z)));
      c.lerp(C.dry, 1 - ss(13, 24, to(AT.crypt, x, z)));
      c.lerp(C.ash, 1 - ss(12, 26, to(AT.dragon, x, z)));
      c.lerp(C.sand, 1 - ss(0.7, 1.7, h));
      c.lerp(C.deep, ss(-1, -9, h));
      if (h > 0.8) c.lerp(C.path, (1 - ss(1.3, 2.8, pathDist(x, z))) * 0.9);
      c.lerp(C.rock, ss(0.75, 1.15, s) * (h > -1 ? 1 : 0.4));
      c.lerp(C.snow, ss(19, 23, h));
      col.set([c.r, c.g, c.b], k * 3);
      if (i < NX - 1 && j < NZ - 1) idx.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1);
    }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  m.receiveShadow = true;
  m.userData.own = true;
  parent.add(m);
  G.colliders.push({ k: 'h', on: true, floor: true, y: 0, h: 0, at: heightAt });
  return m;
}

export function buildSea(parent) {
  const data = new Uint8Array(NX * NZ * 4);
  for (let k = 0; k < NX * NZ; k++) data[k * 4] = clamp(((H[k] + 13) / 16) * 255, 0, 255);
  const depth = new THREE.DataTexture(data, NX, NZ);
  depth.magFilter = depth.minFilter = THREE.LinearFilter;
  depth.needsUpdate = true;
  G.trash.push(depth);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      t: { value: 0 },
      depth: { value: depth },
      light: { value: 1 },
      box: { value: new THREE.Vector4(X0, Z0, (NX - 1) * CELL, (NZ - 1) * CELL) },
    },
    vertexShader: `#include <fog_pars_vertex>
      varying vec2 w;uniform float t;
      void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xz;q.y+=sin(q.x*.16+t)*.09+sin(q.z*.21+t*1.3)*.08;vec4 mvPosition=viewMatrix*q;gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `#include <fog_pars_fragment>
      varying vec2 w;uniform float t,light;uniform sampler2D depth;uniform vec4 box;
      vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
      float cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g);o=.5+.42*sin(t+6.28*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
      void main(){
        vec2 u=(w-box.xy)/box.zw;float inside=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);
        float d=mix(13.,13.-texture2D(depth,(u*vec2(${NX - 1}.,${NZ - 1}.)+.5)/vec2(${NX}.,${NZ}.)).r*16.,inside);
        vec3 c=mix(vec3(.30,.78,.78),vec3(.07,.32,.52),smoothstep(0.,7.,d));
        float e=cell(w*.24);c+=(1.-smoothstep(0.,.09,e))*.13;
        float foam=smoothstep(.75,.15,d+sin(t*1.6+w.x*.3+w.y*.25)*.18);c=mix(c,vec3(1.),foam*.8);
        gl_FragColor=vec4(c*light,mix(.55,.9,smoothstep(0.,5.,d))+foam*.3);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 90, 90), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0, 40);
  m.renderOrder = 2;
  m.userData.own = true;
  parent.add(m);
  return m;
}
