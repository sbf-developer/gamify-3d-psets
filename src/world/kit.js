// Loads the extra models for the isles and turns models into little pictures for the item bar.
import * as THREE from 'three';
import { A, loadGLB, addProps, addBeast, peek } from '../assets.js';
import { renderer } from '../engine.js';

const BEASTS =
  'deer stag fox wolf pug crab frog bat dragon dragon_whelp slime_green mushroom_king mushroom_imp pirate ghost'.split(
    ' ',
  );
const SINGLES = 'fish tree_palm crystal campfire'.split(' ');
let loading = null;
export function loadWorldKit(onProgress) {
  let n = 0;
  const all = 2 + BEASTS.length + SINGLES.length,
    tick = () => onProgress?.(++n / all);
  return (loading ||= Promise.all([
    ...['props', 'gear'].map(f =>
      loadGLB(`assets/world/${f}.glb`).then(g => {
        addProps(g);
        tick();
      }),
    ),
    ...SINGLES.map(f =>
      loadGLB(`assets/world/${f}.glb`).then(g => {
        addProps(g, f);
        tick();
      }),
    ),
    ...BEASTS.map(f =>
      loadGLB(`assets/world/${f}.glb`).then(g => {
        addBeast(g, f);
        tick();
      }),
    ),
  ]).catch(e => {
    loading = null;
    throw e;
  }));
}

// Render an object once, small, and hand back an image address.
const icons = {};
export function icon(key, make, turn = [0.35, -0.6, 0]) {
  if (icons[key]) return icons[key];
  const S = 96,
    rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }),
    sc = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50),
    sun = new THREE.DirectionalLight(0xffffff, 3);
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  sun.position.set(2, 4, 5);
  sc.add(sun, new THREE.HemisphereLight(0xffffff, 0x998877, 2.4));
  const o = make();
  o.rotation.set(...turn);
  const g = new THREE.Group();
  g.add(o);
  sc.add(g);
  g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g),
    c = b.getCenter(new THREE.Vector3()),
    r = b.getSize(new THREE.Vector3()).length() / 2;
  cam.position.set(c.x, c.y, c.z + r / Math.sin((12 * Math.PI) / 180) / 1.12);
  cam.lookAt(c);
  peek.value = 0;
  const px = new Uint8Array(S * S * 4),
    alpha = renderer.getClearAlpha(),
    tone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearAlpha(0);
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(sc, cam);
  renderer.readRenderTargetPixels(rt, 0, 0, S, S, px);
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(alpha);
  renderer.toneMapping = tone;
  rt.dispose();
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const x = cv.getContext('2d'),
    im = x.createImageData(S, S);
  for (let y = 0; y < S; y++) im.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
  x.putImageData(im, 0, 0);
  return (icons[key] = cv.toDataURL());
}
export const mesh = (name, s = 1) => {
  const g = new THREE.Group();
  for (const p of A.props[name]) {
    const m = new THREE.Mesh(p.geo, p.mat);
    m.applyMatrix4(p.m);
    m.castShadow = true;
    g.add(m);
  }
  g.scale.setScalar(s);
  return g;
};
