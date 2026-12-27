// READABILITY. A sentence is the level: letters are pick-ups, spaces are gaps, .!? are gates. Then the formula drives a lift.
import * as THREE from 'three';
import {
  G,
  V,
  cam,
  camera,
  setSky,
  freshRoot,
  addBox,
  rand,
  pick,
  clamp,
  damp,
  wait,
  tween,
  back,
  shake,
  input,
} from './engine.js';
import { Character, Scatter, label, glow, glyph } from './assets.js';
import { Player } from './player.js';
import { puff, debris, ring, say, confetti } from './fx.js';
import { stone, cyl, motes, flame } from './env.js';
import { island, portalDisc } from './hub.js';
import { hud } from './hud.js';
import { sfx, setSong } from './audio.js';

export const WORD_LEVELS = [
  {
    name: 'Short words',
    blurb: 'Three tiny sentences. Learn what each character counts as.',
    text: 'The cat sat. It saw a red hat! Did it nap?',
  },
  {
    name: 'Not every mark counts',
    blurb: 'Commas, digits and an apostrophe get in the way.',
    text: "On day 3, the old robot didn't stop; it built a small garden behind the station.",
    chase: 3.3,
  },
  {
    name: 'The full stop trap',
    blurb: 'Your code counts every full stop. Even the ones that end nothing.',
    text: 'Dr. Byte excavated 4.50 mysterious kilometres... Archaeologists everywhere celebrated!',
    chase: 3.5,
    foes: 1,
    note: 'A person sees 2 sentences here and your code counts 6. With 2 the result would be Grade 16+. That is a limit of the method, and a good thing to mention.',
  },
  {
    name: 'Big words',
    blurb: 'One long sentence with a very tall lift at the end.',
    text: 'Programming languages communicate instructions, transforming complicated algorithms into 42 comprehensible computations.',
    chase: 4.1,
    foes: 3,
  },
];
const isLetter = c => /[A-Za-z]/.test(c),
  isEnd = c => '.!?'.includes(c);
export function measure(text) {
  // same arithmetic as readability.py
  const words = text.split(/\s+/).filter(Boolean).length,
    letters = [...text].filter(isLetter).length,
    sentences = [...text].filter(isEnd).length,
    L = (letters / words) * 100,
    S = (sentences / words) * 100,
    index = 0.0588 * L - 0.296 * S - 15.8,
    grade = Math.floor(index + 0.5);
  return {
    words,
    letters,
    sentences,
    L,
    S,
    index,
    grade,
    out: grade < 1 ? 'Before Grade 1' : grade >= 16 ? 'Grade 16+' : `Grade ${grade}`,
  };
}
const CELL = 2.05,
  GAP = 3.7,
  U = 2.1; // U = metres per grade in the tower
const f1 = x => (Math.round(x * 10) / 10).toFixed(1),
  f2 = x => (Math.round(x * 100) / 100).toFixed(2);

