// Builds the isles and the indoor places.
import * as THREE from 'three';
import { G, V, addBox, addCyl, addTurned, rand } from '../engine.js';
import { A, Scatter, Character, glow, label } from '../assets.js';
import { flame, cyl, stone, gong } from '../env.js';
import { mesh } from './kit.js';
import { Space, drawMap } from './spaces.js';
import { AT, noise, buildTerrain, buildSea, heightAt as H, slopeAt, pathDist, ss } from './terrain.js';
import { Foe } from './foes.js';
import { ember } from './items.js';

// the same island every time
let seed = 7;
const rnd = (a = 1, b) => {
  seed = (seed * 16807) % 2147483647;
  const k = seed / 2147483647;
  return b === undefined ? k * a : a + k * (b - a);
};
const choose = a => a[Math.floor(rnd(a.length))];
const own = m => {
  m.userData.own = true;
  return m;
};
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });

// Scenery is split into squares so that what is behind you is not drawn.
class Patches {
  constructor(size = 46) {
    this.s = size;
    this.m = new Map();
    this.all = [];
  }
  put(name, x, y, z, ...r) {
    const k = Math.floor(x / this.s) + ',' + Math.floor(z / this.s);
    if (!this.m.has(k)) {
      const g = new THREE.Group();
      g.userData = { x: (Math.floor(x / this.s) + 0.5) * this.s, z: (Math.floor(z / this.s) + 0.5) * this.s };
      G.root.add(g);
      this.all.push(g);
      this.m.set(k, new Scatter(g));
    }
    this.m.get(k).put(name, x, y, z, ...r);
  }
  build(o) {
    for (const s of this.m.values()) s.build(o);
  }
}
export const box = n => {
  const b = new THREE.Box3();
  for (const p of A.props[n]) {
    p.geo.computeBoundingBox();
    b.union(p.geo.boundingBox.clone().applyMatrix4(p.m));
  }
  return b;
};

