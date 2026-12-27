// Core: renderer, input, sky, camera, static props, simple physics and the main loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export const G = {
  t: 0,
  dt: 0,
  scale: 1,
  hitstop: 0,
  paused: true,
  mode: null,
  player: null,
  colliders: [],
  updaters: new Set(),
  quality: 2,
  root: null,
  trash: [],
};

const canvas = document.getElementById('view');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 600);

// ---------- light + sky ----------
export const hemi = new THREE.HemisphereLight(0xffffff, 0x554466, 1.4);
export const sun = new THREE.DirectionalLight(0xffffff, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(hemi, sun, sun.target);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {
    top: { value: new THREE.Color() },
    mid: { value: new THREE.Color() },
    bot: { value: new THREE.Color() },
    sunDir: { value: V(0, 1, 0) },
    sunCol: { value: new THREE.Color() },
    stars: { value: 0 },
    t: { value: 0 },
  },
  vertexShader:
    'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 top,mid,bot,sunDir,sunCol;uniform float stars,t;
  float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
  void main(){vec3 n=normalize(d);float y=n.y;
  vec3 c=y>0.?mix(mid,top,pow(clamp(y*1.3,0.,1.),.65)):mix(mid,bot,clamp(-y*2.6,0.,1.));
  float s=max(dot(n,normalize(sunDir)),0.);c+=sunCol*(pow(s,420.)*2.2+pow(s,14.)*.32+pow(s,3.)*.1);
  if(stars>0.&&y>0.){vec3 q=floor(n*150.);float r=h(q);if(r>.9965){float w=length(fract(n*150.)-.5);c+=stars*smoothstep(.42,.0,w)*(.55+.45*sin(t*2.+r*900.));}}
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), skyMat);
sky.renderOrder = -10;
sky.frustumCulled = false;
scene.add(sky);
scene.fog = new THREE.Fog(0xffffff, 40, 160);
const sunOff = V(20, 40, 15);
export function setSky(o) {
  const u = skyMat.uniforms;
  u.top.value.set(o.top);
  u.mid.value.set(o.mid);
  u.bot.value.set(o.bot);
  sunOff
    .set(...o.sun)
    .normalize()
    .multiplyScalar(60);
  u.sunDir.value.copy(sunOff);
  u.sunCol.value.set(o.sunCol);
  u.stars.value = o.stars || 0;
  sun.color.set(o.sunCol);
  sun.intensity = o.sunI ?? 2.6;
  hemi.color.set(o.hemiTop || o.top);
  hemi.groundColor.set(o.hemiBot || o.bot);
  hemi.intensity = o.hemiI ?? 1.4;
  scene.fog.color.set(o.fog || o.mid);
  scene.fog.near = o.near ?? 40;
  scene.fog.far = o.far ?? 170;
  renderer.toneMappingExposure = o.exp ?? 1;
}

// ---------- quality ----------
export let cam = {};
let composer, bloom;
export function setQuality(q) {
  G.quality = clamp(q, 0, 2);
  const pr = [0.8, 1, Math.min(devicePixelRatio, 1.6)][G.quality];
  renderer.setPixelRatio(pr);
  sun.castShadow = G.quality > 0;
  if (G.quality === 2 && !composer) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 0.92);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  if (composer) composer.setPixelRatio(pr);
  resize();
}
function resize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h, false);
  if (composer) {
    composer.setSize(w, h);
    bloom.setSize(w / 2, h / 2);
  }
  camera.aspect = w / h;
  cam.offSet = -1;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- input ----------
const MAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'jump',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyE: 'use',
  Enter: 'use',
  KeyF: 'attack',
  KeyJ: 'attack',
  KeyC: 'code',
  KeyM: 'mute',
  KeyN: 'music',
  KeyV: 'view',
  KeyI: 'bag',
  Tab: 'bag',
  Digit1: 'n1',
  Digit2: 'n2',
  Digit3: 'n3',
  Digit4: 'n4',
  Digit5: 'n5',
  Digit6: 'n6',
  KeyQ: 'camL',
  KeyR: 'camR',
  Escape: 'menu',
  KeyP: 'menu',
};
export const input = {
  down: {},
  hits: {},
  mx: 0,
  my: 0,
  lastMouse: -9,
  lockWorks: true,
  hit(k) {
    if (this.hits[k]) {
      this.hits[k] = false;
      return true;
    }
    return false;
  },
};
addEventListener('keydown', e => {
  const k = MAP[e.code];
  if (!k || e.metaKey || e.ctrlKey) return;
  if (e.target.matches?.('textarea,input') && e.code !== 'Escape') return; // typing
  if (!G.paused || k === 'menu') e.preventDefault();
  if (!e.repeat) input.hits[k] = true;
  input.down[k] = true;
});
addEventListener('keyup', e => {
  const k = MAP[e.code];
  if (k) input.down[k] = false;
});
addEventListener('blur', () => {
  input.down = {};
});
let dragging = false;
canvas.addEventListener('mousedown', e => {
  if (G.paused) return;
  const locked = document.pointerLockElement === canvas;
  if (!locked && input.lockWorks && G.wantLock && !G.mode?.noLock) {
    lock();
    if (G.t - (G.unpausedAt || 0) > 0.3 && !G.lockedOnce) return;
  }
  if (e.button === 0) input.hits.attack = true;
  else input.hits.use = true;
  dragging = true;
});
addEventListener('mouseup', () => {
  dragging = false;
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (G.paused) return;
  const locked = document.pointerLockElement === canvas;
  if (locked || dragging || !input.lockWorks) {
    input.mx += e.movementX;
    input.my += e.movementY;
    input.lastMouse = G.t;
  }
});
canvas.addEventListener(
  'wheel',
  e => {
    cam.dist = clamp(cam.dist + e.deltaY * 0.008, 6, 17);
  },
  { passive: true },
);
export function lock() {
  if (G.mode?.noLock || !input.lockWorks || !canvas.requestPointerLock) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch)
      p.catch(() => {
        if (!G.lockedOnce) input.lockWorks = false;
      });
  } catch {
    input.lockWorks = false;
  }
}
export function unlock() {
  if (document.pointerLockElement) document.exitPointerLock();
}
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) {
    G.lockedOnce = true;
    if (G.paused) document.exitPointerLock(); // the lock can arrive after a menu has opened
  } else if (!G.paused && G.wantLock && G.onLostLock) G.onLostLock();
});
document.addEventListener('pointerlockerror', () => {
  if (!G.lockedOnce) input.lockWorks = false;
});

// ---------- camera ----------
cam = {
  yaw: 0,
  pitch: 0.42,
  dist: 11,
  look: V(),
  pos: V(),
  shake: 0,
  kind: 'orbit',
  side: null,
  cine: null,
  height: 1.7,
  fov: 58,
};
export const shake = a => {
  cam.shake = Math.min(1.2, cam.shake + a);
};
export function cine(pos, look, dur, hold = 0) {
  cam.cine = { from: camera.position.clone(), lf: cam.look.clone(), pos, look, t: 0, dur, hold };
  return wait(dur + hold);
}
export function endCine() {
  cam.cine = null;
}
const tmp = V(),
  tmp2 = V();
