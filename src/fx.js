// Particles, debris, shock rings, floating words and beams. Everything is pooled.
import * as THREE from 'three';
import { G, scene, V, rand, clamp, groundAt, tween } from './engine.js';
import { label } from './assets.js';

const N = 1400,
  P = [];
const geo = new THREE.BufferGeometry();
const pos = new Float32Array(N * 3),
  col = new Float32Array(N * 3),
  siz = new Float32Array(N),
  alp = new Float32Array(N);
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
geo.setAttribute('size', new THREE.BufferAttribute(siz, 1));
geo.setAttribute('alpha', new THREE.BufferAttribute(alp, 1));
const mat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexColors: true,
  uniforms: { h: { value: 700 } },
  vertexShader:
    'attribute float size,alpha;varying vec3 c;varying float a;uniform float h;void main(){c=color;a=alpha;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=size*h/-m.z;gl_Position=projectionMatrix*m;}',
  fragmentShader:
    'varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c,a*smoothstep(.5,.28,d));\n#include <colorspace_fragment>\n}',
});
const pts = new THREE.Points(geo, mat);
pts.frustumCulled = false;
pts.renderOrder = 5;
scene.add(pts);
for (let i = 0; i < N; i++) P.push({ life: 0 });
let head = 0;
const C = new THREE.Color();
export function puff(
  p,
  { n = 10, color = 0xffffff, speed = 3, up = 2, size = 0.3, life = 0.6, grav = 4, spread = 0.2, drag = 2 } = {},
) {
  const cols = [].concat(color);
  for (let k = 0; k < n; k++) {
    const i = head;
    head = (head + 1) % N;
    const q = P[i],
      a = rand(6.28),
      e = rand(speed);
    q.x = p.x + rand(-spread, spread);
    q.y = p.y + rand(-spread, spread);
    q.z = p.z + rand(-spread, spread);
    q.vx = Math.cos(a) * e;
    q.vz = Math.sin(a) * e;
    q.vy = rand(up * 0.3, up);
    q.g = grav;
    q.drag = drag;
    q.life = q.max = life * rand(0.6, 1.2);
    q.s = size * rand(0.6, 1.3);
    C.set(cols[k % cols.length]);
    q.r = C.r;
    q.gg = C.g;
    q.b = C.b;
  }
}
// debris cubes / confetti
const DN = 260,
  D = [];
const dm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), DN);
dm.frustumCulled = false;
dm.castShadow = false;
scene.add(dm);
for (let i = 0; i < DN; i++) {
  D.push({ life: 0, p: V(), v: V(), r: new THREE.Euler(), w: V(), s: V() });
  dm.setColorAt(i, C.set(0xffffff));
  dm.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
}
let dh = 0;
export function debris(
  p,
  { n = 14, color = 0x9b8f9e, speed = 7, up = 9, size = 0.45, life = 2.2, flat = false, grav = 24, spread = 0.8 } = {},
) {
  const cols = [].concat(color);
  for (let k = 0; k < n; k++) {
    const i = dh;
    dh = (dh + 1) % DN;
    const d = D[i],
      a = rand(6.28),
      e = rand(0.3, 1) * speed;
    d.p.set(p.x + rand(-spread, spread), p.y + rand(0, spread), p.z + rand(-spread, spread));
    d.v.set(Math.cos(a) * e, rand(0.4, 1) * up, Math.sin(a) * e);
    d.r.set(rand(6), rand(6), rand(6));
    d.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
    const s = size * rand(0.5, 1.2);
    d.s.set(s, flat ? s * 0.12 : s, s * rand(0.6, 1));
    d.life = d.max = life * rand(0.7, 1.2);
    d.g = grav;
    d.flat = flat;
    dm.setColorAt(i, C.set(cols[k % cols.length]));
  }
  dm.instanceColor.needsUpdate = true;
}
export const confetti = p =>
  debris(p, {
    n: 70,
    color: [0xffb52e, 0xff5d4a, 0x2ec4a6, 0x5b8cff, 0xfff3da],
    speed: 9,
    up: 15,
    size: 0.32,
    flat: true,
    life: 4,
    grav: 7,
  });