export function buildIsle(w) {
  seed = 7;
  const sp = new Space('isle');
  return sp.build(() => {
    buildTerrain(G.root);
    w.sea = buildSea(G.root);
    const s = new Patches(),
      small = new Patches();
    const on = (n, x, z, ry = 0, sc = 1, dy = 0, p = s) => p.put(n, x, H(x, z) + dy, z, ry, sc);
    // a house: scenery, a solid turned box, and maybe a door
    const house = (n, x, z, fx, fz, sc, door) => {
      const ry = Math.atan2(fx - x, fz - z),
        b = box(n),
        y = H(x, z) - 0.08,
        c = b.getCenter(V()).multiplyScalar(sc),
        cs = Math.cos(ry),
        sn = Math.sin(ry);
      s.put(n, x, y, z, ry, sc);
      const d = b.getSize(V()).multiplyScalar(sc);
      addTurned(x + c.x * cs + c.z * sn, y, z - c.x * sn + c.z * cs, d.x * 0.88, d.y * 0.8, d.z * 0.86, ry);
      const f = b.max.z * sc + 0.7,
        out = { x: x + sn * f, z: z + cs * f, h: ry };
      if (door) w.door(sp, out, door.to, door.text);
      return out;
    };
    // ---- village ----
    const [vx, vz] = AT.village;
    const inn = house('building_tavern_blue', -13, 3, vx, vz, 7.5, { to: 'inn', text: 'go into the inn' });
    const smith = house('building_blacksmith_blue', 13, 2, vx, vz, 7.5, { to: 'smithy', text: 'go into the smithy' });
    const cot = house('building_home_B_red', -15, 23, vx, vz, 7, { to: 'cottage', text: 'go home' });
    w.outside = { inn, smithy: smith, cottage: cot };
    for (const [n, x, z, sc] of [
      ['building_home_A_blue', 13, 27, 6.6],
      ['building_home_B_green', 22, 5, 6.6],
      ['building_home_B_blue', -23, 5, 6.6],
      ['building_home_A_green', -3, -10, 6.4],
      ['building_windmill_red', 22, 28, 8],
      ['building_market_red', -5.5, 25, 4.2],
      ['building_market_blue', 9, 18.6, 3.6],
    ])
      house(n, x, z, vx, vz, sc);
    on('building_well_blue', 0, 14, 0.4, 3.4);
    addCyl(0, H(0, 14), 14, 1.4, 2);
    for (const [n, x, z, ry, sc, r] of [
      ['barrel', -8.6, 6.4, 0, 6, 0.5],
      ['barrel', -8, 7.6, 1, 6, 0.5],
      ['wheelbarrow', 6.5, 23, 2.2, 5, 0.8],
      ['sack', -7.4, 22.6, 0, 6, 0.5],
      ['sack', -8.2, 23.4, 1.4, 6, 0.5],
      ['resource_lumber', 17.6, 7, 0.4, 5, 1.1],
      ['weaponrack', 8.6, 5, 0.9, 6, 0.6],
      ['r_crate_carrots', 11.6, 16.6, 0.5, 0.75, 0.9],
      ['r_crate_tomatoes', 13, 18, 1.2, 0.75, 0.9],
      ['bucket_water', 1.9, 13, 0, 5, 0.3],
      ['h_bench', -4.6, 10.6, 0.6, 1.1, 0.9],
      ['h_bench', 4.4, 9.4, -0.7, 1.1, 0.9],
    ]) {
      on(n, x, z, ry, sc);
      addCyl(x, H(x, z), z, r, 1);
    }
    w.lamps = [];
    const post = (x, z, ry = 0) => {
      on('h_post_lantern', x, z, ry, 1.15);
      addCyl(x, H(x, z), z, 0.25, 3, { nocam: true });
      const g = glow(0xffc46a, 3.2, 0.9);
      g.position.set(x + Math.sin(ry) * 1.1, H(x, z) + 2.55, z + Math.cos(ry) * 1.1);
      w.lamps.push(g);
    };
    for (const [x, z, r] of [
      [-5, 16.5, 1.2],
      [5.6, 12, -1.4],
      [-10, 11, 0],
      [2, 24, 3],
      [24, 16.5, 3],
      [40, 21.6, 3.1],
      [-24, 14.5, 3],
      [-40, 12.6, 3.1],
      [6.6, 47, 1.5],
      [10, 66, -1.5],
      [-14, -6, 2.4],
      [22, -12, 2],
    ])
      post(x, z, r);
    // signs where the paths split
    for (const [x, z, t] of [
      [7.6, 7.4, 'Forest and mine'],
      [-7, 15.6, 'Lighthouse and castle'],
      [15.4, 20.4, 'Crypt'],
      [6.4, 32, 'Dock'],
      [9.6, -46, 'Flat rock'],
      [5.6, -51.4, 'Mushroom King'],
    ]) {
      const y = H(x, z),
        p = cyl(0.1, 0.12, 2, lam(0x7a4a2c), 6),
        b = own(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 0.12), lam(0x9a6236)));
      p.position.set(x, y + 1, z);
      b.position.set(x, y + 1.75, z + 0.08);
      b.castShadow = p.castShadow = true;
      G.root.add(p, b);
      addCyl(x, y, z, 0.25, 2, { nocam: true });
      const l = nameTag(t, 0, G.root);
      l.position.set(x, y + 2.55, z);
    }
    // ---- lighthouse ----
    {
      const [x, z] = AT.lighthouse,
        y = H(x, z) - 0.3,
        white = lam(0xf6efe4),
        red = lam(0xd8503f);
      let r = 3.9;
      for (let i = 0; i < 6; i++) {
        const m = cyl(r - 0.27, r, 3.1, i % 2 ? red : white, 18);
        m.position.set(x, y + 1.55 + i * 3.1, z);
        G.root.add(m);
        r -= 0.27;
      }
      const top = y + 18.6,
        deck = cyl(3.6, 3.2, 0.5, lam(0x5b4a63), 18),
        roof = cyl(0.1, 2.7, 2, red, 14),
        glass = own(
          new THREE.Mesh(
            new THREE.CylinderGeometry(1.8, 1.8, 2.4, 12, 1, true),
            new THREE.MeshLambertMaterial({
              color: 0xbfe6ff,
              transparent: true,
              opacity: 0.35,
              side: THREE.DoubleSide,
            }),
          ),
        );
      deck.position.set(x, top + 0.2, z);
      glass.position.set(x, top + 1.7, z);
      roof.position.set(x, top + 3.9, z);
      G.root.add(deck, glass, roof);
      for (let i = 0; i < 6; i++) {
        const p = cyl(0.09, 0.09, 2.4, lam(0x5b4a63), 6);
        p.position.set(x + Math.sin(i * 1.047) * 1.85, top + 1.7, z + Math.cos(i * 1.047) * 1.85);
        G.root.add(p);
      }
      addCyl(x, y, z, 3.8, 22);
      const door = mesh('wall_doorway', 0.8);
      door.position.set(x + 3.55, y + 0.2, z);
      door.rotation.y = Math.PI / 2;
      G.root.add(door);
      w.lampAt = V(x, top + 1.8, z);
      const beam = new THREE.Group();
      for (const a of [0, Math.PI]) {
        const g = new THREE.CylinderGeometry(0.8, 9, 90, 20, 1, true);
        g.translate(0, -45, 0);
        const m = own(
          new THREE.Mesh(
            g,
            new THREE.MeshBasicMaterial({
              color: 0xffe2a0,
              transparent: true,
              opacity: 0.13,
              depthWrite: false,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              fog: false,
            }),
          ),
        );
        m.rotation.z = Math.PI / 2 + 0.04;
        const h = new THREE.Group();
        h.rotation.y = a;
        h.add(m);
        beam.add(h);
      }
      beam.position.copy(w.lampAt);
      const e = ember(3);
      e.position.copy(w.lampAt);
      G.root.add(beam, e);
      w.beam = beam;
      w.flame = e;
      on('h_bench', x + 6, z - 4.4, 0.4, 1.1);
      on('barrel', x + 4.6, z + 4, 0, 6);
    }
    // ---- castle ruins ----
    {
      const [x, z] = AT.castle,
        y = 13.2,
        wall = (n, i, j, ry) => {
          const X = x + i,
            Z = z + j;
          s.put(n, X, y - 0.1, Z, ry, [1, 1.15, 1]);
          const low = /broken|cracked/.test(n) ? 3.2 : 4.6;
          if (n !== 'wall_doorway') addTurned(X, y, Z, 4, low, 1, ry);
          else for (const o of [-1.5, 1.5]) addTurned(X + Math.cos(ry) * o, y, Z - Math.sin(ry) * o, 1, 4, 1, ry);
        };
      for (const o of [-8, -4, 0, 4, 8]) {
        wall(o === 0 ? 'wall_archedwindow_open' : choose(['wall', 'wall_cracked', 'wall_window_open']), o, -10, 0);
        if (o !== -4) wall(choose(['wall', 'wall_cracked', 'wall_broken']), -10, o, Math.PI / 2);
        if (o !== 4) wall(choose(['wall', 'wall_cracked', 'wall_broken']), 10, o, -Math.PI / 2);
        if (Math.abs(o) > 2) wall(choose(['wall', 'wall_cracked']), o, 10, Math.PI);
      }
      for (const [i, j] of [
        [-10, -10],
        [10, -10],
        [-10, 10],
        [10, 10],
      ]) {
        s.put('building_tower_A_blue', x + i, y - 0.3, z + j, rnd(6), 4.6);
        addCyl(x + i, y, z + j, 2.1, 9);
      }
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++)
          if (rnd() < 0.72)
            s.put(
              choose(['floor_tile_large', 'floor_tile_small_broken_A', 'floor_tile_small_weeds_A']),
              x + i * 4,
              y - 0.02,
              z + j * 4,
              choose([0, 1.571, 3.142]),
            );
      s.put('banner_triple_blue', x, y + 1.4, z - 9.4, 0, 1);
      s.put('chair', x, y, z - 8.4, 0, 1.7);
      s.put('rubble_half', x - 6.4, y, z + 6, 2, 0.8);
      addCyl(x - 6.4, y, z + 6, 1.6, 2);
      s.put('pillar', x - 4, y, z - 4, 0, 1);
      s.put('pillar', x + 4, y, z - 4, 0, 1);
      for (const o of [-4, 4]) addBox(x + o, y, z - 4, 1.4, 4, 1.4);
      w.chest(sp, x - 7.4, y, z - 7.4, 0.8, 'castle', () => w.give('crossbow'));
      w.chest(sp, x + 7.4, y, z + 6.6, -2.4, 'castle2', () => w.coins(20));
      w.fire(sp, x + 9, z + 21);
    }
    // ---- graveyard and crypt ----
    {
      const [x, z] = AT.crypt,
        y = H(x, z);
      s.put('h_crypt', x, y, z - 4, 0, 1.25);
      addBox(x, y, z - 4.6, 7.4, 9, 8.6);
      w.door(sp, { x, z: z + 2, h: 0 }, 'crypt', 'go down into the crypt');
      w.outside.crypt = { x, z: z + 2.6, h: 0 };
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 6.283,
          X = x + Math.sin(a) * 15,
          Z = z + Math.cos(a) * 15;
        if (pathDist(X, Z) < 4 || (a > 4.4 && a < 5)) continue;
        on(rnd() < 0.2 ? 'h_fence_broken' : 'h_fence', X, Z, a, [0.92, 1, 1]);
        addTurned(X, H(X, Z), Z, 3.7, 1.8, 0.4, a, { nocam: true });
      }
      for (const [i, j] of [
        [-8, 5],
        [-5, 9],
        [5, 9],
        [9, 5],
        [-10, -1],
        [10, -1],
        [7, 1],
        [-7, 1],
        [-2, 11],
        [2.6, 12],
      ]) {
        const n = choose(['h_grave_A', 'h_grave_B', 'h_gravestone', 'h_gravemarker_A']);
        on(n, x + i, z + j, rnd(-0.3, 0.3), 1, -0.05);
        addTurned(x + i, y, z + j, 1.5, 1.6, 0.6, 0, { nocam: true });
      }
      for (const [i, j] of [
        [-12, 6],
        [12, 4],
        [-11, -8],
        [11, -9],
      ]) {
        on('h_tree_dead_large', x + i, z + j, rnd(6), 1.4);
        addCyl(x + i, y, z + j, 0.5, 5, { nocam: true });
      }
      for (const [i, j] of [
        [-3, 6],
        [4, 5],
        [-9, 8],
        [8, 9],
        [0, 9.5],
      ])
        w.breakable(sp, 'h_pumpkin_orange_jackolantern', x + i, y, z + j, 1);
      w.fire(sp, x - 19, z + 9);
    }
    // ---- mine ----
    {
      const [x, z] = AT.cave,
        ry = Math.atan2(17 - x, -6 - z),
        y = H(x, z);
      s.put('building_mine_blue', x, y - 0.1, z, ry, 7);
      addTurned(x, y, z, 9, 7, 9, ry);
      const o = { x: x + Math.sin(ry) * 7, z: z + Math.cos(ry) * 7, h: ry };
      w.door(sp, o, 'mine', 'go into the old mine');
      w.outside.mine = o;
      on('wheelbarrow', x - 9, z + 2, 2, 5);
      on('resource_stone', x - 3, z + 9, 1, 5);
      addCyl(x - 3, y, z + 9, 1, 1.4);
    }
    // ---- dock, boat ----
    {
      const [x, z] = AT.dock;
      for (let i = 0; i < 6; i++) {
        s.put('floor_wood_large', x, 0.62, z - 5 + i * 4, 0, 1);
        for (const o of [-1.8, 1.8]) {
          const p = cyl(0.17, 0.2, 7, lam(0x7a4a2c), 7);
          p.position.set(x + o, -2.3, z - 3.4 + i * 4);
          G.root.add(p);
        }
      }
      addBox(x, 0.12, z + 5, 4, 0.55, 24);
      s.put('barrel', x - 1.4, 0.67, z + 1, 0, 6);
      s.put('crate_A_big', x + 1.4, 0.67, z + 9, 0.3, 6);
      addCyl(x - 1.4, 0.6, z + 1, 0.5, 1.1);
      addCyl(x + 1.4, 0.6, z + 9, 0.6, 1.2);
      post(x - 1.7, z + 16, 0);
      w.lamps.at(-1).position.y = 3.2;
      w.boat = boat();
      G.root.add(w.boat);
      w.fire(sp, x - 8, z - 9);
    }
    for (const [x, z] of [
      [-14, 74],
      [-22, 72],
      [22, 72],
      [30, 68],
      [-40, 65],
      [38, 63],
      [20, 78],
    ]) {
      if (H(x, z) < 0.2) continue;
      on('tree_palm', x, z, rnd(6), rnd(0.8, 1.2));
      addCyl(x, H(x, z), z, 0.4, 5, { nocam: true });
    }
    // ---- sunken temple ----
    {
      const [x, z] = AT.temple,
        y = -13;
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++) s.put('floor_tile_large', x + i * 4, y + 0.06, z + j * 4, 0, 1);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283,
          X = x + Math.sin(a) * 11.5,
          Z = z + Math.cos(a) * 11.5,
          fallen = i % 5 === 2;
        if (fallen) s.put('pillar', X, y + 0.7, Z, a, 1.3, Math.PI / 2);
        else {
          s.put('pillar', X, y, Z, a, [1.2, 1.7, 1.2]);
          addCyl(X, y, Z, 1, 6.8);
        }
      }
      for (const [i, j, r] of [
        [-16, 3, 0.3],
        [15, -6, 1.2],
        [3, 17, 2],
      ])
        s.put('rubble_large', x + i, y, z + j, r, 0.8);
      w.bells = [
        [-8, -8],
        [8.5, -7],
        [0, 9],
      ].map(([i, j], n) => {
        const g = gong();
        g.position.set(x + i, y, z + j);
        g.rotation.y = Math.atan2(-i, -j);
        G.root.add(g);
        addCyl(x + i, y, z + j, 0.9, 3);
        const o = { g, on: false, pos: V(x + i, y, z + j) };
        w.thing(sp, {
          x: x + i,
          y,
          z: z + j,
          r: 3.2,
          text: 'ring the bell',
          on: () => !o.on && !w.S.embers.includes('temple'),
          use: () => w.ringBell(o, n),
        });
        return o;
      });
      w.cage = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const m = mesh('wall_gated', 1),
          a = (i * Math.PI) / 2;
        m.position.set(Math.sin(a) * 2, 0, Math.cos(a) * 2);
        m.rotation.y = a;
        w.cage.add(m);
      }
      w.cage.position.set(x, y, z);
      G.root.add(w.cage);
      w.cageBox = addBox(x, y, z, 5, 4.2, 5);
      w.vents = [V(x - 13, y, z + 8), V(x + 13, y, z + 5), V(x + 1, y, z - 14)];
      for (const v of w.vents) {
        v.y = H(v.x, v.z);
        s.put('rock_single_E', v.x, v.y, v.z, 0, 8);
      }
      for (let i = 0; i < 30; i++) {
        const a = rnd(6.28),
          r = rnd(14, 34),
          X = x + Math.sin(a) * r,
          Z = z + Math.cos(a) * r;
        if (H(X, Z) < -3) {
          const n = choose(['waterplant_A', 'waterplant_B', 'rock_single_E', 'crystal']);
          on(n, X, Z, rnd(6), n === 'crystal' ? rnd(1.4, 2.6) / box(n).getSize(V()).y : rnd(9, 15), 0, small);
        }
      }
    }
    // ---- dragon isle ----
    {
      const [x, z] = AT.dragon;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.283,
          r = rnd(2.4, 3);
        on(
          choose(['h_bone_A', 'h_bone_C', 'resource_lumber', 'rock_single_E']),
          x + Math.sin(a) * r,
          z + Math.cos(a) * r,
          a + 1.4,
          choose([1.6, 1.8]) * 1,
          0.1,
        );
      }
      for (let i = 0; i < 12; i++) {
        const a = rnd(6.28),
          r = rnd(12, 19),
          X = x + Math.sin(a) * r,
          Z = z + Math.cos(a) * r;
        if (Math.sin(a) > 0.2 && Math.cos(a) < 0) continue;
        on(choose(['h_tree_dead_large', 'h_tree_dead_medium', 'h_ribcage']), X, Z, rnd(6), rnd(1.2, 1.8));
        addCyl(X, H(X, Z), Z, 0.6, 4, { nocam: true });
      }
      const egg = own(new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 9), lam(0x9fb7c9)));
      egg.scale.y = 1.3;
      egg.position.set(x, H(x, z) + 1, z);
      egg.castShadow = true;
      G.root.add(egg);
      addCyl(x, H(x, z), z, 1, 1.6);
      w.egg = egg;
      w.fire(sp, x + 17, z - 13);
    }
    // ---- forest and everything green ----
    const busy = [
      [AT.village, 27],
      [AT.castle, 19],
      [AT.crypt, 20],
      [AT.cave, 11],
      [AT.lighthouse, 13],
      [AT.pond, 13],
      [AT.dragon, 24],
      [[-12, -62], 7],
      [[17, -66], 6],
      [[-27, -19], 5],
      [[33, 23], 5],
      [[0, 71], 6],
      [[-41, -13], 5],
    ];
    const free = (x, z, pad = 0) =>
      pathDist(x, z) > 3.4 + pad && busy.every(([p, r]) => Math.hypot(x - p[0], z - p[1]) > r + pad * 0.5);
    const grown = [], // every tree keeps enough distance for the hero to walk between
      room = (x, z, r) =>
        grown.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r + 1.5) && (grown.push([x, z, r]), true);
    for (let i = 0, n = 0; i < 5000 && n < 250; i++) {
      const wood = i % 5 < 2,
        a = rnd(6.28),
        r = Math.sqrt(rnd()) * (wood ? 36 : 78),
        x = (wood ? AT.forest[0] : 0) + Math.sin(a) * r * 1.05,
        z = (wood ? AT.forest[1] : 0) + Math.cos(a) * r,
        h = H(x, z);
      if (h < 1.6 || h > 15 || slopeAt(x, z) > 0.7 || !free(x, z, 1.5)) continue;
      if (!wood && rnd() < 0.35) continue;
      const dry = Math.hypot(x - AT.crypt[0], z - AT.crypt[1]) < 34,
        big = rnd() < 0.3;
      if (!room(x, z, dry ? 0.9 : big ? 3.3 : 1.1)) continue;
      n++;
      if (dry) {
        on(
          choose([
            'h_tree_pine_orange_large',
            'h_tree_pine_orange_medium',
            'h_tree_pine_yellow_medium',
            'h_tree_pine_yellow_large',
          ]),
          x,
          z,
          rnd(6),
          rnd(0.9, 1.3),
        );
        addCyl(x, h, z, 0.6, 5, { nocam: true });
      } else if (big) {
        const sc = rnd(4, 5);
        on(choose(['trees_A_large', 'trees_B_medium', 'trees_A_medium']), x, z, rnd(6), sc, -0.15);
        addCyl(x, h - 1, z, sc * 0.72, 4.2);
      } else {
        on(choose(['tree_single_A', 'tree_single_B']), x, z, rnd(6), rnd(4.4, 6.6), -0.1);
        addCyl(x, h - 1, z, 0.95, 6, { nocam: true });
      }
    }
    for (let i = 0; i < 420; i++) {
      const a = rnd(6.28),
        r = Math.sqrt(rnd()) * 88,
        x = Math.sin(a) * r * 1.08,
        z = Math.cos(a) * r,
        h = H(x, z);
      if (h < 0.4 || pathDist(x, z) < 2) continue;
      on(
        choose(['rock_single_A', 'rock_single_C', 'rock_single_D', 'waterplant_A', 'waterplant_A', 'waterplant_B']),
        x,
        z,
        rnd(6),
        rnd(3, 6),
        -0.05,
        small,
      );
    }
    for (const [x, z] of [
      [-30, 48],
      [-41, 43],
      [-34, 40],
      [-43, 50],
      [-37, 52],
    ])
      small.put(choose(['waterlily_A', 'waterlily_B']), x, 0.05, z, rnd(6), 7);
    on('rock_single_E', 17, -68.5, 0.4, 9);
    addCyl(17, H(17, -68.5) - 1, -68.5, 1.7, 2.3);
    s.put('trees_B_small', 46, H(46, -40) - 0.3, -40, 0, 4);
    s.build();
    small.build({ cast: false });
    w.patches = [...s.all, ...small.all];
    // ---- far away ----
    const far = new Scatter();
    for (let i = 0; i < 22; i++) {
      const a = rnd(6.28),
        r = rnd(120, 230);
      far.put(
        choose(['cloud_big', 'cloud_small']),
        Math.sin(a) * r,
        rnd(38, 80),
        Math.cos(a) * r + 30,
        rnd(6),
        rnd(6, 12),
      );
    }
    for (const [x, z, r, h] of [
      [235, -130, 70, 62],
      [290, -70, 60, 44],
      [-250, -80, 76, 70],
      [-300, -10, 60, 40],
      [210, 250, 64, 48],
      [-80, -270, 84, 76],
      [0, -300, 66, 50],
    ]) {
      const g = new THREE.ConeGeometry(r, h, 9, 5),
        q = g.attributes.position;
      for (let k = 0; k < q.count; k++) {
        const w1 = noise(q.getX(k) * 0.06 + x, q.getZ(k) * 0.06 + q.getY(k) * 0.05) * r * 0.16;
        q.setX(k, q.getX(k) + w1);
        q.setZ(k, q.getZ(k) + w1 * 0.7);
      }
      const m = own(new THREE.Mesh(g, lam(0x8f9bb8)));
      m.position.set(x, h / 2 - 6, z);
      G.root.add(m);
    }
    far.build({ cast: false, receive: false });
    // ---- creatures ----
    for (const [k, x, z] of [
      ['slime', 6, -40],
      ['slime', 0, -46],
      ['slime', 10, -50],
      ['slime', -4, -54],
      ['slime', 14, -58],
      ['slime', 22, -50],
      ['wolf', 24, -68],
      ['wolf', 28, -62],
      ['minion', 45, 24],
      ['minion', 60, 22],
      ['minion', 44, 8],
      ['minion', -40, -44],
      ['warrior', -31, -40],
      ['minion', -36, -30],
      ['crab', -14, 77],
      ['crab', 24, 75],
      ['crab', -28, 71],
    ])
      sp.foes.push(new Foe(k, x, z, w));
    w.critters = [
      ['deer', -20, -40, 0.5],
      ['deer', -16, -44, 0.45],
      ['stag', -24, -48, 0.42],
      ['fox', 34, 40, 0.42],
      ['deer', 40, 44, 0.5],
      ['fox', -50, 26, 0.42],
      ['deer', -26, 34, 0.5],
    ].map(([k, x, z, sc]) => new Critter(k, x, z, sc));
    w.frogs = [
      [-28, 38],
      [-46, 48],
    ].map(([x, z]) => {
      const c = new Character('frog', { scale: 0.35 });
      c.obj.position.set(x, H(x, z), z);
      c.play('Frog_Idle');
      return c;
    });
    w.school = school();
  });
}