function camBlocked(q) {
  for (const c of G.colliders) {
    if (!c.on || c.floor || c.nocam || q.y < c.y || q.y > c.y + c.h) continue;
    if (c.k === 'o') {
      const l = local(c, q.x, q.z);
      if (Math.abs(l[0]) < c.w + 0.25 && Math.abs(l[1]) < c.d + 0.25) return true;
      continue;
    }
    if (
      c.k === 'c'
        ? (q.x - c.x) ** 2 + (q.z - c.z) ** 2 < (c.r + 0.25) ** 2
        : Math.abs(q.x - c.x) < c.w + 0.25 && Math.abs(q.z - c.z) < c.d + 0.25
    )
      return true;
  }
  return !!G.mode?.camBlocked?.(q);
}
function updateCamera(dt) {
  const p = G.player;
  if (input.down.camL && !G.mode?.fullCode) input.mx -= 700 * dt;
  if (input.down.camR) input.mx += 700 * dt;
  cam.yaw -= input.mx * 0.0026;
  cam.pitch = clamp(cam.pitch + input.my * 0.0021, -0.12, 1.25);
  input.mx = input.my = 0;
  if (cam.cine) {
    const c = cam.cine;
    c.t += dt;
    const k = clamp(c.t / c.dur, 0, 1),
      e = k * k * (3 - 2 * k);
    camera.position.lerpVectors(c.from, c.pos, e);
    cam.look.lerpVectors(c.lf, c.look, e);
  } else if (cam.kind === 'side' && p) {
    tmp.copy(p.pos).add(cam.side.offset);
    tmp.x += clamp(p.vel.x * 0.35, -3, 5);
    tmp.y = cam.side.y === undefined ? tmp.y : lerp(cam.side.y, tmp.y, 0.55);
    camera.position.x = damp(camera.position.x, tmp.x, 5, dt);
    camera.position.y = damp(camera.position.y, tmp.y, 4, dt);
    camera.position.z = damp(camera.position.z, tmp.z, 4, dt);
    tmp2.set(camera.position.x + (cam.side.lead ?? 1.5), camera.position.y - cam.side.offset.y + 1.8, p.pos.z);
    cam.look.lerp(tmp2, 1 - Math.exp(-9 * dt));
  } else if (p) {
    if (G.t - input.lastMouse > 1.6 && p.speed > 3) {
      const back = p.heading + Math.PI;
      const d = angDiff(cam.yaw, back);
      if (Math.abs(d) < 2.4) cam.yaw += d * dt * 0.7;
    }
    tmp.set(p.pos.x, damp(cam.look.y - cam.height, p.pos.y, 7, dt) + cam.height, p.pos.z);
    cam.look.x = damp(cam.look.x, tmp.x, 14, dt);
    cam.look.z = damp(cam.look.z, tmp.z, 14, dt);
    cam.look.y = tmp.y;
    const c = Math.cos(cam.pitch);
    camera.position.set(
      cam.look.x + Math.sin(cam.yaw) * c * cam.dist,
      cam.look.y + Math.sin(cam.pitch) * cam.dist,
      cam.look.z + Math.cos(cam.yaw) * c * cam.dist,
    );
    if (G.mode && G.mode.clampCamera) G.mode.clampCamera(camera.position);
    let free = 1; // walk from the hero to the camera and stop before the first wall
    for (let k = 0.24; k <= 1; k += 0.05) {
      tmp2.lerpVectors(cam.look, camera.position, k);
      if (camBlocked(tmp2)) {
        free = k - 0.05;
        break;
      }
    }
    cam.free = damp(cam.free ?? 1, free, free < (cam.free ?? 1) ? 22 : 3.5, dt);
    camera.position.lerpVectors(cam.look, camera.position, cam.free);
    const floor = groundAt(camera.position.x, camera.position.z, cam.look.y, 0).y;
    camera.position.y = Math.max(camera.position.y, floor + 0.45);
  }
  camera.lookAt(cam.look);
  const off =
    G.mode?.shift && innerWidth > 1000
      ? innerWidth * G.mode.shift
      : G.panelOpen?.() && !cam.cine && innerWidth > 760
        ? innerWidth * 0.13
        : 0;
  cam.off = damp(cam.off || 0, off, 5, dt); // keep the hero clear of the code panel
  if (Math.abs(cam.off - (cam.offSet ?? -1)) > 0.5) {
    cam.offSet = cam.off;
    if (cam.off < 1) camera.clearViewOffset();
    else camera.setViewOffset(innerWidth, innerHeight, cam.off, 0, innerWidth, innerHeight);
  }
  if (cam.shake > 0.001) {
    const s = cam.shake * cam.shake * 0.55;
    camera.position.x += rand(-s, s);
    camera.position.y += rand(-s, s);
    camera.rotation.z += rand(-s, s) * 0.06;
    cam.shake = Math.max(0, cam.shake - dt * 2.2);
  }
  const f = cam.fov + (p && p.dashT > 0 ? 7 : 0);
  if (Math.abs(camera.fov - f) > 0.05) {
    camera.fov = damp(camera.fov, f, 9, dt);
    camera.updateProjectionMatrix();
  }
}

// ---------- timers (game time, so they stop when paused) ----------
const timers = new Set();
export const wait = s => new Promise(r => timers.add({ at: G.t + s, r }));
export function clearTimers() {
  timers.clear();
}
export function tween(dur, fn, ease = k => k * k * (3 - 2 * k)) {
  return new Promise(res => {
    let t = 0;
    const u = dt => {
      t += dt;
      const k = clamp(t / dur, 0, 1);
      fn(ease(k), k);
      if (k >= 1) {
        G.updaters.delete(u);
        res();
      }
    };
    G.updaters.add(u);
  });
}
export const back = k => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);

