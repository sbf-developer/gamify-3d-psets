// MOVIES. Tables are rooms, rows are cards, ids are keys you carry, and joins are the bridges between rooms.
import * as THREE from 'three';
import {
  G,
  V,
  cam,
  camera,
  setSky,
  freshRoot,
  rand,
  pick,
  clamp,
  angDiff,
  wait,
  tween,
  back,
  shake,
  input,
  cine,
  endCine,
} from './engine.js';
import { Character, Scatter, label, glow } from './assets.js';
import { Player } from './player.js';
import { puff, debris, ring, say, confetti, beam } from './fx.js';
import { stone, cyl, flame, fluid, arrow, motes } from './env.js';
import { hud } from './hud.js';
import { CODE } from './code.js';
import { sfx, setSong } from './audio.js';
import { MOVIE_LEVELS } from './moviedata.js';
export { MOVIE_LEVELS };

const ORDER = ['movies', 'stars', 'people', 'directors', 'ratings'],
  RAD = 25,
  RR = 8.6,
  CR = 7.4;
const INFO = {
  movies: { c: '#ffb52e', cols: 'id  title  year' },
  stars: { c: '#ff7a5e', cols: 'movie_id  person_id' },
  people: { c: '#4fd0b0', cols: 'id  name  birth' },
  directors: { c: '#c58bff', cols: 'movie_id  person_id' },
  ratings: { c: '#6fb1ff', cols: 'movie_id  rating  votes' },
};
const LINKS = [
  ['movies', 'stars', 'id = movie_id'],
  ['stars', 'people', 'person_id = id'],
  ['people', 'directors', 'id = person_id'],
  ['directors', 'ratings', 'movie_id = movie_id'],
  ['ratings', 'movies', 'movie_id = id'],
];
const at = n => {
  const a = (ORDER.indexOf(n) / 5) * 6.283 - 0.9;
  return V(Math.sin(a) * RAD, 0, -Math.cos(a) * RAD);
};
const KEYC = ['#ff8a75', '#ffd05a', '#7fe0a0', '#7cc4ff', '#d9a0ff', '#ffa8d0', '#b8e05a', '#8fe6e0'];

const wrap = (t, o) => {
  if (t.length <= 19) return [{ t, ...o }];
  const m = t.length / 2;
  let b = -1;
  for (let i = 0; i < t.length; i++) if (t[i] === ' ' && Math.abs(i - m) < Math.abs(b - m)) b = i;
  return b < 0
    ? [{ t, ...o }]
    : [
        { t: t.slice(0, b), ...o },
        { t: t.slice(b + 1), ...o },
      ];
};