// Animals that graze, wander and run when you come close.
class Critter {
  constructor(kind, x, z, scale) {
    this.ch = new Character(kind, { scale });
    this.pos = this.ch.obj.position.set(x, H(x, z), z);
    this.home = V(x, 0, z);
    this.t = rand(4);
    this.h = rand(6);
    this.st = 'Eating';
    this.ch.play('Eating');
  }
  update(dt, p) {
    const d = this.pos.distanceTo(p.pos);
    this.ch.obj.visible = d < 70;
    if (d > 60) return;
    this.t -= dt;
    if (d < 9 && p.speed > 2) {
      this.st = 'Gallop';
      this.t = 2.5;
      this.h = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z) + Math.sin(G.t) * 0.4;
    } else if (this.t < 0) {
      this.t = rand(3, 7);
      this.st = Math.random() < 0.4 ? 'Walk' : Math.random() < 0.6 ? 'Eating' : 'Idle';
      this.h =
        this.pos.distanceTo(this.home) > 16
          ? Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z)
          : rand(6.28);
    }
    const sp = this.st === 'Gallop' ? 10 : this.st === 'Walk' ? 1.6 : 0;
    this.ch.play(this.st);
    if (sp) {
      const o = this.ch.obj.rotation;
      o.y += Math.atan2(Math.sin(this.h - o.y), Math.cos(this.h - o.y)) * Math.min(1, dt * 6);
      const x = this.pos.x + Math.sin(o.y) * sp * dt,
        z = this.pos.z + Math.cos(o.y) * sp * dt,
        hit = G.colliders.some(
          c =>
            c.on &&
            c.k === 'c' &&
            !c.floor &&
            Math.hypot(c.x - x, c.z - z) < c.r + 0.7 &&
            c.y < this.pos.y + 1 &&
            c.y + c.h > this.pos.y,
        );
      if (H(x, z) > 0.7 && slopeAt(x, z) < 0.9 && !hit) {
        this.pos.x = x;
        this.pos.z = z;
      } else this.h += 1.6 * dt * 6;
      this.pos.y += (H(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 12);
    }
    this.ch.update(dt);
  }
}

