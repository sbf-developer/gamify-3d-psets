// Indoor places. Each one is drawn from a small text map, and walls that stand between the camera and the room are hidden,
// so the hero is always in view.
import * as THREE from 'three';
import { G, camera, pick } from '../engine.js';
import { A, Scatter } from '../assets.js';
import { flame } from '../env.js';

export class Space {
  constructor(name, look = {}) {
    this.name = name;
    this.look = look; // camera distance and pitch, sky colours
    this.group = new THREE.Group();
    this.colliders = [];
    this.things = [];
    this.foes = [];
    this.walls = [];
    this.spawn = { x: 0, z: 0, h: Math.PI };
    G.base.add(this.group);
    this.group.visible = false;
  }
  // Run a builder with this space as the current one, so shared helpers put things here.
  build(fn) {
    const root = G.root,
      col = G.colliders;
    G.root = this.group;
    G.colliders = this.colliders;
    this.group.visible = true;
    fn(this);
    this.group.visible = false;
    G.root = root;
    G.colliders = col;
    return this;
  }
  hideWalls() {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0),
      touched = new Set();
    for (const w of this.walls) {
      const see = (camera.position.x - w.x) * w.nx + (camera.position.z - w.z) * w.nz > 0;
      if (see === w.on) continue;
      w.on = see;
      for (const [im, i, m] of w.parts) {
        im.setMatrixAt(i, see ? m : zero);
        touched.add(im);
      }
    }
    for (const im of touched) im.instanceMatrix.needsUpdate = true;
  }
}

const S = 4; // metres per map letter
// map: rows of letters. Space or # is solid. 'S' is the way out, on the south side. Returns the positions of each letter.
export function drawMap(
  space,
  rows,
  { floor = ['floor_tile_large'], wall = ['wall'], door = 'wall_doorway', torches = 5 } = {},
) {
  const at = {},
    W = Math.max(...rows.map(r => r.length)),
    get = (i, j) => {
      const c = rows[j]?.[i];
      return !c || c === ' ' || c === '#' ? null : c;
    };
  let si = 0,
    sj = 0;
  rows.forEach((r, j) => {
    if (r.includes('S')) {
      si = r.indexOf('S');
      sj = j;
    }
  });
  const X = i => (i - si) * S,
    Z = j => (j - sj) * S,
    s = new Scatter(space.group),
    edges = [];
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < W; i++) {
      const c = get(i, j);
      if (!c) continue;
      (at[c] ||= []).push({ x: X(i), z: Z(j) });
      s.put(pick(floor), X(i), 0, Z(j), pick([0, 1, 2, 3]) * Math.PI * 0.5);
      for (const [di, dj] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ])
        if (!get(i + di, j + dj))
          edges.push({ x: X(i) + di * 2, z: Z(j) + dj * 2, nx: -di, nz: -dj, exit: c === 'S' && dj === 1 });
    }
  s.build();
  G.colliders.push({
    k: 'f',
    on: true,
    floor: true,
    y: -1,
    h: 1,
    fn: (x, z) => !!get(Math.round(x / S) + si, Math.round(z / S) + sj),
  });
  // walls, one instance each so that they can be hidden one by one
  const lists = new Map();
  edges.forEach((e, n) => {
    const name = e.exit ? door : pick(wall),
      m = new THREE.Matrix4().compose(
        new THREE.Vector3(e.x, 0, e.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(e.nx, e.nz), 0)),
        new THREE.Vector3(1.02, 1, 1),
      ),
      w = { ...e, on: true, parts: [] };
    for (const p of A.props[name]) {
      if (!lists.has(p)) lists.set(p, []);
      lists.get(p).push([w, m.clone().multiply(p.m)]);
    }
    space.walls.push(w);
    if (!e.exit)
      G.colliders.push({
        k: 'b',
        x: e.x,
        y: 0,
        z: e.z,
        w: e.nx ? 0.5 : 2.05,
        d: e.nx ? 2.05 : 0.5,
        h: 6,
        on: true,
        nocam: true,
      });
    else
      for (const o of [-1.55, 1.55])
        G.colliders.push({ k: 'b', x: e.x + o, y: 0, z: e.z, w: 0.55, d: 0.5, h: 6, on: true, nocam: true });
    if (torches && !e.exit && n % torches === 2 && e.nz !== -1) {
      const t = new Scatter(space.group),
        x = e.x + e.nx * 0.45,
        z = e.z + e.nz * 0.45;
      t.put('torch_mounted', x, 1.9, z, Math.atan2(e.nx, e.nz), 1.1);
      t.build();
      flame(x + e.nx * 0.35, 2.95, z + e.nz * 0.35, 0.8, n % (torches * 3) === 2);
    }
  });
  for (const [p, l] of lists) {
    const im = new THREE.InstancedMesh(p.geo, p.mat, l.length);
    l.forEach(([w, m], i) => {
      im.setMatrixAt(i, m);
      w.parts.push([im, i, m]);
    });
    im.receiveShadow = true;
    im.frustumCulled = false;
    space.group.add(im);
  }
  return at;
}