export class Movies {
  get outer() {
    return CODE[this.q].text.split('\n').find(l => l.startsWith('SELECT')); // the outermost SELECT line
  }
  constructor(level, finish) {
    this.level = level;
    this.L = MOVIE_LEVELS[level];
    this.finish = finish;
    this.q = 'q' + (level + 1);
    this.show = { 4: 'title, year', 6: 'title, rating' }[level] || this.L.show;
  }
  async enter() {
    freshRoot();
    setSong('movies');
    hud.reset();
    this.hearts = 5;
    this.mist = 0;
    this.t0 = G.t;
    this.phase = 'intro';
    this.si = -1;
    this.rows = [];
    this.keys = [];
    this.kept = {};
    this.bags = { A: [], B: [] };
    this.ghosts = [];
    this.ghostT = 7;
    this.tokens = [];
    this.colors = new Map();
    setSky({
      top: '#120a33',
      mid: '#4a2a78',
      bot: '#0c2a4a',
      sun: [-20, 34, 14],
      sunCol: '#cdb8ff',
      sunI: 1.9,
      hemiTop: '#8f7fd8',
      hemiBot: '#2f5a7a',
      hemiI: 1.9,
      fog: '#3a2468',
      near: 45,
      far: 140,
      stars: 1.3,
      exp: 1.1,
    });
    this.build();
    const p = (this.p = G.player = new Player());
    p.floorY = -6;
    p.place(0, 0, 4.6, Math.PI);
    this.arrow = arrow();
    hud.hearts(5);
    hud.show(true);
    hud.code(this.q);
    hud.big(this.L.name, this.L.blurb, 2.6);
    this.screenText(['The client wants', this.L.ask]);
    p.locked = true;
    cam.look.set(0, 6, 0);
    cam.pitch = 0.36;
    await cine(V(0, 9, 19), V(0, 7.5, 0), 0.01, 2.3);
    endCine();
    p.locked = false;
    this.next();
  }
  build() {
    const s = new Scatter();
    fluid({ y: -5, r: 150, a: '#0a1740', b: '#143f78', c: '#2f7fb4', scale: 0.09, speed: 0.1, hot: 0.8 });
    const segs = (this.segs = []);
    this.links = [];
    const plate = (c, r) => {
      const m = cyl(r, r - 0.6, 1.2, stone(0x5f5275), 28);
      m.position.set(c.x, -0.67, c.z);
      G.root.add(m);
      const u = cyl(r - 1.4, r * 0.35, 5, stone(0x453a5c), 10);
      u.position.set(c.x, -3.7, c.z);
      G.root.add(u);
    };
    plate(V(), CR);
    for (let x = -1; x <= 1; x++)
      for (let z = -1; z <= 1; z++) if (x * x + z * z < 2) s.put('floor_wood_large_dark', x * 4, 0, z * 4);
    this.rooms = {};
    for (const n of ORDER) {
      const c = at(n),
        I = INFO[n],
        out = Math.atan2(c.x, c.z);
      plate(c, RR);
      this.rooms[n] = { n, c, out };
      const loc = (x, z) => [c.x + Math.cos(out) * x + Math.sin(out) * z, c.z - Math.sin(out) * x + Math.cos(out) * z];
      const put = (name, x, y, z, r = 0, sc = 1) => {
        const [X, Z] = loc(x, z);
        s.put(name, X, y, Z, out + r, sc);
        return [X, Z];
      };
      for (let x = -1; x <= 1; x++)
        for (let z = -1; z <= 1; z++) put('floor_tile_large', x * 4, 0, z * 4, pick([0, 1, 2, 3]) * 1.5708, 0.995);
      for (const [k, x] of [
        ['wall_shelves', -4],
        ['wall_archedwindow_gated', 0],
        ['wall_shelves', 4],
      ])
        put(k, x, 0, 7.4 - Math.abs(x) * 0.22, Math.PI + (x ? Math.sign(x) * 0.42 : 0));
      put('banner_triple_' + (['movies', 'stars', 'ratings'].includes(n) ? 'red' : 'blue'), 0, 0.5, 7.4, Math.PI);
      for (const x of [-1, 1]) {
        put('pillar_decorated', x * 7.3, 0, 3.4, Math.PI, 0.8);
        const [a, b] = put('torch_lit', x * 7.3, 3.7, 3.4, 0, 1.3);
        flame(a, 4.7, b, 1.1, x > 0);
      }
      put(pick(['trunk_large_A', 'crates_stacked', 'barrel_small_stack']), -5.8, 0, 5.2, 2.5, 0.85);
      put(pick(['chest_gold', 'table_medium', 'box_large']), 5.8, 0, 5.2, 3.6, 0.8);
      const l = label(
        [
          { t: n, size: 0.88 },
          { t: I.cols, mono: true, size: 0.5, c: '#fff3da' },
        ],
        { size: 2.5, w: 560, h: 210, fade: 5, stroke: '#1a1030', color: I.c },
      );
      {
        const [lx, lz] = loc(0, 7.2);
        l.position.set(lx, 6.6, lz);
      }
      const g = glow(I.c, 15, 0.16);
      g.position.set(c.x, 3, c.z);
      this.rooms[n].l = l;
      segs.push([V(), c, 1.7]);
    }
    for (const [a, b, t] of LINKS) {
      const A = at(a),
        B = at(b);
      segs.push([A, B, 1.7]);
      const m = A.clone().lerp(B, 0.5),
        l = label({ t, mono: true }, { size: 0.8, w: 460, h: 76, fade: 4, stroke: '#1a1030', color: '#fff3da' });
      l.position.set(m.x, 3.1, m.z);
      l.visible = false; // shown while its join is the one being run
      this.links.push({ a, b, l });
    }
    for (const [a, b] of segs) {
      const d = b.clone().sub(a),
        len = d.length(),
        ry = Math.atan2(d.x, d.z),
        r0 = a.lengthSq() < 1 ? CR : RR;
      for (let q = r0 - 0.4; q < len - RR + 0.5; q += 2) {
        const p = a.clone().addScaledVector(d, (q + 0.8) / len);
        s.put('floor_wood_large', p.x, -0.03, p.z, ry, [0.84, 1, 0.5]);
      }
      for (const e of [-1, 1])
        for (let q = r0; q < len - RR; q += 3) {
          const p = a.clone().addScaledVector(d, q / len);
          s.put('column', p.x + Math.cos(ry) * 1.7 * e, -0.9, p.z - Math.sin(ry) * 1.7 * e, ry, 0.9);
        }
    }
    for (let i = 0; i < 40; i++) {
      const a = rand(6.28),
        r = rand(55, 125),
        h = rand(-6, 30);
      s.put(
        pick(['shelves', 'wall_shelves', 'crates_stacked', 'pillar', 'trunk_large_A', 'table_long']),
        Math.sin(a) * r,
        h,
        Math.cos(a) * r,
        rand(6),
        rand(1.4, 2.8),
        rand(-0.4, 0.4),
        rand(-0.4, 0.4),
      );
    }
    s.build();
    motes(0xb9a0ff, 30, 24, 7);
    G.colliders.push({
      k: 'f',
      on: true,
      floor: true,
      y: -1,
      h: 1,
      fn: (x, z, r) => {
        if (Math.hypot(x, z) < CR + r) return true;
        for (const n of ORDER) {
          const c = this.rooms[n].c;
          if (Math.hypot(x - c.x, z - c.z) < RR + r) return true;
        }
        for (const [a, b, w] of segs) {
          const dx = b.x - a.x,
            dz = b.z - a.z,
            k = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
          if (Math.hypot(x - a.x - dx * k, z - a.z - dz * k) < w + r) return true;
        }
        return false;
      },
    });
    // projector and screen
    const b = cyl(1.2, 1.6, 1, stone(0x7a6a94), 8);
    b.position.y = 0.5;
    G.root.add(b);
    const pr = new THREE.Group(),
      bm = new THREE.MeshStandardMaterial({ color: 0x3b2f55, roughness: 0.4, metalness: 0.4 }),
      box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1, 1.6), bm);
    pr.add(box);
    this.reels = [];
    for (const z of [-0.55, 0.55]) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(0.52, 0.12, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0xffb52e, roughness: 0.4 }),
      );
      r.rotation.y = Math.PI / 2;
      r.position.set(0, 1, z);
      for (let i = 0; i < 3; i++) {
        const q = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 0.1), bm);
        q.rotation.z = i * 1.047;
        r.add(q);
      }
      pr.add(r);
      this.reels.push(r);
    }
    pr.position.y = 1.55;
    pr.traverse(o => {
      if (o.isMesh) o.castShadow = true;
    });
    G.root.add(pr);
    this.proj = pr;
    G.colliders.push({ k: 'c', x: 0, y: 0, z: 0, r: 1.5, h: 2.4, on: true });
    this.cone = new THREE.Mesh(
      new THREE.CylinderGeometry(4.6, 0.25, 6, 4, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfff0c0,
        transparent: true,
        opacity: 0.09,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.cone.position.y = 5.2;
    this.cone.rotation.y = 0.785;
    G.root.add(this.cone);
    this.screen = label([''], {
      size: 6.2,
      w: 1024,
      h: 512,
      bg: '#fff3da',
      color: '#2a1a2e',
      border: '#ffb52e',
      radius: 30,
      pad: 34,
    });
    this.screen.position.y = 10.6;
    this.path = Array.from({ length: 7 }, () => glow(0xffd98a, 1.7, 0));
    this.path.forEach(g => {
      g.position.y = 0.6;
    });
  }
  camBlocked(q) {
    // the curved back wall of each room
    if (q.y > 4.4) return false;
    return ORDER.some(n => {
      const { c, out } = this.rooms[n],
        dx = q.x - c.x,
        dz = q.z - c.z,
        d = Math.hypot(dx, dz);
      return d > 6.6 && d < 9.4 && Math.abs(angDiff(Math.atan2(dx, dz), out)) < 0.95;
    });
  }
  screenText(l) {
    const a = [].concat(l);
    this.screen.userData.set(a.map((t, i) => ({ t, size: i ? 0.62 : 0.5, c: i ? '#2a1a2e' : '#a8481f' })));
  }
  color(id) {
    if (!this.colors.has(id)) this.colors.set(id, KEYC[this.colors.size % KEYC.length]);
    return this.colors.get(id);
  }
  has(id) {
    return this.keys.includes(id);
  }
  face(v, room) {
    const st = this.S,
      vis = k => this.keys.includes(v[k]) || (st?.both && (this.bags.A.includes(v[k]) || this.bags.B.includes(v[k])));
    const note = k => ({
      t: this.L.names[(k === 'person_id' ? 'p' : 'm') + v[k]] || '',
      size: 0.62,
      c: '#7a5f6e',
      weight: 500,
    });
    const id = k => ({
      t: `${k} ${v[k]}`,
      mono: true,
      size: 0.62,
      c: '#2a1a2e',
      bg: vis(k) && this.colors.has(v[k]) ? this.color(v[k]) : '#e4d3b8',
    });
    if (room === 'movies')
      return [...wrap(v.title, { size: 0.78 }), { t: String(v.year), size: 0.72, c: '#a8481f' }, id('id')];
    if (room === 'people')
      return [
        { t: v.name, size: 0.78 },
        { t: v.birth ? 'born ' + v.birth : 'birth NULL', size: 0.66, c: '#a8481f' },
        id('id'),
      ];
    if (room === 'ratings')
      return [{ t: 'rating ' + v.rating.toFixed(1), size: 0.82 }, id('movie_id'), note('movie_id')];
    return [id('movie_id'), note('movie_id'), id('person_id'), note('person_id')];
  }
  async next() {
    this.si++;
    const S = (this.S = this.L.steps[this.si]);
    if (!S) {
      this.S = null;
      this.center();
      return;
    }
    const was = this.R?.n;
    this.R = this.rooms[S.room];
    for (const k of this.links) k.l.visible = [k.a, k.b].includes(was) && [k.a, k.b].includes(S.room);
    this.clear();
    this.phase = 'go';
    this.combo = 0;
    if (!S.both) {
      if (S.room === 'people' && !S.join) this.setKeys([]);
    }
    this.plan(`Go to the *${S.room}* room`);
    hud.flushHl();
    hud.hl(this.q, S.clause, S.why, 3);
    this.stat();
    const n = S.rows.length,
      order = S.rows.map((_, i) => i).sort(() => Math.random() - 0.5);
    await wait(0.25);
    this.rows = order.map((i, k) => {
      const r = S.rows[i],
        g = new THREE.Group();
      const base = cyl(0.42, 0.62, 0.5, stone(0x8b7ba6), 8);
      base.position.y = 0.25;
      g.add(base);
      const rg = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.05, 6, 24),
        new THREE.MeshBasicMaterial({ color: INFO[S.room].c, toneMapped: false }),
      );
      rg.rotation.x = Math.PI / 2;
      rg.position.y = 0.55;
      g.add(rg);
      const f = this.face(r.v, S.room);
      const card = label(f, {
        parent: g,
        size: f.length * 0.56 + 0.25,
        w: 420,
        h: f.length * 84 + 34,
        bg: '#fff3da',
        color: '#2a1a2e',
        border: INFO[S.room].c,
        pad: 18,
      });
      card.center.set(0.5, 0);
      card.position.y = 1;
      G.root.add(g);
      const o = { ...r, g, card, rg, a: (k / n) * 6.283, pos: g.position, live: true, born: G.t + k * 0.07 };
      this.place(o, 0);
      g.scale.setScalar(0.01);
      return o;
    });
  }
  place(o, dt) {
    const sp = 0.07 + this.level * 0.016;
    o.a += sp * dt * (this.si % 2 ? -1 : 1);
    const c = this.R.c;
    o.pos.set(c.x + Math.sin(o.a) * 5, 0, c.z + Math.cos(o.a) * 5);
  }
  clear() {
    for (const o of this.rows) {
      if (!o.live) continue;
      o.live = false;
      tween(0.35, k => {
        o.g.position.y = -k * 3;
        o.g.scale.setScalar(1 - k);
      }).then(() => o.g.removeFromParent());
    }
    this.rows = [];
  }
  stat() {
    const S = this.S;
    if (!S) {
      hud.stat('');
      this.vars();
      return;
    }
    const all = this.rows.filter(r => r.ok).length || S.rows.filter(r => r.ok).length,
      got = this.rows.filter(r => r.ok && !r.live).length;
    hud.stat(this.phase === 'pick' ? `Rows kept *${got} / ${all}*` : '');
    this.vars();
  }
  // The query as a to-do list in plain words.
  plan(where, now = this.si) {
    const o = this.L.order,
      last = o
        ? 'Put them in order'
        : this.L.agg === 'COUNT'
          ? 'Count them'
          : this.L.agg
            ? 'Work out the average'
            : null;
    hud.quest(this.L.ask, [...this.L.steps.map(q => q.goal), ...(last ? [last] : []), 'Show the result'], now, where);
  }
  name(id, k = this.keyName) {
    return this.L.names[(k === 'person_id' ? 'p' : 'm') + id] || '';
  }
  vars() {
    const b = this.bags,
      v = [];
    if (this.S?.both) {
      b.A.forEach(id => v.push({ k: 'A  ' + this.name(id, 'movie_id').slice(0, 22), v: id, c: this.color(id) }));
      b.B.forEach(id => v.push({ k: 'B  ' + this.name(id, 'movie_id').slice(0, 22), v: id, c: this.color(id) }));
    } else
      this.keys
        .slice(0, 9)
        .forEach(id => v.push({ k: this.name(id).slice(0, 22) || this.keyName, v: id, c: this.color(id) }));
    hud.vars(v, !!this.S?.both);
  }
  setKeys(ids, name) {
    this.keys = [...new Set(ids)];
    this.keyName = name;
    this.keys.forEach(i => this.color(i));
    this.tokens.forEach(t => t.removeFromParent());
    this.tokens = this.keys.slice(0, 8).map(id => {
      const t = label(
        { t: this.name(id).slice(0, 18) || String(id), size: 0.8 },
        { size: 0.36, w: 300, h: 66, bg: this.color(id), color: '#2a1a2e', radius: 26, pad: 6 },
      );
      return t;
    });
    this.vars();
  }
  aimed() {
    const p = this.p;
    let b = null,
      bs = 1e9;
    for (const o of this.rows) {
      if (!o.live) continue;
      const dx = o.pos.x - p.pos.x,
        dz = o.pos.z - p.pos.z,
        d = Math.hypot(dx, dz);
      if (d > 3.8) continue;
      const a = Math.atan2(dx, dz),
        s = d + Math.min(Math.abs(angDiff(a, p.heading)), Math.abs(angDiff(a, cam.yaw + Math.PI))) * 1.7;
      if (s < bs) {
        bs = s;
        b = o;
      }
    }
    return b;
  }
  onAttackPress() {
    const g = this.ghostInReach(),
      o = this.phase === 'pick' || this.phase === 'order' ? this.aimed() : null;
    if (g && (!o || g.d < 6)) {
      this.banish(g);
      return true;
    }
    if (o) {
      this.phase === 'pick' ? this.take(o) : this.sortHit(o);
      return true;
    }
    if (this.phase === 'select' && this.p.pos.length() < 4.4) {
      this.project();
      return true;
    }
    return false;
  }
  // The nearest ghost that is close, or that the player is roughly looking at. One click is enough to hit it.
  ghostInReach() {
    let best = null;
    for (const g of this.ghosts) {
      const dx = g.pos.x - this.p.pos.x,
        dz = g.pos.z - this.p.pos.z;
      g.d = Math.hypot(dx, dz);
      const off = Math.abs(angDiff(Math.atan2(dx, dz), cam.yaw + Math.PI));
      if ((g.d < 6 || (g.d < 16 && off < 0.5)) && (!best || g.d < best.d)) best = g;
    }
    return best;
  }
  banish(g) {
    const p = this.p,
      at = g.pos.clone().setY(g.pos.y + 1.2);
    p.heading = Math.atan2(g.pos.x - p.pos.x, g.pos.z - p.pos.z);
    p.ch.shot('Spellcast_Shoot', { speed: 2 });
    sfx.zap();
    sfx.smash();
    beam(p.pos.clone().setY(p.pos.y + 1.4), at, 0xd9c0ff, 0.4, 0.14);
    G.hitstop = 0.06;
    shake(0.4);
    puff(at, { n: 34, color: [0xb58cff, 0xffffff], speed: 7, up: 5 });
    say(at.clone().setY(at.y + 1.8), 'NOT NULL', { color: '#d9c0ff', size: 1.2 });
    g.ch.remove();
    g.tag.removeFromParent();
    this.ghosts = this.ghosts.filter(q => q !== g);
  }
  bad(t, find) {
    this.mist++;
    this.combo = 0;
    this.hearts--;
    hud.hearts(this.hearts);
    hud.flash();
    sfx.bad();
    shake(0.4);
    hud.toast(t, 'bad', 4.8);
    hud.hlNow(this.q, find, t, 3);
    if (this.hearts <= 0) this.lose();
  }
  async lose() {
    if (this.phase === 'end') return;
    this.phase = 'end';
    this.p.locked = true;
    this.p.ch.shot('Death_A', { hold: true });
    hud.big('Crashed', 'The query returned nothing', 2);
    await wait(2);
    this.finish({ lost: true });
  }
  onHurt() {
    if (this.phase === 'end') return;
    this.hearts--;
    hud.hearts(this.hearts);
    hud.flash();
    if (this.hearts <= 0) this.lose();
  }
  fill(t, v) {
    return t.replace(/\{(\w+)\}/g, (_, k) =>
      v[k] == null ? 'NULL' : typeof v[k] === 'number' && k === 'rating' ? v[k].toFixed(1) : v[k],
    );
  }
  take(o, auto) {
    const S = this.S;
    if (!auto) {
      this.p.heading = Math.atan2(o.pos.x - this.p.pos.x, o.pos.z - this.p.pos.z);
      this.p.ch.shot('Spellcast_Shoot', { speed: 1.7 });
      sfx.zap();
      beam(this.p.pos.clone().setY(1.4), o.pos.clone().setY(1.8), INFO[S.room].c);
    }
    if (!o.ok) {
      let t = this.fill(S.no, o.v);
      if (S.both)
        t = this.bags.A.includes(o.v.id)
          ? `id ${o.v.id} is in list A but not in list B. \`AND\` needs both.`
          : `id ${o.v.id} is in list B but not in list A. \`AND\` needs both.`;
      if (!o.card.nudge) {
        o.card.nudge = true;
        tween(0.4, k => {
          o.card.position.x = Math.sin(k * 25) * 0.3 * (1 - k);
        }).then(() => {
          o.card.nudge = false;
        });
      }
      this.bad(t, S.clause);
      return;
    }
    o.live = false;
    this.combo++;
    sfx.good(this.combo);
    sfx.pick(this.combo + 4);
    ring(o.pos, { r: 2.4, color: INFO[S.room].c });
    puff(o.pos.clone().setY(1.6), { n: 18, color: [INFO[S.room].c, '#ffffff'], speed: 5, up: 4 });
    const from = o.g.position.clone();
    tween(0.4, k => {
      o.g.position.lerpVectors(from, this.p.pos, k);
      o.g.position.y = Math.sin(k * 3) * 2;
      o.g.scale.setScalar(1 - k * 0.95);
    }).then(() => o.g.removeFromParent());
    hud.hlSoon(
      this.q,
      S.clause,
      S.join
        ? `Match: \`${S.room}.${this.joinCol(o.v)}\` is an id you carry. The \`${/\bIN\b/.test(S.clause[0]) ? 'IN' : 'JOIN'}\` keeps this row.`
        : S.why,
      1.1,
    );
    this.stat();
    const left = this.rows.filter(r => r.live && r.ok);
    if (!left.length) {
      this.done();
      return;
    }
    if (!auto && S.join && this.combo >= 2 && left.length) {
      this.phase = 'auto';
      hud.toast('Same rule for every row. The rest follow by themselves.', 'good', 2.5);
      left.forEach((r, i) =>
        wait(0.25 + i * 0.18).then(() => {
          if (r.live) this.take(r, true);
        }),
      );
    }
  }
  joinCol(v) {
    const k = Object.keys(v).find(k => /id$/.test(k) && this.has(v[k]));
    return k || 'id';
  }
  async done() {
    const S = this.S,
      ok = S.rows.filter(r => r.ok).map(r => r.v);
    this.phase = 'wait';
    (this.kept[S.room] ||= []).push(...ok);
    this.last = { room: S.room, ok };
    sfx.gong();
    shake(0.2);
    if (S.key) {
      const ids = ok.map(v => v[S.key]);
      this.setKeys(ids, S.room === 'people' || S.key === 'person_id' ? 'person_id' : 'movie_id');
      if (S.bag) {
        this.bags[S.bag] = [...new Set(ids)];
      }
      if (new Set(ids).size < ids.length)
        hud.toast(
          `${ids.length} rows, but only ${new Set(ids).size} different ids. \`IN\` does not care about repeats.`,
          'info',
          4.5,
        );
    }
    const n = ok.length;
    say(this.p.pos.clone().setY(3.6), S.bag ? `list ${S.bag}: ${n} ids` : `${n} row${n > 1 ? 's' : ''} kept`, {
      color: INFO[S.room].c,
      size: 1.3,
    });
    this.clear();
    await wait(0.9);
    this.next();
  }
  // ----- middle stage -----
  items() {
    const L = this.L,
      m = this.last;
    if (m.room !== 'ratings' || L.agg) return m.ok;
    const by = Object.fromEntries(m.ok.map(r => [r.movie_id, r.rating]));
    return [...new Map(this.kept.movies.map(v => [v.id, { ...v, rating: by[v.id] }])).values()];
  }
  center() {
    const L = this.L;
    this.R = { c: V() };
    this.setKeys([]);
    if (!L.order) {
      this.phase = 'select';
      this.plan(
        L.agg
          ? `Bring the rows to the projector in the middle. \`${L.agg}\` turns them into *one number*.`
          : 'Go to the projector in the middle. `SELECT` decides which columns it shows.',
      );
      hud.hl(
        this.q,
        this.outer,
        L.agg
          ? `\`${L.agg}\` turns ${this.last.ok.length} rows into one number.`
          : '`SELECT` is written first, but it is the last thing to explain: which columns do we show?',
        3,
      );
      return;
    }
    const o = L.order;
    this.phase = 'order';
    this.plan(
      `Hit the cards on the middle stage in the order of \`${o.text}\`.` + (o.limit ? ` Stop after *${o.limit}*.` : ''),
    );
    hud.hl(
      this.q,
      o.text.split(' ').slice(0, 3).join(' '),
      o.desc ? '`DESC` means highest first.' : 'Without `DESC` the lowest value comes first, and text goes A to Z.',
      3,
    );
    const dir = o.desc ? -1 : 1,
      items = this.items();
    this.sorted = [...items].sort((a, b) => {
      for (let i = 0; i < o.cols.length; i++) {
        const x = a[o.cols[i]],
          y = b[o.cols[i]];
        if (x !== y) return (x < y ? -1 : 1) * (i === 0 ? dir : 1);
      }
      return 0;
    });
    this.pos = 0;
    this.rows = items.map((v, k) => {
      const g = new THREE.Group(),
        base = cyl(0.42, 0.62, 0.5, stone(0x8b7ba6), 8);
      base.position.y = 0.25;
      g.add(base);
      const col = o.cols[0],
        big = col === 'rating' ? 'rating ' + v.rating.toFixed(1) : col === 'birth' ? 'born ' + v.birth : String(v[col]),
        f =
          col === 'title'
            ? [...wrap(v.title, { size: 0.8 }), { t: String(v.year), size: 0.6, c: '#a8481f' }]
            : [{ t: big, size: 0.86, c: '#a8481f' }, ...wrap(v.title || v.name, { size: 0.74 })];
      const card = label(f, {
        parent: g,
        size: f.length * 0.62 + 0.3,
        w: 420,
        h: f.length * 82 + 40,
        bg: '#fff3da',
        color: '#2a1a2e',
        border: '#ffb52e',
        pad: 18,
      });
      card.center.set(0.5, 0);
      card.position.y = 1;
      const a = (k / items.length) * 6.283 + 0.4;
      g.position.set(Math.sin(a) * 5.2, 0, Math.cos(a) * 5.2);
      g.scale.setScalar(0.01);
      G.root.add(g);
      return { v, g, card, pos: g.position, live: true, a: k, born: G.t + 0.2 + k * 0.08, still: true, ok: true };
    });
  }
  sortHit(o) {
    const L = this.L,
      w = this.sorted[this.pos],
      c = L.order.cols;
    this.p.heading = Math.atan2(o.pos.x - this.p.pos.x, o.pos.z - this.p.pos.z);
    this.p.ch.shot('Spellcast_Shoot', { speed: 1.7 });
    sfx.zap();
    beam(this.p.pos.clone().setY(1.4), o.pos.clone().setY(1.8), 0xffb52e);
    if (o.v !== w) {
      const x = o.v[c[0]],
        y = w[c[0]],
        nm = v => v.title || v.name;
      const F = q => (c[0] === 'rating' ? q.toFixed(1) : q);
      this.bad(
        x === y
          ? `Same rating (${F(x)}), so the title decides. ${nm(w)} comes before ${nm(o.v)}.`
          : c[0] === 'title'
            ? `Alphabetical: "${y}" comes before "${x}".`
            : `${nm(w)} has ${F(y)} and comes before ${F(x)}.`,
        L.order.text.split(' ')[0],
      );
      return;
    }
    o.live = false;
    this.pos++;
    this.combo++;
    sfx.good(this.pos);
    ring(o.pos, { r: 2.4, color: 0xffb52e });
    puff(o.pos.clone().setY(1.6), { n: 18, color: [0xffb52e, 0xffffff], speed: 5, up: 4 });
    const f = o.g.position.clone(),
      to = V(0, 9, 0);
    say(o.pos.clone().setY(3.5), '#' + this.pos, { color: '#ffd98a', size: 1.4 });
    tween(0.55, k => {
      o.g.position.lerpVectors(f, to, k);
      o.g.scale.setScalar(1 - k * 0.9);
    }).then(() => o.g.removeFromParent());
    this.screenText([this.L.ask, ...this.sorted.slice(0, this.pos).map(v => v.title || v.name)].slice(0, 7));
    const lim = L.order.limit || this.sorted.length;
    if (this.pos >= lim) {
      this.phase = 'wait';
      const rest = this.rows.filter(r => r.live);
      if (rest.length) {
        hud.hl(this.q, 'LIMIT', `\`LIMIT ${lim}\` cuts here. ${rest.map(r => r.v.title).join(', ')} is dropped.`, 3);
        hud.toast(`\`LIMIT ${lim}\`: the rest is cut`, 'info');
        sfx.smash();
        rest.forEach(r => {
          debris(r.pos.clone().setY(1), { n: 16, color: [0xfff3da, 0x8b7ba6], size: 0.4 });
          r.live = false;
          r.g.removeFromParent();
        });
      }
      wait(1.1).then(() => {
        this.phase = 'select';
        this.plan(`Go to the projector. It shows only \`${this.show}\`.`, this.L.steps.length + 1);
        hud.hl(this.q, this.outer, 'Last step: `SELECT` picks the columns to show.', 2.5);
      });
    }
  }
  async project() {
    const L = this.L;
    this.phase = 'end';
    this.p.locked = true;
    this.time = Math.round(G.t - this.t0);
    const f = v => (typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(1) : String(v));
    const rows = L.out.map(r => (L.agg === 'AVG' ? r[0].toFixed(2) : r.map(f).join('   ')));
    this.p.ch.shot('Use_Item', { speed: 1.4 });
    sfx.portal();
    this.go = true;
    tween(0.8, k => {
      this.cone.material.opacity = 0.09 + k * 0.12;
    });
    cine(V(0, 8, 21), V(0, 8.6, 0), 1.3, 12);
    await wait(0.9);
    sfx.win();
    shake(0.3);
    this.screenText([L.agg ? `${L.show} of ${this.last.ok.length} rows` : this.show, ...rows.slice(0, 6)]);
    hud.hlNow(
      this.q,
      'SELECT',
      L.agg
        ? 'Many rows in, one number out.'
        : `Only \`${this.show}\` is shown. Everything else was just for finding it.`,
      4,
    );
    hud.objective('', '');
    hud.stat('');
    this.p.ch.shot('Cheer');
    for (let i = 0; i < 3; i++) {
      confetti(V(rand(-6, 6), 12, rand(-2, 5)));
      await wait(0.9);
    }
    hud.toast(`On the full database your query returns ${L.full}.`, 'info', 4);
    await wait(1.6);
    this.finish({
      title: L.name,
      stars: this.mist === 0 ? 3 : this.mist <= 2 ? 2 : 1,
      time: this.time,
      mist: this.mist,
      recap: L.recap,
    });
  }
  spawnGhost() {
    const c = this.p.pos,
      a = rand(6.28),
      ch = new Character('skeleton_mage', { shadow: false });
    ch.ghost(0.55);
    ch.tint(0x8f4fff, 0.8);
    ch.obj.position.set(c.x + Math.sin(a) * 14, 0.8, c.z + Math.cos(a) * 14);
    ch.play('Spellcasting');
    const tag = label('NULL', { size: 0.8, w: 220, h: 80, stroke: '#2a1a2e', color: '#d9c0ff' });
    this.ghosts.push({ ch, tag, pos: ch.obj.position, t: rand(6) });
    sfx.rise();
    if (!this.toldGhost) {
      this.toldGhost = true;
      hud.toast('A NULL ghost is coming. Look at it and click.', 'info', 4);
    }
  }
  update(dt) {
    const p = this.p;
    let pr = false;
    this.arrow.visible = false;
    this.proj.rotation.y = Math.atan2(camera.position.x, camera.position.z);
    this.reels.forEach(r => {
      r.rotation.x += dt * (this.go ? 9 : 0.8);
    });
    this.screen.position.y = 10.6 + Math.sin(G.t * 0.8) * 0.15;
    const near = camera.position.distanceTo(this.screen.position);
    this.screen.material.opacity = this.phase === 'end' ? 1 : clamp((near - 8) / 8, 0.1, 1);
    for (const o of this.rows) {
      if (!o.live) continue;
      if (!o.still) this.place(o, dt);
      const k = clamp((G.t - o.born) / 0.4, 0.01, 1);
      o.g.scale.setScalar(back(k));
      o.card.position.y = 1 + Math.sin(G.t * 2 + o.a) * 0.08;
      o.card.material.opacity = clamp((camera.position.distanceTo(o.pos) - 5.5) / 4, 0, 1);
    }
    if (this.phase === 'go' && p.pos.distanceTo(this.R.c) < RR - 0.6) {
      this.phase = 'pick';
      const S = this.S;
      this.plan(`Keep every row where \`${S.need}\``);
      if (S.room === 'stars' && !this.toldNotes) {
        this.toldNotes = true;
        hud.toast('The small names are only there to help you. The real table has nothing but ids.', 'info', 6);
      }
      this.stat();
      sfx.gong();
      ring(this.R.c, { r: 8, color: INFO[S.room].c, dur: 0.8 });
      hud.hl(this.q, S.clause, S.why, 2.5);
      if (S.both) hud.toast('Compare each id with list A and list B in the bottom left corner', 'info', 5);
    }
    if (this.phase === 'pick' || this.phase === 'order') {
      const o = this.aimed();
      if (o) {
        this.arrow.visible = true;
        this.arrow.material.color.set('#ffffff');
        this.arrow.position.set(o.pos.x, 1.9 + o.card.scale.y + Math.sin(G.t * 8) * 0.12, o.pos.z);
        hud.prompt('Click', this.phase === 'pick' ? 'keep this row' : `number ${this.pos + 1} in the order`);
        pr = true;
      }
      if (this.phase === 'pick' && !o && p.pos.distanceTo(this.R.c) > RR + 1) this.guide(this.R.c);
    }
    if (this.phase === 'go') this.guide(this.R.c);
    else if ((this.phase === 'select' || this.phase === 'order') && p.pos.length() > CR) this.guide(V());
    else
      this.path.forEach(g => {
        g.material.opacity = 0;
      });
    if (this.phase === 'select' && p.pos.length() < 4.4) {
      hud.prompt('Click', `run \`SELECT ${this.show}\``);
      pr = true;
      if (input.hit('use')) this.project();
    }
    const gh = this.ghostInReach();
    if (gh && (!pr || gh.d < 6)) {
      hud.prompt('Click', 'banish the ghost');
      pr = true;
      this.arrow.visible = true;
      this.arrow.material.color.set('#d9a0ff');
      this.arrow.position.set(gh.pos.x, gh.pos.y + 4 + Math.sin(G.t * 8) * 0.12, gh.pos.z);
    }
    if (!pr) hud.prompt(null);
    this.tokens.forEach((t, i) => {
      const a = G.t * 1.3 + (i / this.tokens.length) * 6.283;
      t.position.set(
        p.pos.x + Math.sin(a) * 1.35,
        p.pos.y + 1.1 + Math.sin(a * 2 + i) * 0.15,
        p.pos.z + Math.cos(a) * 1.35,
      );
      t.material.opacity = 0.95;
    });
    p.maxSpeed = this.phase === 'go' || this.phase === 'select' ? 11 : 8.6;
    if (this.level >= 2 && this.phase !== 'end' && this.phase !== 'intro') {
      this.ghostT -= dt;
      if (this.ghostT < 0 && this.ghosts.length < (this.level > 7 ? 2 : 1)) {
        this.ghostT = rand(15, 22);
        this.spawnGhost();
      }
    }
    for (const g of this.ghosts) {
      g.ch.update(dt);
      g.t += dt;
      const d = p.pos.clone().sub(g.pos).setY(0),
        l = d.length();
      if (l > 0.1) {
        g.pos.addScaledVector(d.normalize(), Math.min(3.4, 2.4 + this.level * 0.08) * dt);
        g.ch.obj.rotation.y = Math.atan2(d.x, d.z);
      }
      g.pos.y = 0.7 + Math.sin(g.t * 3) * 0.3;
      g.tag.position.set(g.pos.x, g.pos.y + 3, g.pos.z);
      if (Math.random() < 0.3) puff(g.pos.clone().setY(1), { n: 1, color: 0x8f4fff, speed: 1, size: 0.5, grav: -1 });
      if (l < 1.2 && this.phase !== 'end' && p.inv <= 0) {
        p.hurt(g.pos, 10);
        g.pos.addScaledVector(d, -5);
        hud.toast('NULL means "no value". It never equals anything.', 'info', 3);
      }
    }
  }
  // Keep the hero on the floors and bridges, as if they had an invisible rail.
  constrain(p) {
    const edge = 0.35;
    let best = null,
      bd = Infinity;
    const offer = (x, z) => {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) {
        bd = d;
        best = [x, z];
      }
    };
    const disc = (c, r) => {
      const dx = p.x - c.x,
        dz = p.z - c.z,
        k = Math.min(1, (r - edge) / (Math.hypot(dx, dz) || 1));
      offer(c.x + dx * k, c.z + dz * k);
    };
    disc(V(), CR);
    for (const n of ORDER) disc(this.rooms[n].c, RR);
    for (const [a, b, w] of this.segs) {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1),
        x = a.x + dx * t,
        z = a.z + dz * t,
        k = Math.min(1, (w - edge) / (Math.hypot(p.x - x, p.z - z) || 1));
      offer(x + (p.x - x) * k, z + (p.z - z) * k);
    }
    if (bd > 0.001) [p.x, p.z] = best;
  }
  // The next points to walk to: the start of the right bridge, then the room it leads to.
  route(to) {
    const p = this.p.pos,
      mid = { c: V(), r: CR, i: -1 },
      nodes = [mid, ...ORDER.map((n, i) => ({ c: this.rooms[n].c, r: RR, i }))],
      goal = nodes.find(n => n.c.distanceTo(to) < 0.1),
      here = nodes.find(n => Math.hypot(p.x - n.c.x, p.z - n.c.z) < n.r);
    const joined = (a, b) => a === mid || b === mid || [1, 4].includes((a.i - b.i + 5) % 5);
    if (here === goal) return [to];
    if (!here) {
      // on a bridge: walk on to the goal if it ends there, otherwise to its nearer useful end
      const off = ([a, b]) => {
        const d = b.clone().sub(a),
          t = clamp(p.clone().sub(a).dot(d) / d.lengthSq(), 0, 1);
        return a.clone().addScaledVector(d, t).setY(p.y).distanceTo(p);
      };
      const s = this.segs.reduce((m, q) => (off(q) < off(m) ? q : m)),
        ends = nodes.filter(n => n.c.distanceTo(s[0]) < 0.1 || n.c.distanceTo(s[1]) < 0.1);
      return [(ends.find(n => n === goal) || ends.find(n => joined(n, goal)) || mid).c];
    }
    const hop = joined(here, goal) ? goal : mid,
      mouth = hop.c.clone().sub(here.c).setLength(here.r).add(here.c);
    return [mouth, hop.c];
  }
  guide(to) {
    const pts = [this.p.pos.clone().setY(0), ...this.route(to)];
    this.path.forEach((g, i) => {
      const k = ((i + G.t * 1.6) % 7) / 7;
      let q = 1.5 + k * 13,
        n = 0;
      while (n < pts.length - 1 && q > pts[n].distanceTo(pts[n + 1])) {
        q -= pts[n].distanceTo(pts[n + 1]);
        n++;
      }
      g.material.opacity = n < pts.length - 1 ? Math.sin(k * 3.14) * 0.9 : 0;
      if (n < pts.length - 1)
        g.position
          .copy(pts[n + 1])
          .sub(pts[n])
          .setLength(q)
          .add(pts[n])
          .setY(0.5);
    });
  }
}