function boat() {
  const g = new THREE.Group(),
    wood = lam(0x9a6236, { side: THREE.DoubleSide }),
    dark = lam(0x6e4326);
  const hull = new THREE.SphereGeometry(1, 14, 8, 0, 6.2832, Math.PI / 2, Math.PI / 2);
  hull.scale(1.35, 1, 2.9);
  const a = own(new THREE.Mesh(hull, wood)),
    rim = own(new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 6, 22), dark));
  a.position.y = 0.62;
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1.35, 2.9, 1.4);
  rim.position.y = 0.62;
  const deck = own(new THREE.Mesh(new THREE.CircleGeometry(1, 18), lam(0xb87d4c)));
  deck.rotation.x = -Math.PI / 2;
  deck.scale.set(1.15, 2.5, 1);
  deck.position.y = 0.16;
  const mast = own(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5, 7), dark));
  mast.position.set(0, 2.8, 0.7);
  const sg = new THREE.PlaneGeometry(2.7, 3, 6, 4),
    p = sg.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos((p.getX(i) / 2.7) * 3.1) * 0.55);
  sg.computeVertexNormals();
  const sail = own(new THREE.Mesh(sg, lam(0xfff3da, { side: THREE.DoubleSide })));
  sail.position.set(0, 3.3, 0.75);
  const st = own(new THREE.Mesh(new THREE.PlaneGeometry(2.72, 0.55, 6, 1), lam(0xd8503f, { side: THREE.DoubleSide })));
  const q = st.geometry.attributes.position;
  for (let i = 0; i < q.count; i++) q.setZ(i, Math.cos((q.getX(i) / 2.7) * 3.1) * 0.55 + 0.03);
  st.position.copy(sail.position);
  const back = st.clone();
  back.position.z -= 0.06;
  for (const m of [a, rim, deck, mast, sail]) m.castShadow = true;
  g.add(a, rim, deck, mast, sail, st, back);
  g.scale.setScalar(1.2);
  return g;
}
// Fish in the bay, one draw call.
function school() {
  const part = A.props.fish[0],
    n = 46,
    im = new THREE.InstancedMesh(part.geo, part.mat, n),
    f = Array.from({ length: n }, (_, i) => ({
      r: rnd(5, 26),
      a: rnd(6.28),
      y: rnd(-10, -2.5),
      v: rnd(0.12, 0.3) * (i % 2 ? 1 : -1),
      s: rnd(0.5, 1.1),
      c: i % 3,
    }));
  im.frustumCulled = false;
  G.root.add(im);
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    u = V(0, 1, 0),
    C = [AT.temple, [14, 104], [-20, 118]],
    b = box('fish').getSize(V()),
    long = b.x > b.z;
  im.tick = dt => {
    f.forEach((o, i) => {
      o.a += (o.v * dt * 8) / Math.max(4, o.r);
      const x = C[o.c][0] + Math.sin(o.a) * o.r,
        z = C[o.c][1] + Math.cos(o.a) * o.r;
      q.setFromAxisAngle(
        u,
        o.a + (o.v > 0 ? Math.PI / 2 : -Math.PI / 2) + (long ? -Math.PI / 2 : 0) + Math.sin(G.t * 6 + i) * 0.15,
      );
      im.setMatrixAt(i, m.compose(V(x, Math.max(o.y, H(x, z) + 1.2), z), q, V(o.s, o.s, o.s)));
    });
    im.instanceMatrix.needsUpdate = true;
  };
  im.tick(0);
  return im;
}