// ---------- simple physics: boxes and cylinders ----------
export const addBox = (x, y, z, w, h, d, extra) => {
  const c = { k: 'b', x, y, z, w: w / 2, h, d: d / 2, on: true, ...extra };
  G.colliders.push(c);
  return c;
}; // y = bottom
export const addCyl = (x, y, z, r, h, extra) => {
  const c = { k: 'c', x, y, z, r, h, on: true, ...extra };
  G.colliders.push(c);
  return c;
};
// A box turned by an angle, for houses that do not line up with the axes.
export const addTurned = (x, y, z, w, h, d, ry, extra) => {
  const c = { k: 'o', x, y, z, w: w / 2, h, d: d / 2, cs: Math.cos(ry), sn: Math.sin(ry), on: true, ...extra };
  G.colliders.push(c);
  return c;
};
function local(c, x, z) {
  const dx = x - c.x,
    dz = z - c.z;
  return [dx * c.cs - dz * c.sn, dx * c.sn + dz * c.cs];
}
export function groundAt(x, z, y, r = 0.25) {
  let g = -Infinity,
    hit = null;
  for (const c of G.colliders) {
    if (!c.on) continue;
    const top = c.k === 'h' ? c.at(x, z) : c.y + c.h;
    if ((c.k !== 'h' && top > y + 0.55) || top <= g) continue;
    const o = c.k === 'o' && local(c, x, z);
    const inside = o
      ? Math.abs(o[0]) < c.w + r && Math.abs(o[1]) < c.d + r
      : c.k === 'f'
        ? c.fn(x, z, r)
        : c.k === 'h'
          ? true
          : c.k === 'b'
            ? Math.abs(x - c.x) < c.w + r && Math.abs(z - c.z) < c.d + r
            : (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2;
    if (inside) {
      g = top;
      hit = c;
    }
  }
  return { y: g, c: hit };
}
export function pushOut(p, r, h) {
  for (const c of G.colliders) {
    if (!c.on || c.floor) continue;
    if (p.y + 0.5 > c.y + c.h || p.y + h < c.y) continue;
    if (c.k === 'c') {
      const dx = p.x - c.x,
        dz = p.z - c.z,
        d = Math.hypot(dx, dz),
        m = c.r + r;
      if (d < m && d > 1e-4) {
        p.x = c.x + (dx / d) * m;
        p.z = c.z + (dz / d) * m;
      }
    } else if (c.k === 'o') {
      const l = local(c, p.x, p.z),
        ox = c.w + r - Math.abs(l[0]),
        oz = c.d + r - Math.abs(l[1]);
      if (ox > 0 && oz > 0) {
        const a = ox < oz ? Math.sign(l[0]) * ox : 0,
          b = ox < oz ? 0 : Math.sign(l[1]) * oz;
        p.x += a * c.cs + b * c.sn;
        p.z += -a * c.sn + b * c.cs;
      }
    } else {
      const dx = p.x - c.x,
        dz = p.z - c.z,
        ox = c.w + r - Math.abs(dx),
        oz = c.d + r - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        if (ox < oz) p.x += Math.sign(dx) * ox;
        else p.z += Math.sign(dz) * oz;
      }
    }
  }
}

// ---------- level root ----------
export function freshRoot() {
  if (G.root) {
    scene.remove(G.root);
    G.root.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.isSkinnedMesh) o.skeleton.dispose();
      if (o.isSprite || !o.geometry) return;
      if (!o.geometry.userData.shared) o.geometry.dispose();
      if (o.userData.own) o.material?.dispose();
    });
  }
  for (const t of G.trash.splice(0)) t.dispose();
  G.root = new THREE.Group();
  scene.add(G.root);
  G.colliders.length = 0;
  G.updaters.clear();
  timers.clear();
  cam.cine = null;
  cam.kind = 'orbit';
  cam.fov = 58;
  cam.dist = 11;
  cam.pitch = 0.42;
  cam.free = 1;
  return G.root;
}

// ---------- loop ----------
let last = 0,
  slow = 0;
export const perf = { fps: 60, auto: true, rest: 5 }; // rest: seconds to ignore after a world loads
export function frame(now) {
  const raw = Math.min(0.1, (now - last) / 1000 || 0.016);
  last = now;
  perf.fps = lerp(perf.fps, 1 / Math.max(raw, 0.001), 0.05);
  if (perf.rest > 0) perf.rest -= raw;
  else if (perf.auto && !G.paused && document.visibilityState === 'visible') {
    // drop quality by itself on slow machines
    slow = perf.fps < 40 ? slow + raw : 0;
    if (slow > 4 && G.quality > 0) {
      setQuality(G.quality - 1);
      slow = 0;
      perf.fps = 60;
      perf.rest = 4;
    }
  }
  step(raw);
  render();
}
export function step(raw) {
  let dt = Math.min(raw, 0.05);
  if (G.hitstop > 0) {
    G.hitstop -= dt;
    dt *= 0.05;
  }
  dt *= G.scale;
  if (!G.paused) {
    G.dt = dt;
    G.t += dt;
    skyMat.uniforms.t.value = G.t;
    for (const x of [...timers])
      if (G.t >= x.at) {
        timers.delete(x);
        x.r();
      }
    if (G.player) G.player.update(dt);
    if (G.mode) G.mode.update(dt);
    for (const u of [...G.updaters]) u(dt);
    updateCamera(dt);
  } else {
    input.mx = input.my = 0;
    if (G.mode?.attract) {
      G.dt = dt;
      G.t += dt;
      skyMat.uniforms.t.value = G.t;
      G.mode.update(dt);
      for (const u of [...G.updaters]) u(dt);
    }
  }
  if (!G.paused) input.hits = {};
  sky.position.copy(camera.position);
  const f = G.shadowFocus || (G.player ? G.player.pos : cam.look);
  sun.target.position.copy(f);
  sun.position.copy(f).add(sunOff);
}
export function render() {
  if (G.quality === 2 && composer) composer.render();
  else renderer.render(scene, camera);
}