export class Words {
  constructor(level, finish) {
    this.level = level;
    this.L = WORD_LEVELS[level];
    this.finish = finish;
  }
  async enter() {
    freshRoot();
    setSong('words');
    hud.reset();
    this.m = measure(this.L.text);
    this.hearts = 5;
    this.mist = 0;
    this.t0 = G.t;
    this.phase = 'run';
    this.n = { letters: 0, words: 0, sentences: 0 };
    this.combo = 0;
    this.chars = [];
    this.plats = [];
    this.foes = [];
    this.word = -1;
    setSky({
      top: '#2f7fd6',
      mid: '#bfe6f2',
      bot: '#8cc4e4',
      sun: [18, 34, 30],
      sunCol: '#fff0cf',
      sunI: 3,
      hemiTop: '#d8f0ff',
      hemiBot: '#c9b7a4',
      hemiI: 1.8,
      fog: '#cde9ee',
      near: 45,
      far: 150,
    });
    this.build();
    const p = (this.p = G.player = new Player());
    p.place(-7, 0, 0, Math.PI / 2);
    p.floorY = -11;
    this.setView(G.save.view || '3d');
    if (this.view === 'side') {
      camera.position.set(-7, 5, 15);
      cam.look.set(-3, 2, 0);
    }
    hud.hearts(5);
    hud.show(true);
    hud.code('count');
    this.vars();
    this.say();
    hud.big(this.L.name, this.L.blurb, 2.6);
    wait(3).then(() => hud.toast('Press V to switch between the 3D view and the side view', 'info', 5));
    hud.hl('count', 'text.split()', '`split()` cuts the text at whitespace. Each gap you jump is one cut.', 3);
    hud.hl(
      'count',
      'ascii_letters',
      'Run through letters. Only A to Z and a to z count, so jump over digits and commas.',
      3,
    );
    hud.hl('count', '".!?"', 'Hit every `.` `!` and `?`. Each one adds a sentence.', 3);
  }
  setView(v) {
    // V: behind the hero like a normal 3D game, or from the side like a page
    this.view = v;
    const p = this.p;
    if (v === 'side') {
      cam.kind = 'side';
      cam.side = { offset: V(0, 4.4, 15), lead: 3.2 };
      p.lane = [-1.7, 1.7];
    } else {
      cam.kind = 'orbit';
      cam.yaw = Math.PI * 1.5;
      cam.pitch = 0.47;
      cam.dist = 11;
      cam.look.set(p.pos.x, p.pos.y + cam.height, p.pos.z);
      p.lane = [-2.6, 2.6];
    }
  }
  slab(x0, x1, y, last) {
    const g = new THREE.Group(),
      w = x1 - x0,
      x = (x0 + x1) / 2;
    g.position.set(x, y, 0);
    G.root.add(g);
    const s = new Scatter(g),
      n = Math.round(w / 2);
    for (let i = 0; i < n; i++)
      for (const z of [-2, 0, 2])
        s.put(
          pick([
            'floor_tile_small',
            'floor_tile_small',
            'floor_tile_small',
            'floor_tile_small_broken_A',
            z === -2 ? 'floor_tile_small_weeds_A' : 'floor_tile_small',
          ]),
          -w / 2 + 1 + i * 2,
          0,
          z,
          (pick([0, 1, 2, 3]) * Math.PI) / 2,
        );
    s.build();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.7071, 0.5, 1, 4, 1), stone(0x9a8a94));
    b.rotation.y = Math.PI / 4;
    const holder = new THREE.Group();
    holder.add(b);
    holder.scale.set(w, 1.7, 6);
    holder.position.y = -0.92;
    b.userData.own = true;
    b.receiveShadow = true;
    g.add(holder);
    const u = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, 9) * 0.36, 3 + w * 0.16, 6), stone(0x7d6e78));
    u.rotation.x = Math.PI;
    u.scale.z = 0.6;
    u.position.y = -1.7 - (3 + w * 0.16) / 2 + 0.2;
    u.userData.own = true;
    g.add(u);
    const P = { g, x0, x1, y, col: addBox(x, y - 1.7, 0, w, 1.7, 6), gone: false, i: this.plats.length, last };
    this.plats.push(P);
    return P;
  }
  build() {
    const words = this.L.text.split(' ');
    const matL = (this.matL = new THREE.MeshStandardMaterial({
        color: 0xfff1d0,
        roughness: 0.45,
        emissive: 0xffb52e,
        emissiveIntensity: 0.12,
      })),
      matP = new THREE.MeshStandardMaterial({
        color: 0xff6a55,
        roughness: 0.4,
        emissive: 0xff3a22,
        emissiveIntensity: 0.25,
      });
    this.slab(-12, -2, 0);
    let x = -2 + GAP * 0.8,
      y = 0;
    words.forEach((w, wi) => {
      const len = Math.max(4, Math.ceil((w.length * CELL + ([...w].some(c => !isLetter(c)) ? 4.4 : 1.4)) / 2) * 2);
      y = clamp(y + rand(-1, 1.1), -1.6, 3);
      const P = this.slab(x, x + len, y);
      P.word = w;
      P.wi = wi;
      P.left = [...w].filter(isLetter).length;
      P.total = P.left;
      P.tag = label(w, { size: 1.7, w: Math.max(200, w.length * 62), h: 120, color: '#fff', stroke: '#2a1a2e' });
      P.tag.position.set(x + len - 1, y + 5.6, 0);
      P.tag.material.opacity = 0;
      const off = (len - w.length * CELL) / 2;
      [...w].forEach((c, i) => {
        const m = new THREE.Mesh(glyph(c, 1.55, 0.5), isLetter(c) || /\d/.test(c) ? matL : matP);
        m.castShadow = true;
        const px = x + off + (i + 0.5) * CELL;
        m.position.set(px, y + 0.12, 0);
        if (isEnd(c)) m.scale.setScalar(c === '.' ? 2.1 : 1.25);
        else if (!isLetter(c) && !/\d/.test(c)) {
          m.scale.setScalar(1.9);
          m.position.y = y + (c === "'" ? -0.6 : 0.65);
        }
        G.root.add(m);
        const o = {
          c,
          m,
          x: px,
          y,
          P,
          kind: isLetter(c) ? 'letter' : isEnd(c) ? 'end' : 'trap',
          live: true,
          ph: px,
          z: isLetter(c) ? Math.sin(i * 1.15 + wi) * 1.55 : 0,
        };
        if (o.kind === 'end') {
          o.gl = glow(0xff6a55, 4, 0.35, m);
          o.gl.position.y = 0.5;
          o.col = addBox(px, y, 0, 0.5, 6, 6, { nocam: true });
        }
        this.chars.push(o);
      });
      x += len + GAP;
    });
    for (const f of words.length > 11 ? [0.35, 0.68] : [0.55]) {
      const P = this.plats[1 + Math.floor(words.length * f)];
      P.heart = label('\u2665', { size: 1.9, w: 128, h: 128, color: '#ff5d4a', stroke: '#2a1a2e' });
      P.heart.position.set(P.x0 + 1, P.y + 3.6, 0);
    }
    const long = this.plats.filter(p => p.word && p.word.length > 5);
    for (let i = 0; i < (this.L.foes || 0) && long.length; i++) {
      const P = long.splice(Math.floor(rand(long.length)), 1)[0],
        c = new Character('skeleton_warrior', { show: ['Skeleton_Blade'] });
      c.obj.position.set((P.x0 + P.x1) / 2, P.y, 1.1);
      this.foes.push({ c, P, dir: 1, hp: 2 });
    }
    const ey = clamp(y + 0.4, -1, 2.5);
    this.end = this.slab(x, x + 22, ey);
    this.tower(x + 22, ey);
    // backdrop
    const s = new Scatter();
    const X = x + 30;
    for (let i = 0, q = -30; q < X; i++, q += rand(17, 26)) {
      for (const side of [-1, 1]) {
        const z = side * rand(24, 48),
          h = rand(-9, side > 0 ? -1 : 2),
          r = rand(6, 10);
        island(q, h, z, r, i * 2.7, null, { solid: false });
        s.put(
          pick([
            'building_windmill_red',
            'building_home_B_yellow',
            'building_church_blue',
            'building_tower_A_red',
            'mountain_A_grass_trees',
            'building_castle_blue',
            'building_tavern_green',
          ]),
          q,
          h,
          z,
          rand(-0.6, 0.6),
          4.6,
        );
        for (let j = 0; j < 5; j++) {
          const a = rand(6.28);
          s.put(
            pick(['trees_A_large', 'trees_B_medium', 'tree_single_A', 'tree_single_B']),
            q + Math.sin(a) * r * 0.7,
            h,
            z + Math.cos(a) * r * 0.7,
            rand(6),
            2.6,
          );
        }
      }
    }
    for (let i = 0; i < X / 2.6; i++) {
      const cx = rand(-40, X + 20),
        near = cx > x - 14;
      s.put(
        pick(['cloud_big', 'cloud_small']),
        cx,
        near ? rand(-34, -20) : rand(-28, -18),
        near ? rand(-75, -34) : rand(-60, 60),
        rand(6),
        rand(3, 6),
      );
    }
    for (let i = 0; i < X / 14; i++)
      s.put('cloud_big', rand(-40, X + 20), rand(18, 34), rand(-95, -60), rand(6), rand(4, 7));
    s.build({ cast: false, receive: false });
    motes(0xffffff, 14);
    if (this.L.chase) {
      const g = new THREE.Group();
      const d = portalDisc('#7a3fd0', 7);
      d.rotation.y = Math.PI / 2.6;
      g.add(d);
      const gl = glow(0x8f4fff, 22, 0.5, g);
      gl.position.z = -1;
      g.position.set(-46, 3, 0);
      G.root.add(g);
      const l = label('garbage collector', {
        size: 1.4,
        w: 560,
        h: 100,
        parent: g,
        stroke: '#2a1a2e',
        color: '#d9c0ff',
      });
      l.position.y = 8.3;
      this.gc = { g, d, gl, l, x: -46 };
    }
  }
  tower(x0, y) {
    const m = this.m,
      lo = Math.min(-2, Math.floor(m.index) - 3),
      hi = Math.max(18, Math.ceil(0.0588 * m.L) + 2);
    this.T = { x: x0 + 3.2, y, lo, hi };
    const h = (hi - lo) * U,
      st = stone(0xa99aac);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(11, h + 8, 1.4), st);
    wall.position.set(x0 + 5.5, y + ((lo + hi) / 2) * U, -4.2);
    wall.userData.own = true;
    G.root.add(wall);
    const s = new Scatter();
    for (let n = lo; n <= hi; n++) {
      const yy = y + n * U;
      s.put('floor_wood_large', x0 + 8.6, yy, -1.6, 0, [1, 1, 0.9]);
      if (n % 3 === 0) {
        s.put('torch_mounted', x0 + 1, yy + 1, -3.5, 0, 1.2);
        flame(x0 + 1, yy + 2, -2.9, 0.7);
      }
      const lab = n < 1 ? 'Before Grade 1' : n >= 16 ? 'Grade 16+' : 'Grade ' + n;
      const l = label([{ t: String(n), size: 0.8 }], {
        flat: true,
        size: 1.5,
        w: 160,
        h: 120,
        color: n < 1 ? '#c9b7ff' : n >= 16 ? '#ffb52e' : '#fff',
      });
      l.position.set(x0 + 7.4, yy + 1.05, -3.4);
      const l2 = label(lab, { flat: true, size: 0.62, w: 420, h: 64, color: '#2a1a2e' });
      l2.position.set(x0 + 9.7, yy + 0.62, -3.42);
    }
    s.build({ receive: false });
    const lift = new THREE.Group(),
      base = cyl(2.1, 1.5, 0.5, new THREE.MeshStandardMaterial({ color: 0xffb52e, roughness: 0.5 }), 14);
    base.position.y = -0.25;
    lift.add(base);
    glow(0xffc86a, 6, 0.4, lift).position.y = -0.8;
    lift.position.set(this.T.x, y, 0);
    G.root.add(lift);
    this.T.lift = lift;
    this.T.col = addBox(this.T.x, y - 0.5, 0, 4, 0.5, 4, { unsafe: true });
    // the two machines and the two orbs
    const a = this.end.x0;
    const mk = (px, name, sub, color, coef) => {
      const g = new THREE.Group(),
        sz = coef === 'L' ? -1.9 : 1.9;
      g.position.set(px, y, sz);
      const c = cyl(1.2, 1.5, 1.6, st, 8);
      c.position.y = 0.8;
      g.add(c);
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.16, 8, 24),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6 }),
      );
      r.rotation.x = Math.PI / 2;
      r.position.y = 1.65;
      g.add(r);
      const l = label(
        [
          { t: name, mono: true, size: 0.8 },
          { t: sub, size: 0.58, c: '#fff3da' },
        ],
        { size: 1.35, w: 420, h: 150, fade: 3, bg: '#2a1a2e', color, parent: g },
      );
      l.position.y = 3.7;
      G.root.add(g);
      return { g, x: px, z: sz, coef, full: false };
    };
    this.sock = {
      L: mk(a + 13, '+ 0.0588', 'pushes the lift up', '#ffc53d', 'L'),
      S: mk(a + 18, '- 0.296', 'drags the lift down', '#ff8a75', 'S'),
    };
    const orb = (px, k, color, t) => {
      const g = new THREE.Group(),
        b = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.62, 2),
          new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.3 }),
        );
      b.castShadow = true;
      g.add(b);
      glow(color, 3.4, 0.5, g);
      const l = label(
        [
          { t: k === 'L' ? 'letters_per_100_words' : 'sentences_per_100_words', mono: true, size: 0.66 },
          { t: t, size: 0.8, c: '#fff' },
        ],
        { size: 1.15, w: 560, h: 150, fade: 3, stroke: '#2a1a2e', color: '#fff3da', parent: g },
      );
      l.position.y = 1.8;
      g.position.set(px, y + 1.3, k === 'L' ? -1.5 : 1.5);
      g.visible = false;
      G.root.add(g);
      return { g, k, x: px, home: px };
    };
    this.orbs = [orb(a + 4.5, 'S', '#ff8a75', f1(m.S)), orb(a + 8.8, 'L', '#ffc53d', f1(m.L))];
  }
  vars(x) {
    const n = this.n;
    hud.vars(
      x || [
        { k: 'letters', v: n.letters },
        { k: 'words', v: n.words },
        { k: 'sentences', v: n.sentences },
      ],
    );
  }
  say() {
    const ws = this.L.text.split(' ');
    hud.objective('Run the sentence', ws.map((w, i) => (i === this.word ? `*${w}*` : w)).join(' '));
  }
  bad(t, find) {
    this.mist++;
    this.combo = 0;
    hud.toast(t, 'bad', 4.5);
    sfx.bad();
    if (find) hud.hlNow('count', find, t, 2.4);
  }
  lose1() {
    this.hearts--;
    hud.hearts(this.hearts);
    hud.flash();
    if (this.hearts <= 0 && this.phase !== 'end') {
      this.phase = 'end';
      this.p.locked = true;
      this.p.ch.shot('Death_A', { hold: true });
      hud.big('Crashed', 'The sentence won', 2);
      wait(2).then(() => this.finish({ lost: true }));
    }
  }
  onHurt() {
    this.lose1();
  }
  onFall() {
    if (this.phase === 'end') {
      this.p.pos.y = this.p.floorY;
      this.p.vel.set(0, 0, 0);
      return;
    }
    sfx.bad();
    this.lose1();
    if (this.hearts <= 0) return;
    let q =
      this.plats.find(P => !P.gone && this.p.safe.x >= P.x0 - 0.5 && this.p.safe.x <= P.x1 + 0.5) ||
      this.plats.find(P => !P.gone && P.x0 > this.p.pos.x - 6) ||
      this.end;
    this.p.safe.set(clamp(this.p.safe.x, q.x0 + 1, q.x1 - 1), q.y, 0);
    this.p.respawn();
    if (this.gc) this.gc.x = Math.min(this.gc.x, this.p.pos.x - 16);
  }
  onLand(c) {
    const P = this.plats.find(q => q.col === c);
    if (!P || P.word === undefined || P.seen) return;
    P.seen = true;
    if (P.heart) {
      P.heart.removeFromParent();
      if (this.hearts < 5) {
        this.hearts++;
        hud.hearts(this.hearts);
      }
      sfx.good(6);
      puff(this.p.pos.clone().setY(P.y + 2), { n: 20, color: 0xff5d4a, speed: 5 });
    }
    this.word = P.wi;
    this.n.words++;
    this.vars();
    this.say();
    P.g.position.y = P.y - 0.3;
    tween(
      0.35,
      k => {
        P.g.position.y = P.y - 0.3 * (1 - k);
      },
      back,
    );
    hud.hlSoon('count', 'text.split()', `\`"${P.word}"\` is piece number ${this.n.words}.`, 0.9);
  }
  onAttackPress() {
    return false;
  }
  aimAssist() {
    const o = this.nearEnd();
    if (o) this.p.heading = o.x > this.p.pos.x ? Math.PI / 2 : -Math.PI / 2;
  }
  nearEnd() {
    return this.chars.find(
      o => o.live && o.kind !== 'letter' && Math.abs(o.x - this.p.pos.x) < 2.9 && Math.abs(o.y - this.p.pos.y) < 3,
    );
  }
  onStrike() {
    for (const f of this.foes)
      if (!f.dead && f.c.obj.position.distanceTo(this.p.pos) < 3) {
        f.hp--;
        sfx.hit();
        G.hitstop = 0.06;
        shake(0.35);
        puff(f.c.obj.position.clone().setY(f.P.y + 1.2), { n: 16, color: 0xffffff, speed: 6 });
        f.c.obj.position.x += Math.sign(f.c.obj.position.x - this.p.pos.x) * 0.9;
        if (f.hp <= 0) {
          f.dead = true;
          f.c.shot('Death_C_Skeletons', { hold: true, speed: 1.3 });
          debris(f.c.obj.position.clone().setY(f.P.y + 1), { n: 14, color: 0xf0e4d0, size: 0.35 });
          wait(1.2).then(() => f.c.remove());
        } else f.c.shot('Hit_A');
        return;
      }
    const near = this.chars
      .filter(
        o =>
          o.live &&
          o.kind !== 'letter' &&
          Math.abs(o.x - this.p.pos.x - Math.sign(Math.sin(this.p.heading)) * 1.2) < 2.1 &&
          Math.abs(o.y - this.p.pos.y) < 3,
      )
      .sort(
        (a, b) =>
          (b.kind === 'end') - (a.kind === 'end') || Math.abs(a.x - this.p.pos.x) - Math.abs(b.x - this.p.pos.x),
      );
    const o = near[0];
    if (!o) return;
    if (o.kind === 'end') {
      o.live = false;
      o.col.on = false;
      o.m.visible = false;
      this.n.sentences++;
      this.vars();
      this.combo += 2;
      sfx.smash();
      sfx.good(this.n.sentences);
      G.hitstop = 0.09;
      shake(0.7);
      debris(V(o.x, o.y + 1, 0), { n: 26, color: [0xff6a55, 0xffb09f, 0xffffff], size: 0.42 });
      puff(V(o.x, o.y + 1, 0), { n: 30, color: [0xff8a75, 0xffffff], speed: 8, up: 6 });
      ring(V(o.x, o.y, 0), { r: 4.5, color: 0xff8a75 });
      say(V(o.x, o.y + 3.4, 0), 'sentence +1', { color: '#ffb09f', size: 1.3 });
      const w = o.P.word,
        trick = /^(Dr\.|4\.50)$/.test(w) || w.includes('...');
      hud.hlSoon(
        'count',
        '".!?"',
        trick
          ? `This \`.\` in "${w}" does not end a sentence, but the code only asks: is the character in \`".!?"\`?`
          : `\`"${o.c}"\` is in \`".!?"\`, so sentences becomes ${this.n.sentences}.`,
        trick ? 2.4 : 1.2,
      );
    } else {
      sfx.hit();
      this.bad(`\`${o.c}\` is not in \`".!?"\`, so hitting it adds nothing. Jump over it.`, '".!?"');
      o.m.rotation.z = 0.5;
    }
  }
  update(dt) {
    const p = this.p,
      x = p.pos.x,
      d3 = this.view !== 'side';
    if (input.hit('view') && ['run', 'load', 'board', 'wait'].includes(this.phase)) {
      this.setView(d3 ? 'side' : '3d');
      G.save.view = this.view;
      G.persist();
    }
    for (const P of this.plats)
      if (P.tag) {
        const on =
          d3 &&
          this.phase === 'run' &&
          !P.gone &&
          P.wi === (x > (this.plats[this.word + 1]?.x1 ?? 0) - 4 ? this.word + 1 : Math.max(0, this.word));
        P.tag.material.opacity = damp(
          P.tag.material.opacity,
          on ? clamp((camera.position.distanceTo(P.tag.position) - 5) / 5, 0, 1) : 0,
          8,
          dt,
        );
      }
    for (const f of this.foes) {
      f.c.update(dt);
      if (f.dead) continue;
      const o = f.c.obj.position;
      if (f.c.once <= 0) {
        o.x += f.dir * 1.9 * dt;
        if (o.x > f.P.x1 - 1) f.dir = -1;
        if (o.x < f.P.x0 + 1) f.dir = 1;
        f.c.obj.rotation.y = damp(f.c.obj.rotation.y, (f.dir * Math.PI) / 2, 8, dt);
        f.c.loop('Walking_D_Skeletons', { speed: 1.3 });
      }
      o.z = damp(o.z, p.pos.z, 1.5, dt);
      if (o.distanceTo(p.pos) < 1.1 && p.inv <= 0) p.hurt(o, 8);
    }
    for (const o of this.chars) {
      if (!o.live) continue;
      if (Math.abs(o.x - x) < 34) {
        o.m.position.z = damp(o.m.position.z, d3 ? o.z : 0, 7, dt);
        const face = Math.atan2(camera.position.x - o.x, camera.position.z - o.m.position.z);
        if (o.kind === 'letter') {
          o.m.position.y = o.y + 0.14 + Math.abs(Math.sin(G.t * 2.4 + o.ph * 0.35)) * 0.22;
          o.m.rotation.y = d3 ? face : 0;
        } else o.m.rotation.y = (d3 ? face : 0) + Math.sin(G.t * 3 + o.ph) * 0.25;
      }
      const dx = Math.abs(o.x - x),
        dy = p.pos.y - o.y,
        dz = d3 ? Math.abs(p.pos.z - o.m.position.z) : 0;
      if (o.kind === 'letter' && dx < 1 && dz < 1.75 && dy > -1.6 && dy < 1.7) this.collect(o);
      else if (o.kind === 'trap' && dx < 0.72 && dz < 1.05 && dy > -1 && dy < 1.15 && p.inv <= 0) {
        p.hurt(V(o.x + (p.vel.x > 0 ? 1 : -1), p.pos.y, p.pos.z), 7);
        this.bad(`\`${o.c}\` is not in \`ascii_letters\` and not in \`".!?"\`. It counts as nothing.`, 'ascii_letters');
      }
    }
    if (this.gc) this.chase(dt);
    let pr = false;
    if (this.phase === 'run') {
      const e = this.nearEnd();
      if (e) {
        if (e.kind === 'end') hud.prompt('Click', `hit \`${e.c}\``);
        else hud.prompt('Space', `${d3 ? 'jump over or go around' : 'jump over'} \`${e.c}\``);
        pr = true;
      }
      if (x > this.end.x0 + 1.5 && p.grounded) this.machine();
    }
    if (this.phase === 'load') {
      for (const o of this.orbs) {
        if (o.done) continue;
        if (this.held === o) {
          o.g.position.set(p.pos.x, p.pos.y + 3.1, p.pos.z);
          for (const k of ['L', 'S']) {
            const s = this.sock[k];
            if (Math.abs(s.x - x) < 2.2 && (!d3 || Math.abs(s.z - p.pos.z) < 3)) {
              if (!s.full) {
                hud.prompt('E', `load into ${k === 'L' ? '+ 0.0588' : '- 0.296'}`);
                pr = true;
                if (input.hit('use') || input.hit('attack')) this.load(o, s, k);
              }
            }
          }
        } else {
          o.g.position.y = this.T.y + 1.3 + Math.sin(G.t * 3 + o.x) * 0.15;
          if (
            !this.held &&
            Math.abs(o.g.position.x - x) < 1.3 &&
            (!d3 || Math.abs(o.g.position.z - p.pos.z) < 1.9) &&
            G.t > (o.cool || 0)
          ) {
            this.held = o;
            sfx.pick(4);
            puff(o.g.position, { n: 12, color: 0xffffff });
          }
        }
      }
    }
    if (this.phase === 'board' && Math.abs(x - this.T.x) < 1.3 && p.grounded) this.ride();
    if (this.phase === 'round') {
      hud.prompt('Space', 'add 0.5, then click for `floor()`');
      pr = true;
      if (input.hit('attack')) {
        if (this.boost) this.slam();
        else this.early();
      } else if (!this.boost && input.hit('jump')) this.half();
    }
    if (this.T.ride) {
      p.pos.x = this.T.x;
      p.pos.z = 0;
      p.pos.y = this.T.lift.position.y;
      p.vel.set(0, 0, 0);
      p.grounded = true;
    }
    if (!pr) hud.prompt(null);
  }
  collect(o) {
    o.live = false;
    this.n.letters++;
    this.combo++;
    sfx.pick(this.combo % 15);
    this.vars();
    const m = o.m,
      y0 = m.position.y;
    tween(
      0.32,
      k => {
        m.position.y = y0 + k * 2.2;
        m.rotation.y = k * 7;
        m.scale.setScalar(1 - k * 0.95);
        m.position.x = o.x + (this.p.pos.x - o.x) * k;
        m.position.z += (this.p.pos.z - m.position.z) * k * 0.4;
      },
      k => k,
    ).then(() => m.removeFromParent());
    puff(V(o.x, o.y + 1.2, m.position.z), { n: 7, color: [0xffd98a, 0xffffff], speed: 3, up: 3, size: 0.24 });
    if (--o.P.left === 0) {
      hud.hlSoon(
        'count',
        'ascii_letters',
        `\`"${o.P.word}"\` adds ${o.P.total} letter${o.P.total === 1 ? '' : 's'}. Running total: ${this.n.letters}.`,
        0.9,
      );
      if (o.P.total > 2)
        say(V((o.P.x0 + o.P.x1) / 2, o.P.y + 3.6, 0), `+${o.P.total}`, { color: '#ffd98a', size: 1.2 });
    }
  }
  chase(dt) {
    const c = this.gc,
      p = this.p.pos.x;
    if (this.phase === 'run' && G.t - this.t0 > 3.5) {
      const gap = p - c.x;
      c.x += this.L.chase * (gap > 30 ? 2.6 : gap > 18 ? 1.25 : 1) * dt;
    } else if (this.phase !== 'run' && c.x < this.end.x0 - 9) c.x += 3 * dt;
    c.g.position.x = c.x;
    const seen = camera.position.x > c.x + 2.5;
    c.d.visible = c.gl.visible = c.l.visible = seen;
    hud.dread(this.phase === 'run' ? clamp((15 - (p - c.x)) / 12, 0, 1) : 0);
    c.g.position.y = damp(c.g.position.y, this.p.pos.y + 2.5, 1, dt);
    c.g.scale.setScalar(1 + Math.sin(G.t * 6) * 0.03);
    if (Math.random() < 0.6)
      puff(V(c.x + rand(-1, 5), c.g.position.y + rand(-6, 6), rand(-3, 3)), {
        n: 1,
        color: [0x8f4fff, 0x3a1a6a],
        speed: 2,
        up: 1,
        size: 0.7,
        grav: 0,
        life: 0.8,
      });
    for (const P of this.plats)
      if (!P.gone && P !== this.end && P.x1 < c.x - 1) {
        P.gone = true;
        P.col.on = false;
        const r = rand(-0.5, 0.5);
        tween(
          1.6,
          k => {
            P.g.position.y = P.y - k * 26;
            P.g.rotation.z = r * k;
          },
          k => k * k,
        ).then(() => P.g.removeFromParent());
        this.chars.forEach(o => {
          if (o.P === P && o.live) {
            o.live = false;
            if (o.col) o.col.on = false;
            o.m.removeFromParent();
          }
        });
      }
    if (this.phase === 'run' && p < c.x + 2.2 && this.p.inv <= 0) {
      this.p.hurt(V(c.x - 2, this.p.pos.y, 0), 17);
      this.p.vel.y = 11;
      hud.toast('Too slow. The garbage collector clears what is no longer in use.', 'bad');
      c.x -= 5;
    }
  }
  // ----- the formula -----
  async machine() {
    this.phase = 'wait';
    const m = this.m,
      miss = m.letters - this.n.letters,
      ms = m.sentences - this.n.sentences,
      mw = m.words - this.n.words;
    this.time = Math.round(G.t - this.t0);
    if (miss || ms || mw) {
      this.mist++;
      hud.toast(
        `You missed ${[miss && miss + ' letters', ms && ms + ' sentence marks', mw && mw + ' words'].filter(Boolean).join(' and ')}. The lift uses the full count.`,
        'info',
        5,
      );
    } else hud.toast('Perfect count', 'good');
    Object.assign(this.n, { letters: m.letters, words: m.words, sentences: m.sentences });
    sfx.gong();
    hud.big('Now the formula', 'Turn counts into averages, then into a grade', 2.4);
    hud.objective(
      'Load the machine',
      'Longer words make text *harder*. More sentences per 100 words means *shorter* sentences, so *easier*. Which number lifts, which one drags?',
    );
    this.fv = [
      { k: 'letters', v: m.letters },
      { k: 'words', v: m.words },
      { k: 'sentences', v: m.sentences },
      { k: 'L per 100', n: 'letters_per_100_words', v: f1(m.L), c: '#ffc53d' },
      { k: 'S per 100', n: 'sentences_per_100_words', v: f1(m.S), c: '#ff8a75' },
    ];
    this.vars(this.fv);
    hud.hlNow(
      'formula',
      'letters_per_100_words = ',
      `${m.letters} / ${m.words} * 100 = ${f1(m.L)} letters per 100 words.`,
      2.6,
    );
    hud.hl(
      'formula',
      'sentences_per_100_words = ',
      `${m.sentences} / ${m.words} * 100 = ${f1(m.S)} sentences per 100 words.`,
      2.6,
    );
    hud.hl('formula', ['0.0588', '0.296'], 'Letters push the index up. Sentences pull it down.', 2);
    const mx = Math.max(m.L, 100);
    this.cr = [
      { t: `${m.letters} letters / ${m.words} words * 100`, v: f1(m.L), a: 0, b: m.L, c: '#ffc53d' },
      { t: `${m.sentences} sentences / ${m.words} words * 100`, v: f1(m.S), a: 0, b: m.S, c: '#ff8a75' },
    ];
    hud.calc({ title: 'Per 100 words', rows: this.cr, lo: 0, hi: mx, fresh: 2 });
    hud.dread(0);
    for (const o of this.orbs) {
      o.g.visible = true;
      const y = o.g.position.y;
      tween(
        0.6,
        k => {
          o.g.scale.setScalar(k);
          o.g.position.y = y + (1 - k) * 5;
        },
        back,
      );
    }
    await wait(0.8);
    this.phase = 'load';
  }
  load(o, s, k) {
    this.held = null;
    o.g.children.forEach(c => (c.visible = c.visible && !(o.k === k && c.isSprite && c.userData.set)));
    if (o.k !== k) {
      o.g.position.x = o.home;
      o.g.position.z = o.k === 'L' ? -1.5 : 1.5;
      o.cool = G.t + 0.8;
      o.g.position.y = this.T.y + 1.3;
      this.mist++;
      this.lose1();
      sfx.bad();
      shake(0.4);
      const t =
        o.k === 'S'
          ? 'More sentences per 100 words means shorter sentences. That is easier to read, so it must pull the index *down*.'
          : 'More letters per 100 words means longer words. That is harder to read, so it must push the index *up*.';
      hud.toast(t, 'bad', 5.5);
      hud.hlNow('formula', o.k === 'S' ? '0.296' : '0.0588', t, 3);
      return;
    }
    o.done = true;
    s.full = true;
    const from = o.g.position.clone(),
      to = V(s.x, this.T.y + 1.9, s.z);
    sfx.good(k === 'L' ? 4 : 1);
    tween(0.4, q => {
      o.g.position.lerpVectors(from, to, q);
      o.g.position.y += Math.sin(q * 3.14) * 1.5;
    }).then(() => {
      ring(to, { r: 3, color: k === 'L' ? 0xffc53d : 0xff8a75 });
      puff(to, { n: 20, color: 0xffffff, speed: 5 });
      sfx.smash();
      shake(0.3);
    });
    if (this.orbs.every(q => q.done)) {
      this.phase = 'board';
      hud.objective('Step on the lift', 'It goes wherever the formula says.');
      hud.hl('formula', '15.8', 'The last part takes away a fixed 15.8.', 2);
    }
  }
  async ride() {
    this.phase = 'ride';
    const p = this.p,
      T = this.T,
      m = this.m;
    p.locked = true;
    p.floorY = -9999;
    p.ch.play('Idle');
    T.ride = true;
    T.col.on = false;
    cam.side = { offset: V(4.5, 3, 17), lead: 0 };
    this.view = 'side';
    cam.kind = 'side';
    const lo = Math.min(0, m.index, 0.0588 * m.L - 0.296 * m.S),
      hi = 0.0588 * m.L;
    this.wf = { title: 'index', rows: [], lo: lo - 1, hi: hi + 1, fresh: 1 };
    let prev = 0;
    const go = async (to, txt, find, c, d) => {
      hud.hlNow('formula', find, txt, 3);
      this.wf.rows.push({
        t: find === '0.0588' ? `0.0588 * ${f1(m.L)}` : find === '0.296' ? `- 0.296 * ${f1(m.S)}` : '- 15.8',
        v: (to >= prev ? '+' : '-') + f2(Math.abs(to - prev)),
        a: prev,
        b: to,
        c,
      });
      hud.calc(this.wf);
      prev = to;
      const a = T.lift.position.y,
        b = T.y + to * U;
      sfx.rise();
      say(V(T.x + 1, a + 4.5, 1), txt.split(' = ')[0].replace(/`/g, ''), { color: c, size: 1.2, dur: 1.6 });
      await tween(
        d,
        k => {
          T.lift.position.y = a + (b - a) * k;
          if (Math.random() < 0.7)
            puff(V(T.x + rand(-1.5, 1.5), T.lift.position.y - 0.6, rand(-1.5, 1.5)), {
              n: 1,
              color: [0xffd98a, 0xffffff],
              speed: 1,
              up: b > a ? -3 : 3,
              size: 0.4,
              grav: 0,
            });
        },
        k => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2),
      );
      shake(0.45);
      sfx.land();
      this.vars([...this.fv, { k: 'index', v: f2(to), hot: true }]);
      await wait(0.7);
    };
    await wait(0.4);
    const a = 0.0588 * m.L,
      b = a - 0.296 * m.S;
    await go(a, `0.0588 * ${f1(m.L)} = +${f2(a)}. Long words lift you up.`, '0.0588', '#ffc53d', 2.2);
    await go(b, `0.296 * ${f1(m.S)} = -${f2(0.296 * m.S)}. Sentences drag you down.`, '0.296', '#ff8a75', 1.3);
    await go(m.index, `- 15.8 = ${f2(m.index)}. That is the \`index\`.`, '15.8', '#c9b7ff', 2);
    this.phase = 'round';
    input.hits = {};
    this.wf.rows.push({ t: 'index', v: f2(m.index), a: 0, b: m.index, c: '#9fe6ff', hot: true });
    hud.calc(this.wf);
    hud.objective(
      `You stopped at ${f2(m.index)}`,
      'Grades are whole floors. Round to the *nearest* one: add a half, then `floor()`.',
    );
    hud.hl(
      'grade',
      'floor(index + 0.5)',
      '`floor()` only goes down. Adding 0.5 first makes it round to the nearest whole number.',
      4,
    );
  }
  early() {
    this.mist++;
    sfx.bad();
    shake(0.5);
    const y = this.T.lift.position.y,
      f = Math.floor(this.m.index);
    tween(0.5, k => {
      this.T.lift.position.y = y + (this.T.y + f * U - y) * Math.sin(k * Math.PI);
    });
    const t = `\`floor(${f2(this.m.index)})\` alone gives ${f}. Your code adds 0.5 first, so press Space before you click.`;
    hud.toast(t, 'bad', 5);
    hud.hlNow('grade', 'floor(index + 0.5)', t, 3);
  }
  half() {
    this.boost = true;
    this.wf.rows[3] = {
      t: 'index + 0.5',
      v: f2(this.m.index + 0.5),
      a: 0,
      b: this.m.index + 0.5,
      c: '#9fe6ff',
      hot: true,
    };
    hud.calc({ ...this.wf, fresh: 0 });
    const y = this.T.lift.position.y;
    sfx.jump();
    this.p.ch.shot('Jump_Full_Short');
    tween(
      0.35,
      k => {
        this.T.lift.position.y = y + 0.5 * U * k;
      },
      back,
    );
    this.vars([...this.fv, { k: 'index + 0.5', v: f2(this.m.index + 0.5), hot: true }]);
    say(this.p.pos.clone().add(V(0, 3.5, 0)), '+ 0.5', { color: '#9fe6ff', size: 1.6 });
  }
  async slam() {
    this.phase = 'end';
    const T = this.T,
      y = T.lift.position.y,
      m = this.m,
      to = T.y + m.grade * U;
    this.p.ch.shot('1H_Melee_Attack_Chop', { speed: 1.4 });
    await wait(0.28);
    await tween(
      0.16,
      k => {
        T.lift.position.y = y + (to - y) * k;
      },
      k => k * k,
    );
    sfx.smash();
    shake(1);
    G.hitstop = 0.1;
    debris(V(T.x, to, 0), { n: 24, color: [0xffb52e, 0xa99aac], size: 0.4 });
    ring(V(T.x, to, 0), { r: 6, color: 0xffd98a });
    puff(V(T.x, to, 0), { n: 40, color: 0xfff3da, speed: 9, up: 3, size: 0.6 });
    this.vars([...this.fv, { k: 'index', v: f2(m.index) }, { k: 'grade', v: m.grade, hot: true }]);
    hud.hlNow('grade', 'floor(index + 0.5)', `\`floor(${f2(m.index + 0.5)})\` is ${m.grade}.`, 1.8);
    hud.hl(
      'grade',
      m.grade < 1
        ? ['if grade < 1', 'Before Grade 1']
        : m.grade >= 16
          ? ['elif grade >= 16', 'Grade 16+']
          : ['else:', 'f"Grade'],
      m.grade < 1
        ? 'Below 1, so the first branch prints.'
        : m.grade >= 16
          ? '16 or more, so the `elif` branch prints.'
          : 'Not below 1 and not 16 or more, so `else` prints the number.',
      4,
    );
    this.wf.rows[3] = {
      t: `floor(${f2(m.index + 0.5)})`,
      v: String(m.grade),
      a: 0,
      b: m.grade,
      c: '#ffb52e',
      hot: true,
    };
    hud.calc({ ...this.wf, title: m.out, fresh: 0 });
    await wait(1);
    hud.big(m.out, 'printed by your code', 3);
    sfx.win();
    hud.objective('', '');
    this.p.ch.shot('Cheer');
    for (let i = 0; i < 3; i++) {
      confetti(V(T.x + rand(-2, 6), to + 5, 1));
      await wait(0.8);
    }
    await wait(1);
    this.finish({
      stars: this.mist === 0 ? 3 : this.mist <= 2 ? 2 : 1,
      time: this.time,
      mist: this.mist,
      recap: [
        ['text.split()', 'Cut the text at whitespace and counted the pieces. "3," counts as a word too.'],
        ['in ascii_letters', 'Only A to Z and a to z. Digits, commas and apostrophes count as nothing.'],
        ['in ".!?"', 'Every one of these marks adds a sentence, even inside "Dr." or "4.50".'],
        ['per 100 words', `Divide by words, times 100: L is ${f1(m.L)} and S is ${f1(m.S)}.`],
        ['index', `Letters lift it, sentences drag it, then minus 15.8. You got ${f2(m.index)}.`],
        [
          'floor(index + 0.5)',
          `Rounds to the nearest whole grade: ${m.grade}. Then \`if / elif / else\` picks the text to print.`,
        ],
        ...(this.L.note ? [['Worth saying', this.L.note]] : []),
      ],
    });
  }
}