// ---------- indoors ----------
const warm = {
    top: '#2a1a2e',
    mid: '#2a1a2e',
    bot: '#1c1220',
    sun: [6, 20, 10],
    sunCol: '#ffd9a0',
    sunI: 1.5,
    hemiTop: '#ffe6c4',
    hemiBot: '#8a5a5a',
    hemiI: 1.9,
    fog: '#2a1a2e',
    near: 40,
    far: 90,
  },
  cold = {
    top: '#141a2e',
    mid: '#141a2e',
    bot: '#0c1020',
    sun: [-6, 20, 8],
    sunCol: '#9fb4ff',
    sunI: 0.9,
    hemiTop: '#9fb0e0',
    hemiBot: '#4a3a5a',
    hemiI: 1.25,
    fog: '#141a2e',
    near: 26,
    far: 70,
  };

function room(w, name, rows, look, opts, fill) {
  const sp = new Space(name, { sky: look, song: opts.song });
  return sp.build(() => {
    const at = drawMap(sp, rows, opts),
      s = new Scatter();
    sp.spawn = { x: 0, z: 0.6, h: Math.PI };
    w.door(sp, { x: 0, z: 1.6, h: 0 }, 'isle', 'go outside');
    const put = (n, x, z, ry = 0, sc = 1, y = 0, solid = 1) => {
      s.put(n, x, y, z, ry, sc);
      if (solid) {
        const b = box(n),
          d = b.getSize(V()).multiplyScalar(sc * 0.92),
          c = b.getCenter(V()).multiplyScalar(sc);
        addTurned(
          x + c.x * Math.cos(ry) + c.z * Math.sin(ry),
          y,
          z - c.x * Math.sin(ry) + c.z * Math.cos(ry),
          d.x,
          Math.max(d.y, 0.8),
          d.z,
          ry,
          { nocam: true },
        );
      }
    };
    fill(put, at, sp);
    s.build();
  });
}
export function buildRooms(w) {
  const wood = { floor: ['floor_wood_large'], wall: ['wall', 'wall', 'wall_window_closed'], torches: 4 };
  const back = Math.PI;
  w.spaces.inn = room(w, 'inn', ['....', '....', '....', '.S..'], warm, wood, (put, at, sp) => {
    put('table_long_decorated_A', -4, -6.4, Math.PI / 2, 1);
    put('keg_decorated', 6.6, -11.8, 0, 1);
    put('shelves', -4, -13.2, 0, 1.2);
    put('barrel_large', -0.8, -12.8);
    put('barrel_large', 1.4, -12.8);
    for (const [x, z] of [
      [4.6, -6.6],
      [6.2, -1.4],
    ]) {
      put('r_table_round_A_decorated', x, z, 0, 0.9);
      put('r_chair_B', x - 1.9, z - 0.2, 1.57, 1.1);
      put('r_chair_B', x + 1.9, z, -1.57, 1.1);
    }
    put('f_rug_oval_A', 0, -3, 0, 1.6, 0.01, 0);
    put('trunk_large_A', -4.6, 0, 1.57, 0.9);
    put('banner_shield_green', 0, -13.35, 0, 1, 0.9, 0);
    flame(4.6, 1.7, -6.6, 0.4);
    sp.spawn.h = back;
  });
  w.spaces.smithy = room(w, 'smithy', ['...', '...', '.S.'], warm, { ...wood, floor: ['floor_tile_large'] }, put => {
    for (const [w1, h1, d1, x, y, z] of [
      [3, 1, 2, -4, 0.5, -8.6],
      [3, 1.3, 0.6, -4, 1.6, -9.3],
      [0.6, 1.3, 1.4, -5.2, 1.6, -8.6],
      [0.6, 1.3, 1.4, -2.8, 1.6, -8.6],
      [3.2, 0.4, 2.1, -4, 2.45, -8.6],
      [1.4, 2.4, 1.2, -4, 3.7, -9],
    ]) {
      const m = own(new THREE.Mesh(new THREE.BoxGeometry(w1, h1, d1), stone(0x6e6474)));
      m.position.set(x, y, z);
      G.root.add(m);
    }
    addBox(-4, 0, -8.6, 3.1, 3, 2.1, { nocam: true });
    flame(-4, 1.35, -8.4, 1.1, true);
    put('weaponrack', 4.6, -8.8, 0, 8);
    put('sword_shield_gold', 0, -9.3, 0, 1, 1.7, 0);
    put('resource_stone', 4.6, -4.4, 0.4, 5);
    put('crates_stacked', -4.4, 0, 0.3, 0.9);
    put('barrel_small_stack', 4.6, 0, 1.57, 1);
    const a = own(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 0.6), stone(0x4a4452))),
      b = own(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.5), stone(0x3a3542)));
    a.position.set(1.8, 0.95, -4.9);
    b.position.set(1.8, 0.4, -4.9);
    G.root.add(a, b);
    addBox(1.8, 0, -4.9, 1.5, 1.2, 0.7, { nocam: true });
    w.anvil = V(1.8, 1.2, -4.9);
  });
  w.spaces.cottage = room(w, 'cottage', ['..', '.S'], warm, wood, (put, at, sp) => {
    put('f_bed_double_A', -4, -4.2, 0, 1);
    put('f_cabinet_medium_decorated', 0.4, -5.2, 0, 1);
    put('f_armchair_pillows', -5, 0.6, 1.1, 1);
    put('f_table_low', -2.6, 0.4, 0, 0.7);
    put('f_rug_rectangle_stripes_A', -2.4, -1.4, 0, 1.5, 0.01, 0);
    put('f_lamp_standing', -5.4, -1.6);
    put('f_pictureframe_large_A', -3.6, -5.45, 0, 1, 2.4, 0);
    glow(0xffd28a, 2.4, 0.6).position.set(-5.4, 2.1, -1.6);
    w.thing(sp, { x: -4, y: 0, z: -3.4, r: 2.8, text: 'sleep', use: () => w.sleep() });
    w.chest(sp, 0.9, 0, -2.4, -1.4, 'home', () => {
      w.give('stew', 2);
    });
  });
  // ---- the crypt ----
  w.spaces.crypt = room(
    w,
    'crypt',
    [
      '   bbbb',
      '   bbbb',
      '   bbbb',
      '    d',
      '  cccc ..kk',
      '  cccc..tkk',
      '  cccc   kk',
      '   g',
      'pp.h',
      'pp.h.ff',
      '    .ff',
      '     S',
    ],
    cold,
    {
      floor: ['floor_tile_large', 'floor_tile_large', 'floor_dirt_large'],
      wall: ['wall', 'wall', 'wall_cracked', 'wall_arched'],
      torches: 4,
      song: 'deep',
    },
    (put, at, sp) => {
      const mid = l => ({
        x: at[l].reduce((a, p) => a + p.x, 0) / at[l].length,
        z: at[l].reduce((a, p) => a + p.z, 0) / at[l].length,
      });
      const foe = (k, x, z) => sp.foes.push(new Foe(k, x, z, w));
      const f = mid('f'),
        h = mid('h'),
        g = mid('g'),
        c = mid('c'),
        d = mid('d'),
        k = mid('k'),
        p = mid('p'),
        b = mid('b'),
        t = mid('t');
      put('h_coffin', f.x + 2.6, f.z - 1.6, 0.4, 0.9);
      put('h_skull_candle', f.x - 2.6, f.z - 2.6, 0, 1);
      flame(f.x - 2.6, 1.3, f.z - 2.6, 0.5);
      foe('minion', f.x, f.z - 1);
      foe('minion', p.x, p.z);
      foe('minion', p.x + 1.6, p.z - 2);
      w.chest(sp, p.x - 2.4, 0, p.z - 1.6, 1.4, 'crypt1', () => {
        w.give('stew');
        w.coins(12);
      });
      w.breakable(sp, 'barrel_large', p.x - 2.6, 0, p.z + 2.6, 0.8);
      w.breakable(sp, 'barrel_large', p.x + 2.8, 0, p.z + 2.8, 0.8);
      // two braziers open the first gate
      w.gate = gate(g.x, g.z);
      w.braziers = [
        [h.x - 1.4, h.z - 3.2],
        [h.x + 1.4, h.z - 3.2],
      ].map(([x, z]) => {
        put('column', x, z, 0, 0.9);
        const o = { on: false, x, z };
        w.thing(sp, {
          x,
          y: 0,
          z,
          r: 2.6,
          text: () => (w.S.items.lantern ? 'light the brazier' : 'an old brazier. You need a flame'),
          on: () => !o.on,
          use: () => w.light(o),
        });
        return o;
      });
      for (const [i, j] of [
        [-5, -3],
        [5, -3],
        [-5, 3.4],
        [5, 3.4],
      ])
        put('pillar', c.x + i, c.z + j);
      put('table_medium', c.x - 5.4, c.z);
      foe('warrior', c.x, c.z - 2);
      foe('minion', c.x + 3, c.z + 1);
      foe('minion', c.x - 3, c.z + 1);
      foe('bat', c.x + 1, c.z);
      // spikes
      w.spikes = own(new THREE.Group());
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const m = own(new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.7, 5), stone(0xb9b2c4)));
          m.position.set(sx, 0.85, sz);
          w.spikes.add(m);
        }
      w.spikes.position.set(t.x, -1.8, t.z);
      G.root.add(w.spikes);
      foe('warrior', k.x, k.z - 2);
      foe('minion', k.x, k.z + 2.6);
      w.chest(sp, k.x + 2, 0, k.z - 4, -0.6, 'cryptkey', () => w.give('key'), true);
      for (const [i, j] of [
        [2.6, 0],
        [2.8, 3.6],
        [-2, 4.4],
      ])
        w.breakable(sp, 'barrel_large', k.x + i, 0, k.z + j, 0.8);
      w.bossGate = gate(d.x, d.z);
      w.thing(sp, {
        x: d.x,
        y: 0,
        z: d.z + 1.4,
        r: 2.8,
        text: () => (w.S.items.key ? 'unlock the gate' : 'locked. There must be a key'),
        on: () => w.bossGate.c.on,
        use: () => w.openBossGate(),
      });
      put('h_coffin_decorated', b.x, b.z - 4.4, 0, 1.4);
      for (const o of [-6, 6]) {
        put('h_shrine_candles', b.x + o, b.z - 4, 0, 1.2);
        flame(b.x + o, 2.2, b.z - 4, 0.8, o < 0);
      }
      put('banner_triple_blue', b.x, b.z - 5.4, 0, 1, 0.8, 0);
      w.bossAt = { x: b.x, z: b.z - 1 };
      sp.boss = b;
    },
  );
  w.spaces.mine = room(
    w,
    'mine',
    [' ... ', '.....', '.. ..', ' ... ', '  S'],
    { ...cold, hemiTop: '#7fb8c8', mid: '#10202a', fog: '#10202a' },
    {
      floor: ['floor_dirt_large', 'floor_dirt_large_rocky'],
      wall: ['wall_cracked', 'wall_broken', 'wall'],
      torches: 6,
      song: 'deep',
    },
    (put, at, sp) => {
      for (const [x, z, n] of [
        [-8, -8.6, 0],
        [8.4, -8, 1],
        [0, -17, 2],
        [-8.6, -13, 3],
        [8, -13, 4],
      ])
        w.crystal(sp, x, z, n);
      sp.foes.push(
        new Foe('bat', -7, -10, w),
        new Foe('bat', 7, -10, w),
        new Foe('bat', 0, -15, w),
        new Foe('slime', 4, -14, w),
      );
      put('resource_stone', 4.6, -4.6, 0.6, 6);
      put('crates_stacked', -4.8, -4.4, 0.2, 0.9);
      put('wheelbarrow', -3, -14, 1, 6);
      w.chest(sp, 3.6, 0, -17, -0.3, 'mine', () => w.coins(25));
    },
  );
}
function gate(x, z) {
  const m = mesh('wall_gated', 1);
  m.position.set(x, 0, z);
  G.root.add(m);
  return { m, c: addBox(x, 0, z, 4, 4, 1, { nocam: true }) };
}
export function nameTag(text, y, parent, stroke = '#2a1a2e') {
  const l = label(text, { size: 0.62, w: 512, h: 84, stroke, fade: 1.5, parent });
  l.position.y = y;
  return l;
}
export { ss };
