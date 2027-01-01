// Loads the KayKit packs, builds animated characters, instanced props, text labels and 3D letters.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { G, clamp } from './engine.js';

self.createImageBitmap = undefined; // decode textures through <img>, which sandboxed pages allow

export const A = { props: {}, chars: {}, clips: {}, sets: {}, font: null };
const CH = ['knight', 'barbarian', 'mage', 'rogue_hooded', 'rogue', 'skeleton', 'skeleton_mage', 'skeleton_warrior'];

export async function loadAll(onProgress) {
  const loader = new GLTFLoader();
  let done = 0;
  const total = CH.length + 3;
  const tick = x => {
    onProgress(++done / total);
    return x;
  };
  const [dun, nat, font, ...chars] = await Promise.all([
    loader.loadAsync('assets/dungeon.glb').then(tick),
    loader.loadAsync('assets/nature.glb').then(tick),
    new FontLoader().loadAsync('assets/font.json').then(tick),
    ...CH.map(c => loader.loadAsync(`assets/${c}.glb`).then(tick)),
  ]);
  const lambert = new Map(); // flat-coloured art does not need physically based shading, and this is much cheaper to draw
  const simple = m => {
    if (!lambert.has(m))
      lambert.set(
        m,
        new THREE.MeshLambertMaterial({
          map: m.map,
          color: m.color,
          emissive: m.emissive,
          emissiveIntensity: m.emissiveIntensity,
        }),
      );
    return lambert.get(m);
  };
  for (const g of [dun, nat, ...chars])
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      o.material = simple(o.material);
      o.geometry.userData.shared = true;
    });
  A.font = font;
  for (const g of [dun, nat]) {
    g.scene.updateMatrixWorld(true);
    for (const n of g.scene.children[0]?.name?.startsWith('P_') ? g.scene.children : g.scene.children[0].children) {
      const name = n.name.replace('P_', '');
      const parts = [];
      n.traverse(o => {
        if (o.isMesh) {
          parts.push({ geo: o.geometry, mat: o.material, m: o.matrixWorld.clone(), name: o.name });
        }
      });
      A.props[name] = parts;
    }
  }
  CH.forEach((c, i) => {
    const g = chars[i];
    for (const a of g.animations) A.clips[a.name] = a;
    A.chars[c] = bake(g.scene);
  });
}
// Merge a character's skinned parts into one mesh (one draw call each).
function bake(root) {
  const sk = [];
  root.traverse(o => {
    if (o.isSkinnedMesh) {
      if (o.geometry.attributes.uv) sk.push(o);
    }
  }); // the skeletons' glowing eyes stay separate
  const geo = mergeGeometries(
    sk.map(m => {
      const g = m.geometry;
      for (const k of Object.keys(g.attributes))
        if (!['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k);
      return g;
    }),
  );
  const first = sk[0];
  first.geometry = geo;
  geo.userData.shared = true;
  first.name = 'Body';
  for (const m of sk.slice(1)) m.removeFromParent();
  first.castShadow = true;
  root.traverse(o => {
    if (o.isMesh && !o.isSkinnedMesh) {
      o.castShadow = true;
    }
  });
  return root;
}

// Scenery between the camera and the hero thins out, so a tree or a wall never hides them. 0 switches it off.
export const peek = { value: 0 },
  peekUp = { value: 0 }; // how far the camera is above the hero
function seeThrough(mat) {
  if (mat.userData.peek) return mat;
  mat.userData.peek = true;
  mat.onBeforeCompile = sh => {
    sh.uniforms.peek = peek;
    sh.uniforms.peekUp = peekUp;
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float peek, peekUp;\nvoid main() {')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
      float above = dot(-vViewPosition, (viewMatrix * vec4(0., 1., 0., 0.)).xyz) + peekUp; // floors stay whole, treetops do not
      if (peek > 0. && vViewPosition.z < peek + (above > -.5 ? .4 : -1.3)) {
        float away = length(vViewPosition.xy) / vViewPosition.z * peek;
        float d = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        if (smoothstep(1.5, 3., away) < d) discard;
      }`,
      );
  };
  return mat;
}
// More models that only some worlds need.
const extra = new GLTFLoader();
export function loadGLB(url) {
  return extra.loadAsync(url);
}
const plain = m => new THREE.MeshLambertMaterial({ map: m.map, color: m.color, side: m.side });
export function addProps(gltf, single) {
  for (const l of Object.values(A.props)) for (const p of l) seeThrough(p.mat);
  gltf.scene.updateMatrixWorld(true);
  const mats = new Map(),
    root = gltf.scene.children[0]?.name?.startsWith('P_') ? gltf.scene : gltf.scene.children[0];
  const take = (n, name) => {
    const parts = [];
    n.traverse(o => {
      if (!o.isMesh) return;
      if (!mats.has(o.material)) mats.set(o.material, seeThrough(plain(o.material)));
      o.geometry.userData.shared = true;
      parts.push({ geo: o.geometry, mat: mats.get(o.material), m: o.matrixWorld.clone(), name: o.name });
    });
    A.props[name] = parts;
  };
  if (single) take(gltf.scene, single);
  else for (const n of root.children) take(n, n.name.replace('P_', ''));
}
// Animals bring their own skeleton and clips. Their flat colours move into the vertices, so each one is a single mesh.
export function addBeast(gltf, name) {
  const sk = [];
  gltf.scene.traverse(o => o.isSkinnedMesh && sk.push(o));
  const textured = sk.some(m => m.material.map);
  const geo = mergeGeometries(
    sk.map(m => {
      const g = m.geometry;
      if (!textured) {
        const c = m.material.color,
          n = g.attributes.position.count,
          a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      }
      const keep = ['position', 'normal', 'skinIndex', 'skinWeight', textured ? 'uv' : 'color'];
      for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
      if (g.index) return g;
      return g;
    }),
  );
  geo.userData.shared = true;
  const first = sk[0];
  first.material = new THREE.MeshLambertMaterial(textured ? { map: first.material.map } : { vertexColors: true });
  first.geometry = geo;
  first.name = 'Body';
  for (const m of sk.slice(1)) m.removeFromParent();
  A.chars[name] = gltf.scene;
  A.sets[name] = Object.fromEntries(gltf.animations.map(a => [a.name, a]));
}

export class Character {
  constructor(kind, { show = [], scale = 1, parent = G.root, shadow = true } = {}) {
    this.clips = A.sets[kind] || A.clips;
    this.obj = new THREE.Group();
    this.model = skClone(A.chars[kind]);
    this.obj.add(this.model);
    this.model.scale.setScalar(scale);
    this.gear = {};
    this.model.traverse(o => {
      if (o.isSkinnedMesh) o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), A.sets[kind] ? 5 : 2.6); // roomy enough for every animation
      if (o.isMesh && !o.isSkinnedMesh) {
        this.gear[o.name] = o;
        o.visible = /Hat|Helmet|Cape|Hood/.test(o.name) || show.includes(o.name);
      }
      if (o.isSkinnedMesh && o.name === 'Body') {
        this.body = o;
        o.castShadow = shadow;
      }
      if (/^handslotr$/.test(o.name)) this.hand = o;
      if (o.name === 'head') this.head = o;
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    this.acts = {};
    this.cur = null;
    this.once = 0;
    parent.add(this.obj);
  }
  act(n) {
    return (this.acts[n] ||= this.mixer.clipAction(this.clips[n]));
  }
  play(n, { fade = 0.15, speed = 1, once = false, hold = false } = {}) {
    if (!this.clips[n]) return 0;
    const a = this.act(n);
    if (this.cur === a && !once) {
      a.timeScale = speed;
      return 0;
    }
    a.reset();
    a.timeScale = speed;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    a.clampWhenFinished = true;
    a.enabled = true;
    a.setEffectiveWeight(1);
    a.play();
    if (this.cur && this.cur !== a) a.crossFadeFrom(this.cur, fade, false);
    this.cur = a;
    const d = this.clips[n].duration / speed;
    if (once) this.once = hold ? Infinity : d * 0.86;
    return d;
  }
  shot(n, o = {}) {
    return this.play(n, { once: true, fade: 0.08, ...o });
  }
  loop(n, o) {
    if (this.once > 0) return;
    this.play(n, o);
  }
  update(dt) {
    if (this.once > 0) this.once -= dt;
    this.mixer.update(dt);
  }
  tint(c, amt = 1) {
    if (!this.own) {
      this.body.material = this.body.material.clone();
      this.own = true;
    }
    this.body.material.emissive.set(c);
    this.body.material.emissiveIntensity = amt;
  }
  ghost(op) {
    if (!this.own) {
      this.body.material = this.body.material.clone();
      this.own = true;
    }
    this.body.material.transparent = true;
    this.body.material.opacity = op;
  }
  remove() {
    this.mixer.stopAllAction();
    this.model.traverse(o => o.isSkinnedMesh && o.skeleton.dispose());
    this.obj.removeFromParent();
  }
}

// Instanced static scenery: put(...) many times, then build().
export class Scatter {
  constructor(parent = G.root) {
    this.b = new Map();
    this.parent = parent;
  }
  put(name, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) {
    const parts = A.props[name];
    if (!parts) {
      console.warn('no prop', name);
      return;
    }
    const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      sc,
    );
    for (const p of parts) {
      if (!this.b.has(p)) this.b.set(p, []);
      this.b.get(p).push(m.clone().multiply(p.m));
    }
  }
  build({ cast = true, receive = true } = {}) {
    for (const [p, list] of this.b) {
      const im = new THREE.InstancedMesh(p.geo, p.mat, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = cast;
      im.receiveShadow = receive;
      im.computeBoundingSphere();
      this.parent.add(im);
    }
    this.b.clear();
  }
}
export function prop(name, parent = G.root, s = 1) {
  const g = new THREE.Group();
  for (const p of A.props[name]) {
    const m = new THREE.Mesh(p.geo, p.mat);
    m.applyMatrix4(p.m);
    m.castShadow = m.receiveShadow = true;
    m.name = p.name;
    g.add(m);
  }
  g.scale.setScalar(s);
  parent?.add(g);
  return g;
}

// ---------- text ----------
const UI = 'Fredoka, "Trebuchet MS", sans-serif',
  MONO = '"JetBrains Mono", Consolas, monospace';
export function drawLabel(ctx, W, H, lines, o) {
  ctx.clearRect(0, 0, W, H);
  const pad = o.pad ?? 14;
  if (o.bg) {
    ctx.fillStyle = o.bg;
    ctx.beginPath();
    ctx.roundRect(3, 3, W - 6, H - 6, o.radius ?? 20);
    ctx.fill();
    if (o.border) {
      ctx.lineWidth = 6;
      ctx.strokeStyle = o.border;
      ctx.stroke();
    }
  }
  const lh = (H - pad * 2) / lines.length;
  ctx.textBaseline = 'middle';
  ctx.textAlign = o.align || 'center';
  lines.forEach((l, i) => {
    const L = typeof l === 'string' ? { t: l } : l;
    let fs = lh * (L.size ?? 0.78);
    ctx.font = `${o.weight ?? 600} ${fs}px ${o.mono || L.mono ? MONO : UI}`;
    const w = ctx.measureText(L.t).width,
      max = W - pad * 2;
    if (w > max) {
      fs *= max / w;
      ctx.font = `${o.weight ?? 600} ${fs}px ${o.mono || L.mono ? MONO : UI}`;
    }
    const y = pad + lh * (i + 0.5),
      x = o.align === 'left' ? pad + 6 : W / 2;
    if (L.bg) {
      ctx.fillStyle = L.bg;
      ctx.beginPath();
      ctx.roundRect(pad, pad + lh * i + 3, W - pad * 2, lh - 6, 12);
      ctx.fill();
    }
    if (o.stroke) {
      ctx.lineWidth = fs * 0.2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = o.stroke;
      ctx.strokeText(L.t, x, y);
    }
    ctx.fillStyle = L.c || o.color || '#fff';
    ctx.fillText(L.t, x, y);
    if (L.strike) {
      ctx.fillStyle = '#2a1a2e';
      const tw = Math.min(w, max);
      ctx.fillRect(o.align === 'left' ? x : x - tw / 2, y - 3, tw, 7);
    }
  });
}
export function label(lines, o = {}) {
  lines = [].concat(lines);
  const W = o.w ?? 512,
    H = o.h ?? 96 * lines.length + 16;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  drawLabel(ctx, W, H, lines, o);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const h = o.size ?? 1;
  let m;
  if (o.flat) {
    m = new THREE.Mesh(
      new THREE.PlaneGeometry((h * W) / H, h),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: !!o.fog,
      }),
    );
  } else {
    m = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        depthTest: !o.top,
        fog: false,
        toneMapped: false,
      }),
    );
    m.scale.set((h * W) / H, h, 1);
    if (o.top) m.renderOrder = 20;
  }
  if (o.fade)
    m.onBeforeRender = (r, s, c) => {
      const e = m.matrixWorld.elements,
        d = Math.hypot(e[12] - c.position.x, e[13] - c.position.y, e[14] - c.position.z);
      m.material.opacity = clamp((d - o.fade) / 4, 0, 1);
    };
  G.trash.push(tex, m.material); // freed when the world changes, even if the label is gone by then
  m.userData.set = (l, oo) => {
    drawLabel(ctx, W, H, [].concat(l), Object.assign(o, oo));
    tex.needsUpdate = true;
  };
  (o.parent === undefined ? G.root : o.parent)?.add(m);
  return m;
}
const glyphs = {};
export function glyph(ch, size = 1.5, depth = 0.5) {
  const k = ch + size + depth;
  if (glyphs[k]) return glyphs[k];
  const g = new TextGeometry(ch, {
    font: A.font,
    size,
    depth,
    curveSegments: 3,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 1,
  });
  g.computeBoundingBox();
  const b = g.boundingBox;
  g.userData.w = b.max.x - b.min.x;
  g.translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2);
  g.userData.shared = true;
  return (glyphs[k] = g);
}
let glowTex;
export function glow(color, size = 2, op = 0.8, parent = G.root) {
  if (!glowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'),
      g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
    glowTex.userData.shared = true;
  }
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity: op,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  s.scale.setScalar(size);
  parent?.add(s);
  return s;
}