const rings = [];
export function ring(p, { color = 0xffffff, r = 4, dur = 0.5, y = 0.08 } = {}) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1, 40),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(p.x, p.y + y, p.z);
  scene.add(m);
  rings.push({ m, t: 0, r, dur });
}
const words = [];
export function say(p, text, { color = '#fff', size = 1.1, dur = 1.1, rise = 2.2, stroke = '#2a1a2e' } = {}) {
  const s = label(text, {
    size,
    color,
    stroke,
    top: true,
    parent: scene,
    w: Math.max(256, Math.min(1024, text.length * 46)),
    h: 110,
  });
  s.position.copy(p);
  words.push({ s, t: 0, dur, rise, w: s.scale.x, h: s.scale.y });
}
export function trail(obj, color, size = 0.35) {
  puff(obj.position || obj, { n: 2, color, speed: 0.4, up: 0.4, size, life: 0.45, grav: 0, spread: 0.12 });
}
export function beam(a, b, color, dur = 0.35, w = 0.09) {
  const d = b.clone().sub(a),
    m = new THREE.Mesh(
      new THREE.CylinderGeometry(w, w, d.length(), 6),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  m.userData.own = true;
  G.root.add(m);
  tween(dur, k => {
    m.material.opacity = 1 - k;
    m.scale.x = m.scale.z = 1 - k * 0.8;
  }).then(() => {
    m.removeFromParent();
    m.geometry.dispose();
    m.material.dispose();
  });
}
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  S = V();
export function updateFx(dt) {
  mat.uniforms.h.value = innerHeight * 0.9;
  for (let i = 0; i < N; i++) {
    const q = P[i];
    if (q.life <= 0) {
      alp[i] = 0;
      siz[i] = 0;
      continue;
    }
    q.life -= dt;
    const d = Math.exp(-q.drag * dt);
    q.vx *= d;
    q.vz *= d;
    q.vy -= q.g * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.z += q.vz * dt;
    const k = clamp(q.life / q.max, 0, 1);
    pos[i * 3] = q.x;
    pos[i * 3 + 1] = q.y;
    pos[i * 3 + 2] = q.z;
    col[i * 3] = q.r;
    col[i * 3 + 1] = q.gg;
    col[i * 3 + 2] = q.b;
    siz[i] = q.s * (0.4 + 0.6 * k);
    alp[i] = k;
  }
  for (const k of ['position', 'color', 'size', 'alpha']) geo.attributes[k].needsUpdate = true;
  for (let i = 0; i < DN; i++) {
    const d = D[i];
    if (d.life <= 0) {
      if (d.live) {
        d.live = false;
        dm.setMatrixAt(i, M.makeScale(0, 0, 0));
      }
      continue;
    }
    d.live = true;
    d.life -= dt;
    d.v.y -= d.g * dt;
    if (d.flat) {
      d.v.multiplyScalar(Math.exp(-1.3 * dt));
      d.v.x += Math.sin(G.t * 5 + i) * dt * 3;
    }
    const oy = d.p.y;
    d.p.addScaledVector(d.v, dt);
    if (d.v.y < 0) {
      const g = groundAt(d.p.x, d.p.z, oy, 0).y;
      if (d.p.y < g + d.s.y / 2 && oy >= g - 0.1) {
        d.p.y = g + d.s.y / 2;
        d.v.y *= d.flat ? 0 : -0.42;
        d.v.x *= 0.7;
        d.v.z *= 0.7;
        d.w.multiplyScalar(0.6);
      }
    }
    d.r.x += d.w.x * dt;
    d.r.y += d.w.y * dt;
    d.r.z += d.w.z * dt;
    const k = clamp(d.life * 2.5, 0, 1);
    dm.setMatrixAt(i, M.compose(d.p, Q.setFromEuler(d.r), S.copy(d.s).multiplyScalar(k)));
  }
  dm.instanceMatrix.needsUpdate = true;
  for (let i = rings.length; i--;) {
    const r = rings[i];
    r.t += dt;
    const k = r.t / r.dur;
    if (k >= 1) {
      scene.remove(r.m);
      r.m.geometry.dispose();
      r.m.material.dispose();
      rings.splice(i, 1);
      continue;
    }
    r.m.scale.setScalar(0.3 + r.r * (1 - (1 - k) ** 3));
    r.m.material.opacity = 1 - k;
  }
  for (let i = words.length; i--;) {
    const w = words[i];
    w.t += dt;
    const k = w.t / w.dur;
    if (k >= 1) {
      scene.remove(w.s);
      w.s.material.map.dispose();
      w.s.material.dispose();
      words.splice(i, 1);
      continue;
    }
    w.s.position.y += w.rise * dt * (1 - k);
    const p = k < 0.15 ? 0.5 + (k / 0.15) * 0.65 : 1.15 - Math.min(0.15, k - 0.15);
    w.s.scale.set(w.w * p, w.h * p, 1);
    w.s.material.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
  }
}
