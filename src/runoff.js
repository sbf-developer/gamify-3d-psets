// RUNOFF. The player is main()'s while loop: vote() -> tabulate() -> print_winner() -> find_min() -> is_tie() -> eliminate().
import * as THREE from 'three';
import {
  G,
  V,
  cam,
  camera,
  setSky,
  freshRoot,
  addCyl,
  pushOut,
  rand,
  pick,
  clamp,
  damp,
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
import { puff, debris, ring, say, confetti, trail } from './fx.js';
import { lathe, stone, fluid, flame, cyl, crown, gong, arrow, motes } from './env.js';
import { hud } from './hud.js';
import { sfx, setSong } from './audio.js';

const CAND = [
  { n: 'Ana', c: '#ff6a55', k: 'rogue', b: 'red' },
  { n: 'Bo', c: '#5c92ff', k: 'barbarian', b: 'blue' },
  { n: 'Cy', c: '#ffc53d', k: 'mage', b: 'yellow' },
  { n: 'Di', c: '#4ccb78', k: 'knight', b: 'green' },
];
export const RUNOFF_LEVELS = [
  {
    name: 'First count',
    blurb: 'Five voters, three candidates. Learn the loop.',
    nc: 3,
    ballots: [
      [1, 0, 2],
      [0, 2, 1],
      [2, 1, 0],
      [0, 1, 2],
      [1, 2, 0],
    ],
    fakes: [{ v: [1, 0, 2], at: 0, as: 'Bob' }],
    par: 110,
  },
  {
    name: 'Exactly half',
    blurb: 'One candidate sits right on the line. Is that enough?',
    nc: 3,
    ballots: [
      [0, 1, 2],
      [0, 2, 1],
      [0, 1, 2],
      [0, 2, 1],
      [1, 0, 2],
      [1, 2, 0],
      [2, 0, 1],
      [2, 1, 0],
    ],
    fakes: [{ v: [0, 1, 2], at: 0, as: 'ana' }],
    flee: 0.5,
    fire: 5.5,
    par: 150,
  },
  {
    name: 'Dead heat',
    blurb: 'Four candidates, and some ballots skip two ranks.',
    nc: 4,
    ballots: [
      [0, 2, 3, 1],
      [0, 1, 2, 3],
      [1, 0, 3, 2],
      [1, 3, 2, 0],
      [2, 3, 0, 1],
      [3, 1, 2, 0],
    ],
    fakes: [
      { v: [2, 0, 1, 3], at: 1, as: 'Anna' },
      { v: [3, 1, 0, 2], at: 0, as: 'Dii' },
    ],
    flee: 0.7,
    fire: 4.2,
    par: 150,
  },
  {
    name: 'The comeback',
    blurb: 'Nine voters, three rounds, and the leader can change.',
    nc: 4,
    ballots: [
      [0, 1, 2, 3],
      [0, 2, 1, 3],
      [0, 3, 1, 2],
      [1, 0, 2, 3],
      [1, 2, 0, 3],
      [1, 3, 2, 0],
      [2, 3, 0, 1],
      [2, 0, 1, 3],
      [3, 1, 0, 2],
    ],
    fakes: [{ v: [1, 2, 3, 0], at: 0, as: 'BO' }],
    flee: 0.8,
    fire: 3.4,
    par: 230,
  },
];
const R = 18.6,
  BASE = 2,
  STEP = 1.2;

export class Runoff {
  constructor(level, finish) {
    this.headroom = 3.2;
    this.level = level;
    this.L = RUNOFF_LEVELS[level];
    this.finish = finish;
  }
  async enter() {
    const L = this.L;
    freshRoot();
    setSong('runoff');
    hud.reset();
    this.hearts = 5;
    this.mist = 0;
    this.t0 = G.t;
    this.round = 1;
    this.phase = 'intro';
    this.combo = 0;
    this.fireT = 6;
    this.half = Math.floor(L.ballots.length / 2);
    setSky({
      top: '#3b2a6b',
      mid: '#ff9a62',
      bot: '#5a1f2c',
      sun: [-26, 26, 30],
      sunCol: '#ffd2a0',
      sunI: 3,
      hemiTop: '#ffc9a8',
      hemiBot: '#8a3a4a',
      hemiI: 1.5,
      fog: '#d9785a',
      near: 45,
      far: 150,
    });
    this.build();
    const p = (G.player = new Player());
    p.place(0, 0, 13, Math.PI);
    this.p = p;
    this.cands = [];
    for (let i = 0; i < L.nc; i++) this.addCandidate(i);
    this.voters = [];
    const all = [
      ...L.ballots.map(b => ({ b, names: b.map(i => CAND[i].n) })),
      ...L.fakes.map(f => ({
        b: f.v,
        fake: true,
        bad: f.at,
        names: f.v.map((i, r) => (r === f.at ? f.as : CAND[i].n)),
      })),
    ];
    let real = 0;
    all.sort(() => Math.random() - 0.5).forEach(o => this.addVoter(o));
    this.voters
      .filter(v => !v.fake)
      .forEach(v => {
        v.id = real++;
      });
    this.voters.forEach(v => this.drawCard(v));
    this.arrow = arrow();
    hud.hearts(5);
    hud.show(true);
    this.vars();
    p.locked = true;
    cam.look.set(0, 3, -10);
    cine(V(0, 14, 16), V(0, 3, -8), 0.01);
    await wait(0.1);
    hud.big(L.name, L.blurb, 2.4);
    hud.code('vote');
    await cine(V(9, 7, 4), V(0, 3, -13), 2.4);
    await cine(V(0, 7, 23), V(0, 1.7, 13), 1);
    endCine();
    p.locked = false;
    this.gate();
  }
  build() {
    const s = new Scatter();
    for (let x = -5; x <= 5; x++)
      for (let z = -5; z <= 5; z++) {
        const d = Math.max(
          ...[
            [-2, -2],
            [2, 2],
            [-2, 2],
            [2, -2],
          ].map(c => Math.hypot(x * 4 + c[0], z * 4 + c[1])),
        );
        if (d < 21.3)
          s.put(
            Math.hypot(x, z) < 1 ? 'floor_tile_big_grate' : 'floor_tile_large',
            x * 4,
            0,
            z * 4,
            (pick([0, 1, 2, 3]) * Math.PI) / 2,
          );
      }
    addCyl(0, -4, 0, 21, 4, { floor: true });
    lathe(
      [
        [0, -0.07],
        [20.4, -0.07],
        [20.4, 0.32],
        [21.6, 0.32],
        [21.6, -0.8],
        [20.2, -1.6],
        [17, -6],
      ],
      stone(0x6f6478),
    );
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * 6.283;
      s.put(i % 4 ? 'barrier' : 'barrier_column', Math.sin(a) * 20.9, 0.3, Math.cos(a) * 20.9, a, [1.1, 1, 1]);
    }
    // stands
    lathe(
      [
        [27, -7],
        [27, 0.6],
        [30, 0.6],
        [30, 2.4],
        [33, 2.4],
        [33, 4.2],
        [36.4, 4.2],
        [36.4, -7],
      ],
      stone(0x7b6a7c),
      56,
    );
    for (let i = 0; i < 54; i++) {
      const a = (i / 54) * 6.283;
      s.put(
        ['wall', 'wall_arched', 'wall', 'wall_pillar', 'wall_archedwindow_open', 'wall_cracked'][i % 6],
        Math.sin(a) * 36.3,
        4.2,
        Math.cos(a) * 36.3,
        a + Math.PI,
        [1.08, 1.25, 1],
      );
      if (i % 6 === 0)
        s.put(
          'banner_triple_' + ['red', 'blue'][((i / 6) % 2) | 0],
          Math.sin(a) * 36.1,
          4.4,
          Math.cos(a) * 36.1,
          a + Math.PI,
          1.2,
        );
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + 0.35,
        x = Math.sin(a) * 20.9,
        z = Math.cos(a) * 20.9;
      s.put('pillar_decorated', x, 0.2, z, a + Math.PI, 0.8);
      s.put('torch_lit', x, 3.8, z, 0, 1.4);
      flame(x, 4.9, z, 1.2, i % 3 === 0);
    }
    for (const [n, a, d, sc] of [
      ['barrel_large', 2.0, 18, 1],
      ['crates_stacked', 2.25, 17.6, 1],
      ['keg', 4.2, 17.8, 1],
      ['chest_gold', 4.05, 17.2, 1],
      ['trunk_large_A', 1.8, 17.8, 1],
      ['sword_shield_gold', 0, 0, 0],
    ])
      if (sc) {
        const x = Math.sin(a) * d,
          z = -Math.cos(a) * d;
        s.put(n, x, 0, z, rand(6), sc);
        addCyl(x, 0, z, 0.95, 1.8);
      }
    s.build();
    fluid({ y: -3.4, r: 60, hot: 1.25 });
    motes(0xffa04a, 26);
    this.fans = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283 + 0.1,
        r = [28.5, 31.5, 34.5][i % 3],
        y = [0.6, 2.4, 4.2][i % 3];
      const c = new Character(pick(['skeleton', 'skeleton_warrior', 'skeleton_mage']), { shadow: false });
      c.obj.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
      c.obj.rotation.y = a + Math.PI;
      c.play(pick(['Idle', 'Cheer', 'Idle_B']), { speed: rand(0.7, 1.1) });
      c.mixer.setTime(rand(3));
      this.fans.push(c);
    }
  }
  cheer() {
    for (const f of this.fans) f.shot('Cheer', { speed: rand(0.8, 1.3) });
  }
  addCandidate(i) {
    const D = CAND[i],
      n = this.L.nc,
      a = n === 1 ? 0 : (i / (n - 1) - 0.5) * (n === 4 ? 1.7 : 1.25),
      x = Math.sin(a) * 14,
      z = -Math.cos(a) * 14;
    const g = new THREE.Group();
    g.position.set(x, BASE, z);
    G.root.add(g);
    const col = cyl(1.85, 2.05, 13, stone(0x9b8fa5), 10);
    col.position.y = -6.5;
    g.add(col);
    const cap = cyl(2.15, 2.0, 0.35, new THREE.MeshStandardMaterial({ color: D.c, roughness: 0.6 }), 10);
    cap.position.y = -0.17;
    g.add(cap);
    const s = new Scatter(g);
    const f = Math.atan2(-x, 13 - z);
    s.put('banner_patternA_' + D.b, Math.sin(f) * 1.45, -4.1, Math.cos(f) * 1.45, f, 1.05);
    s.build();
    const ch = new Character(D.k, { parent: g, show: D.k === 'mage' ? ['2H_Staff'] : [] });
    ch.obj.rotation.y = f;
    ch.play('Idle');
    const tag = label(['', ''], {
      parent: g,
      size: 1.9,
      w: 320,
      h: 190,
      fade: 5,
      bg: '#2a1a2e',
      color: D.c,
      border: D.c,
    });
    tag.position.y = 4.5;
    const half = new THREE.Mesh(
      new THREE.TorusGeometry(2.45, 0.05, 6, 40),
      new THREE.MeshBasicMaterial({ color: 0xfff3da, toneMapped: false, transparent: true }),
    );
    half.rotation.x = Math.PI / 2;
    half.position.set(x, BASE + this.half * STEP, z);
    G.root.add(half);
    const c = {
      i,
      ...D,
      g,
      ch,
      tag,
      half,
      votes: 0,
      shown: BASE,
      out: false,
      x,
      z,
      f,
      col: addCyl(x, 0, z, 2.1, BASE),
    };
    this.cands.push(c);
    this.drawTag(c);
    if (i === 0) {
      this.halfTag = label('half', {
        size: 0.75,
        w: 420,
        h: 80,
        stroke: '#2a1a2e',
        mono: true,
        color: '#fff3da',
        top: true,
      });
      this.halfTag.position.set(x - 4.3, BASE + this.half * STEP, z + 1);
      this.halfTag.userData.set(`half = ${this.voteCount()} / 2 = ${this.half}`);
    }
  }
  voteCount() {
    return this.L.ballots.length;
  }
  drawTag(c) {
    c.tag.userData.set([
      { t: `[${c.i}] ${c.n}`, size: 0.7 },
      { t: `${c.votes} vote${c.votes === 1 ? '' : 's'}`, size: 0.74, c: '#fff' },
    ]);
  }
  addVoter(o) {
    const ch = new Character('skeleton');
    const a = rand(6.28),
      d = rand(3, 13);
    ch.obj.position.set(Math.sin(a) * d, 0, 2 + Math.abs(Math.cos(a) * d) * 0.8);
    ch.play('Idle');
    const v = {
      ...o,
      ch,
      pos: ch.obj.position,
      goal: V(),
      t: rand(2),
      done: false,
      speed: 0,
      card: label(o.names, {
        size: 0.44 * o.names.length + 0.25,
        w: 230,
        h: 60 * o.names.length + 26,
        bg: '#fff3da',
        align: 'left',
      }),
      flee: Math.random() < (this.L.flee || 0),
    };
    v.card.center.set(0.5, 0);
    this.voters.push(v);
  }
  inspect(v) {
    // run vote() on this ballot in front of the player: every name against every candidate
    const names = this.cands.map(c => c.n);
    hud.compare(
      this.level === 0 ? 'Does each name match a candidate?' : `Candidates: ${names.join(', ')}`,
      `<div class="cmp">${v.names
        .map(n => {
          const chips = names.map(c => `<i class="${c === n ? 'yes' : ''}">${hud.esc(c)}</i>`).join('');
          return `<q>${hud.esc(n)}</q><span>${this.level === 0 ? (names.includes(n) ? chips : chips + '<i class="none">no match</i>') : ''}</span>`;
        })
        .join('')}</div>`,
    );
  }
  drawCard(v, on = v.card) {
    on.userData.set(
      v.names.map((n, r) => ({
        t: `${r + 1} ${n}`,
        c: '#2a1a2e',
        bg: this.phase === 'intro' || this.phase === 'gate' ? '#e4d3b8' : CAND[v.b[r]].c, // no colour yet: only vote() turns a name into a candidate
        size: 0.76,
        strike: this.level === 0 && this.cands[v.b[r]].out,
      })),
    );
  }
  vars(min) {
    hud.vars([
      { k: 'voter_count', v: this.voteCount() },
      { k: 'half', v: this.half },
      { k: 'min', v: min ?? '?' },
    ]);
  }
  // ----- phases -----
  gate() {
    this.phase = 'gate';
    this.gateT = G.t;
    const n = this.L.fakes.length;
    hud.objective(
      `Kick out ${n === 1 ? 'the fake ballot' : n + ' fake ballots'}`,
      `Walk up to a voter to read the ballot here. The only real candidates are *${this.cands.map(c => c.n).join(', ')}*. Knock out ${n === 1 ? 'the voter' : 'everyone'} with a name that is not one of those, letter for letter.`,
    );
    hud.hl('vote', 'strcmp', '`strcmp` returns 0 only when two names match exactly, capitals included.', 3);
  }
  count() {
    this.phase = 'count';
    this.tools?.forEach(t => this.sink(t));
    this.tools = null;
    this.p.setWeapon('sword');
    for (const v of this.voters) {
      v.done = false;
      v.card.visible = true;
      v.card.material.opacity = 1;
      this.drawCard(v);
      v.ch.once = 0;
      v.ch.play('Idle');
    }
    hud.big(
      `Round ${this.round}`,
      this.round === 1 ? 'Every ballot goes to its first choice' : 'Same ballots. Skip anyone who is out.',
      1.8,
    );
    hud.objective(
      'Count every ballot',
      this.round === 1
        ? 'Click a voter to take the ballot, look at a pillar, click again to throw it to the *first choice*.'
        : 'Throw each ballot to the *highest choice still standing*.',
    );
    hud.flushHl();
    hud.hl(
      'loop',
      'tabulate();',
      this.round === 1
        ? 'Each round starts by calling `tabulate()`.'
        : 'The loop starts again with the same `preferences`.',
      1.6,
    );
    hud.hl('tabulate', 'for (int voter', 'The outer loop visits every voter once.', 1.4);
    this.stat();
    this.vars();
  }
  stat() {
    const d = this.voters.filter(v => v.done).length;
    hud.stat(this.phase === 'count' ? `Ballots counted *${d} / ${this.voters.length}*` : '');
  }
  async decide() {
    this.phase = 'wait';
    hud.stat('');
    sfx.gong();
    hud.big('All counted', 'Now make the call', 1.6);
    hud.flushHl();
    hud.hl('loop', 'print_winner()', 'First question in the loop: does anyone have *more than half*?', 2.5);
    hud.hl(
      'loop',
      ['find_min()', 'is_tie(min)'],
      'If not: what is the lowest total, and does *everyone* have it?',
      2.5,
    );
    this.tools = [this.tool('crown', -6.5), this.tool('gong', 0), this.tool('axe', 6.5)];
    await wait(0.7);
    this.phase = 'decide';
    hud.objective(
      'Make the call',
      'More than half? *Crown* them. All level? Ring the *gong*. Otherwise take the *axe* to everyone on the minimum.',
    );
  }
  tool(kind, x) {
    const g = new THREE.Group();
    g.position.set(x, -5, 3);
    G.root.add(g);
    const b = cyl(1.1, 1.35, 0.9, stone(0x7f7389), 8);
    b.position.y = 0.45;
    g.add(b);
    let o;
    if (kind === 'crown') {
      o = crown(1.1);
      o.position.y = 1.7;
    } else if (kind === 'gong') {
      o = gong();
      o.position.y = 0.6;
    } else {
      const c = new Character('barbarian', { parent: new THREE.Group() });
      o = c.gear['2H_Axe'];
      o.visible = true;
      o.removeFromParent();
      o.position.set(0, 1.9, 0);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(1.25);
    }
    g.add(o);
    const l = label(
      { t: { crown: 'print_winner()', gong: 'is_tie(min)', axe: 'eliminate(min)' }[kind], mono: true },
      { parent: g, size: 0.85, w: 460, h: 90, fade: 5, bg: '#2a1a2e', color: '#ffb52e' },
    );
    l.position.y = kind === 'gong' ? 5 : 3.7;
    const gl = glow(0xffc86a, 5, 0.35, g);
    gl.position.y = 1.7;
    const t = { kind, g, o, pos: V(x, 0, 3), col: addCyl(x, 0, 3, 1.15, 1) };
    tween(
      0.7,
      k => {
        g.position.y = -5 * (1 - k);
      },
      back,
    );
    sfx.rise();
    puff(t.pos, { n: 20, color: 0xcbbfd2, speed: 5, up: 3, size: 0.6 });
    return t;
  }
  sink(t) {
    t.col.on = false;
    tween(0.5, k => {
      t.g.position.y = -5 * k;
    }).then(() => t.g.removeFromParent());
  }
  near(list, d, f = () => true) {
    let b = null,
      bd = d;
    for (const o of list) {
      const q = o.pos.distanceTo(this.p.pos);
      if (q < bd && f(o)) {
        bd = q;
        b = o;
      }
    }
    return b;
  }
  aimed(f = () => true, max = 3.6) {
    const p = this.p;
    let b = null,
      bs = 1e9;
    for (const v of this.voters) {
      const dx = v.pos.x - p.pos.x,
        dz = v.pos.z - p.pos.z,
        d = Math.hypot(dx, dz);
      if (d > max || !f(v)) continue;
      const a = Math.atan2(dx, dz),
        s = d + Math.min(Math.abs(angDiff(a, p.heading)), Math.abs(angDiff(a, cam.yaw + Math.PI))) * 1.6;
      if (s < bs) {
        bs = s;
        b = v;
      }
    }
    return b;
  }
  target() {
    const p = this.p.pos;
    let b = null,
      bd = 9;
    for (const c of this.cands) {
      if (c.out) continue;
      const d = Math.abs(angDiff(Math.atan2(c.x - p.x, c.z - p.z), cam.yaw + Math.PI));
      if (d < bd) {
        bd = d;
        b = c;
      }
    }
    return b;
  }
  grab(v) {
    v.taken = true;
    this.held = v;
    v.card.visible = false;
    this.heldCard = label(v.names, {
      parent: this.p.obj,
      size: 0.62 * v.names.length + 0.3,
      w: 230,
      h: 60 * v.names.length + 26,
      bg: '#fff3da',
      align: 'left',
      top: true,
    });
    this.heldCard.center.set(0.5, 0);
    this.heldCard.position.y = 2.9;
    this.drawCard(v, this.heldCard);
    this.p.ch.shot('Interact', { speed: 2.4 });
    v.ch.shot('Hit_A', { speed: 1.4 });
    sfx.pick(1);
    puff(v.pos.clone().setY(1.6), { n: 14, color: 0xfff3da, speed: 4 });
    hud.flushHl();
    hud.hl(
      'tabulate',
      'int candidate_index = preferences[voter][rank];',
      `Voter ${v.id}. Start at rank 0 and read who it points to.`,
      0.9,
    );
  }
  drop() {
    this.heldCard?.removeFromParent();
    this.heldCard = null;
    this.held = null;
  }
  bad(text, key, find) {
    this.combo = 0;
    this.mist++;
    this.hearts--;
    hud.hearts(this.hearts);
    hud.flash();
    sfx.bad();
    shake(0.4);
    hud.toast(text, 'bad', 5);
    if (key) hud.hlNow(key, find, text, 3);
    if (this.hearts <= 0) this.lose();
  }
  async lose() {
    if (this.phase === 'end') return;
    this.phase = 'end';
    this.p.locked = true;
    this.p.ch.shot('Death_A', { hold: true });
    hud.big('Crashed', 'Too many wrong calls', 2);
    await wait(2);
    this.finish({ lost: true });
  }
  onAttackPress() {
    if (this.phase === 'count' && this.held && !this.flying) {
      this.throwBallot();
      return true;
    }
    if (this.phase === 'count' && !this.held) {
      const v = this.aimed(v => !v.done && !v.taken);
      if (v) {
        this.grab(v);
        return true;
      }
    }
    if (this.phase === 'decide' && this.hasCrown) {
      this.throwCrown();
      return true;
    }
    return false;
  }
  async fly(mesh, from, to, dur, h = 4) {
    this.flying = true;
    mesh.position.copy(from);
    let n = 0;
    await tween(
      dur,
      k => {
        mesh.position.lerpVectors(from, to, k);
        mesh.position.y += Math.sin(k * Math.PI) * h;
        mesh.rotation.y += 0.3;
        if (++n % 2) trail(mesh, 0xffd98a, 0.45);
      },
      k => k,
    );
    this.flying = false;
  }
  async throwBallot() {
    const v = this.held,
      c = this.target(),
      p = this.p;
    if (!c) return;
    p.heading = Math.atan2(c.x - p.pos.x, c.z - p.pos.z);
    p.ch.shot('Throw', { speed: 2.2 });
    sfx.throw();
    this.drop();
    this.flying = true;
    const orb = new THREE.Group();
    G.root.add(orb);
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.9, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfff3da, emissive: 0xffb52e, emissiveIntensity: 0.4 }),
    );
    orb.add(card);
    glow(0xffc86a, 2.6, 0.8, orb);
    const to = V(c.x, c.shown + 1.6, c.z);
    await this.fly(orb, p.pos.clone().setY(p.pos.y + 1.8), to, clamp(to.distanceTo(p.pos) / 38, 0.22, 0.6));
    orb.removeFromParent();
    if (this.phase !== 'count') return;
    const rank = v.b.findIndex(i => !this.cands[i].out),
      right = v.b[rank];
    v.taken = false;
    if (c.i !== right) {
      v.card.visible = true;
      puff(to, { n: 20, color: 0xff5d4a, speed: 6 });
      c.ch.shot('Block', { speed: 1.4 });
      const rk = v.b.indexOf(c.i);
      this.bad(
        `Not ${c.n}. ${CAND[right].n} is ranked higher on that ballot (rank ${rank}, not ${rk}) and still in.`,
        'tabulate',
        '.eliminated)',
      );
      return;
    }
    v.done = true; // the card stays hidden: less to look at, and it is easy to see who is left
    v.ch.once = 0;
    v.ch.shot('Sit_Floor_Down', { hold: true, speed: 1.4 });
    hud.flushHl();
    c.votes++;
    this.combo++;
    this.drawTag(c);
    this.vars();
    this.stat();
    c.ch.shot('Cheer', { speed: 1.5 });
    sfx.good(this.combo % 8);
    shake(0.15);
    ring(V(c.x, c.shown, c.z), { color: c.c, r: 3.4 });
    puff(to, { n: 26, color: [c.c, '#ffffff'], speed: 6, up: 5 });
    say(V(c.x, c.shown + 4.9, c.z), this.combo > 2 ? `+1 x${this.combo}` : '+1', { color: c.c, size: 1.7 });
    for (let r = 0; r < rank; r++)
      hud.hl('tabulate', '.eliminated)', `Rank ${r} is ${CAND[v.b[r]].n}, who is out. Go to rank ${r + 1}.`, 1);
    hud.hl('tabulate', 'votes++', `Rank ${rank} is ${c.n}, still in, so \`${c.n}.votes\` becomes ${c.votes}.`, 0.9);
    hud.hl('tabulate', 'break;', '`break` stops the rank loop, so this ballot counts only *once*.', 1.2);
    if (this.voters.every(q => q.done)) {
      this.phase = 'wait';
      await wait(1.2);
      this.decide();
    }
  }
  state() {
    const live = this.cands.filter(c => !c.out),
      win = live.find(c => c.votes > this.half),
      min = Math.min(...live.map(c => c.votes));
    return { live, win, min, tie: !win && live.every(c => c.votes === min) };
  }
  async throwCrown() {
    const c = this.target(),
      p = this.p,
      s = this.state();
    this.hasCrown = false;
    const m = this.crownMesh;
    G.root.attach(m);
    p.heading = Math.atan2(c.x - p.pos.x, c.z - p.pos.z);
    p.ch.shot('Throw', { speed: 2 });
    sfx.throw();
    const to = V(c.x, c.shown + 2.5, c.z);
    await this.fly(m, p.pos.clone().setY(p.pos.y + 3), to, 0.55, 5);
    if (s.win === c) {
      this.win(c, m);
      return;
    }
    m.removeFromParent();
    debris(to, { n: 10, color: 0xffc02e, size: 0.3 });
    c.ch.shot('Hit_A');
    this.bad(
      c.votes === this.half
        ? `\`${c.votes} > ${this.half}\` is false. Exactly half is not more than half.`
        : `\`${c.votes} > ${this.half}\` is false, so ${c.n} has not won.`,
      'print_winner',
      'votes > half',
    );
  }
  onStrike() {
    if (this.phase === 'gate') {
      const v = this.mark && this.voters.includes(this.mark) ? this.mark : this.aimed();
      this.mark = null;
      if (v) this.bounce(v);
    }
    if (this.phase === 'decide') {
      const g = this.tools.find(t => t.kind === 'gong');
      if (g.pos.distanceTo(this.p.pos) < 3.4) {
        this.ring(g);
        return;
      }
      if (this.p.weapon === 'axe') {
        const c = this.cands.filter(c => !c.out).find(c => Math.hypot(c.x - this.p.pos.x, c.z - this.p.pos.z) < 5.2);
        if (c) this.chop(c);
      }
    }
  }
  aimAssist() {
    if (this.phase === 'gate') this.mark = this.aimed();
    const list =
      this.phase === 'gate'
        ? this.mark
          ? [this.mark.pos]
          : []
        : this.phase === 'decide'
          ? this.cands.filter(c => !c.out).map(c => V(c.x, 0, c.z))
          : [];
    let b,
      bd = this.phase === 'gate' ? 4 : 6.5;
    for (const q of list) {
      const d = Math.hypot(q.x - this.p.pos.x, q.z - this.p.pos.z);
      if (d < bd) {
        bd = d;
        b = q;
      }
    }
    if (b) this.p.heading = Math.atan2(b.x - this.p.pos.x, b.z - this.p.pos.z);
  }
  async bounce(v) {
    if (v.gone) return;
    const real = !v.fake;
    G.hitstop = 0.07;
    sfx.hit();
    shake(0.5);
    puff(v.pos.clone().setY(1.2), { n: 18, color: 0xffffff, speed: 7 });
    if (real) {
      v.ch.shot('Hit_A');
      this.bad(`Voter ${v.id} is fine. Every name on that card matches a candidate.`, 'vote', 'return true;');
      return;
    }
    v.gone = true;
    v.card.removeFromParent();
    this.voters = this.voters.filter(q => q !== v);
    v.ch.shot('Death_A', { hold: true });
    const d = v.pos.clone().sub(this.p.pos).setY(0).normalize(),
      from = v.pos.clone();
    from.y = 0;
    hud.compare('', '');
    sfx.smash();
    this.cheer();
    say(from.clone().setY(3), v.names[v.bad] + '?', { color: '#ff8a75', size: 1.6 });
    hud.flushHl();
    hud.hl(
      'vote',
      'return false;',
      `\`"${v.names[v.bad]}"\` matches nobody, so \`vote()\` returns false. In your program main then stops with \`return 4\`.`,
      4,
    );
    tween(
      1.1,
      k => {
        v.pos.copy(from).addScaledVector(d, k * 24);
        v.pos.y = Math.sin(k * 2.6) * 7 - k * k * 7;
        v.ch.obj.rotation.x += 0.22;
        v.ch.obj.rotation.z += 0.13;
      },
      k => k,
    ).then(() => {
      puff(v.pos, { n: 40, color: [0xff7a2a, 0xffd76a], speed: 6, up: 9, size: 0.6 });
      v.ch.remove();
    });
    if (!this.voters.some(q => q.fake)) {
      this.phase = 'wait';
      hud.toast('Only valid ballots left', 'good');
      await wait(2.4);
      this.count();
    } else hud.objective('Kick out the other fake', 'One more card has a name that matches nobody.');
  }
  async ring(g) {
    const s = this.state();
    sfx.gong();
    shake(0.3);
    let t = 1;
    G.updaters.add(dt => {
      t -= dt * 0.5;
      g.o.disc.rotation.x = Math.sin(G.t * 16) * 0.5 * Math.max(0, t);
    });
    if (!s.tie) {
      const o = s.live.find(c => c.votes !== s.min);
      this.bad(
        s.win
          ? `\`print_winner()\` runs first, and ${s.win.n} already has more than half.`
          : `Not a tie. ${o.n} has ${o.votes}, and \`${o.votes} != ${s.min}\`, so \`is_tie\` returns false.`,
        'is_tie',
        s.win ? 'return false;' : 'votes != min',
      );
      return;
    }
    this.phase = 'end';
    hud.hlNow(
      'is_tie',
      'return true;',
      `Everyone still in has ${s.min}. Nobody can be eliminated fairly, so it is a tie.`,
      3,
    );
    hud.hl('loop', 'candidates[i].name', '`main` prints *every* remaining name and breaks out.', 3);
    this.vars(s.min);
    s.live.forEach(c => {
      c.ch.once = 0;
      c.ch.play('Cheer');
      confetti(V(c.x, c.shown + 3, c.z));
    });
    this.end(`It is a tie`, s.live.map(c => c.n).join(' and ') + ' both win');
  }
  async chop(c) {
    const s = this.state();
    if (s.win) {
      this.bad(
        `Stop. \`print_winner()\` runs before \`eliminate()\`, and ${s.win.n} has already won.`,
        'loop',
        'if (won)',
      );
      return;
    }
    if (s.tie) {
      this.bad(`Everyone has ${s.min}. \`is_tie(min)\` is checked before \`eliminate(min)\`.`, 'loop', 'if (tie)');
      return;
    }
    const min = this.min ?? s.min;
    if (c.votes !== min) {
      this.bad(`\`find_min()\` returned ${min}, but ${c.n} has ${c.votes}.`, 'find_min', '< min');
      return;
    }
    this.min = min;
    hud.clearToasts();
    c.out = true;
    G.hitstop = 0.12;
    sfx.smash();
    shake(1);
    c.half.visible = false;
    const at = V(c.x, 0.4, c.z);
    debris(at.clone().setY(1), { n: 46, color: [0x9b8fa5, 0x7f7389, c.c], speed: 9, up: 13, size: 0.9, spread: 2 });
    puff(at, { n: 50, color: 0xd9cdde, speed: 9, up: 5, size: 1.1, life: 1 });
    ring(at, { r: 9, color: 0xffd98a, dur: 0.7 });
    c.ch.shot('Death_A', { hold: true });
    c.tag.visible = false;
    this.vars(min);
    this.cheer();
    say(at.clone().setY(5), 'eliminated', { color: c.c, size: 1.5 });
    hud.hlNow(
      'find_min',
      'min = candidates[i].votes',
      `\`find_min()\` keeps the smallest total among those still in: ${min}.`,
      1.6,
    );
    hud.hl('eliminate', 'eliminated = true', `${c.n} has ${min}, so \`${c.n}.eliminated = true\`.`, 2);
    c.col.h = 0.3;
    const y0 = c.shown;
    tween(
      1,
      k => {
        c.shown = y0 - k * (y0 + 2.4);
      },
      k => k * k,
    );
    const more = this.cands.filter(q => !q.out && q.votes === min);
    if (more.length) {
      hud.toast(
        `${more.map(m => m.n).join(' and ')} also has ${min}. The loop has no \`break\`, so it removes *everyone* on the minimum.`,
        'info',
        5,
      );
      return;
    }
    this.phase = 'wait';
    this.min = null;
    await wait(2.2);
    hud.flushHl();
    hud.hl('loop', 'candidates[i].votes = 0;', 'Totals go back to 0. The ballots stay the same.', 1.8);
    sfx.rise();
    this.cands.forEach(q => {
      if (!q.out) {
        q.votes = 0;
        this.drawTag(q);
      }
    });
    this.vars();
    await wait(1.6);
    this.round++;
    this.count();
  }
  async win(c, m) {
    this.phase = 'end';
    c.g.add(m);
    m.position.set(0, 2.55, 0);
    m.rotation.set(0, 0, 0);
    hud.hlNow('print_winner', 'votes > half', `\`${c.votes} > ${this.half}\` is true.`, 1.6);
    hud.hl('print_winner', 'return true;', 'Print the name, return true, and `main` breaks out of the loop.', 3);
    c.ch.once = 0;
    c.ch.play('Cheer');
    confetti(V(c.x, c.shown + 3, c.z));
    this.end(`${c.n} wins`, `${c.votes} of ${this.voteCount()} votes is more than half`, c);
  }
  async end(title, sub, c) {
    hud.big(title, sub, 3.2);
    sfx.win();
    this.cheer();
    this.p.locked = true;
    this.p.ch.shot('Cheer');
    hud.objective('', '');
    if (c) cine(V(c.x * 0.6, c.shown + 3, c.z + 9), V(c.x, c.shown + 1.6, c.z), 1.4, 9);
    for (let i = 0; i < 3; i++) {
      await wait(0.9);
      confetti(V(rand(-9, 9), 9, rand(-12, -4)));
    }
    await wait(0.8);
    const time = Math.round(G.t - this.t0);
    this.finish({
      stars: this.mist === 0 ? 3 : this.mist <= 2 ? 2 : 1,
      time,
      mist: this.mist,
      fast: time < this.L.par,
      recap: [
        ['vote()', "You compared each name with `strcmp`. A match saves the candidate's *index* in `preferences`."],
        ['tabulate()', 'Each ballot gave one vote to its highest choice still in, then `break`.'],
        ['print_winner()', `More than half wins. Exactly half does not, because the test is \`>\`.`],
        ['find_min()', 'You found the lowest total among candidates still in.'],
        ['is_tie()', 'If everyone has that total, all of them win.'],
        ['eliminate()', 'Otherwise everyone on the minimum goes out, totals reset, and the loop repeats.'],
      ],
    });
  }
  onHurt() {
    if (this.phase === 'end') return;
    this.hearts--;
    hud.hearts(this.hearts);
    hud.flash();
    if (this.hearts <= 0) this.lose();
  }
  constrain(p) {
    const d = Math.hypot(p.x, p.z);
    if (d > R) {
      p.x *= R / d;
      p.z *= R / d;
    }
  }
  clampCamera(c) {
    const d = Math.hypot(c.x, c.z);
    if (d > 26) {
      c.x *= 26 / d;
      c.z *= 26 / d;
    }
    c.y = Math.max(c.y, 0.6);
  }
  point(v) {
    this.arrow.visible = true;
    this.arrow.material.color.set('#ffffff');
    this.arrow.position.set(v.pos.x, v.pos.y + 3.4 + v.names.length * 0.6 + Math.sin(G.t * 8) * 0.15, v.pos.z);
  }
  fireball() {
    const p = this.p.pos,
      a = V(
        clamp(p.x + this.p.vel.x * 0.5 + rand(-2, 2), -15, 15),
        0,
        clamp(p.z + this.p.vel.z * 0.5 + rand(-2, 2), -8, 15),
      );
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(2.3, 28),
      new THREE.MeshBasicMaterial({ color: 0xff3d1f, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.copy(a).setY(0.05);
    m.userData.own = true;
    G.root.add(m);
    const b = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.8, 1),
      new THREE.MeshBasicMaterial({ color: 0xffb04a, toneMapped: false }),
    );
    b.userData.own = true;
    G.root.add(b);
    glow(0xff6a1f, 5, 0.9, b);
    const s = V(a.x + 9, 24, a.z - 12);
    tween(
      1.35,
      k => {
        b.position.lerpVectors(s, a, k * k);
        m.scale.setScalar(0.4 + k * 0.6);
        m.material.opacity = 0.25 + k * 0.4;
        puff(b.position, { n: 1, color: [0xff7a2a], speed: 1, up: 1, size: 0.8, life: 0.5, grav: -2 });
      },
      k => k,
    ).then(() => {
      m.removeFromParent();
      b.removeFromParent();
      if (this.phase === 'end') return;
      sfx.smash();
      shake(0.45);
      puff(a, { n: 34, color: [0xff7a2a, 0xffd76a, 0x5a4652], speed: 8, up: 7, size: 0.7 });
      ring(a, { r: 3.4, color: 0xffa04a });
      if (p.distanceTo(a) < 2.5) this.p.hurt(a, 11);
    });
  }
  update(dt) {
    const p = this.p;
    for (const f of this.fans) f.update(dt);
    for (const c of this.cands) {
      c.half.material.opacity = clamp((camera.position.distanceTo(c.half.position) - 5) / 4, 0, 1);
      c.ch.update(dt);
      if (!c.out) {
        const y = BASE + c.votes * STEP;
        if (Math.abs(c.shown - y) > 0.01) {
          c.shown = damp(c.shown, y, 6, dt);
          if (Math.random() < 0.4)
            puff(V(c.x + rand(-2, 2), 0.2, c.z + rand(-2, 2)), { n: 1, color: 0xd9cdde, speed: 1.5, size: 0.5 });
        }
        c.col.h = c.shown;
      }
      c.g.position.y = c.shown;
    }
    for (const v of this.voters) {
      v.ch.update(dt);
      const o = v.pos;
      v.card.position.set(o.x, o.y + 2.5, o.z);
      if (!v.done) v.card.material.opacity = clamp((camera.position.distanceTo(o) - 6) / 4, 0, 1);
      if (v.done || v.taken || this.phase === 'end') continue;
      v.t -= dt;
      const d = o.distanceTo(p.pos),
        run = v.flee && this.phase === 'count' && d < 6.5 && !this.held;
      let sp = 1.7;
      if (run) {
        v.goal
          .copy(o)
          .sub(p.pos)
          .setY(0)
          .normalize()
          .applyAxisAngle(V(0, 1, 0), Math.sin(G.t * 2 + v.id) * 0.9)
          .multiplyScalar(6)
          .add(o);
        sp = 6.4;
        v.t = 0.4;
      } else if (v.t < 0) {
        v.t = rand(2, 5);
        const a = rand(6.28),
          r = rand(2, 14);
        v.goal.set(Math.sin(a) * r, 0, clamp(Math.cos(a) * r, -5.5, 14));
      }
      const gd = Math.hypot(v.goal.x, v.goal.z);
      if (gd > 16) v.goal.multiplyScalar(16 / gd);
      const dx = v.goal.x - o.x,
        dz = v.goal.z - o.z,
        l = Math.hypot(dx, dz);
      if (l > 0.5) {
        const h = Math.atan2(dx, dz);
        v.ch.obj.rotation.y += angDiff(v.ch.obj.rotation.y, h) * Math.min(1, dt * 9);
        o.x += (dx / l) * sp * dt;
        o.z += (dz / l) * sp * dt;
        v.ch.loop(run ? 'Running_C' : 'Walking_D_Skeletons', { speed: run ? 1.2 : 1 });
      } else {
        v.ch.obj.rotation.y +=
          angDiff(v.ch.obj.rotation.y, Math.atan2(p.pos.x - o.x, p.pos.z - o.z)) * Math.min(1, dt * 4);
        v.ch.loop('Idle');
      }
      pushOut(o, 0.45, 1.6);
      for (const q of this.voters)
        if (q !== v && !q.done) {
          const ex = o.x - q.pos.x,
            ez = o.z - q.pos.z,
            e = Math.hypot(ex, ez);
          if (e < 1.7 && e > 0.01) {
            o.x += (ex / e) * dt * 2;
            o.z += (ez / e) * dt * 2;
          }
        }
    }
    let pr = false;
    this.arrow.visible = false;
    if (this.phase === 'count') {
      if (this.held) {
        const c = this.target();
        if (c) {
          this.arrow.visible = true;
          this.arrow.material.color.set(c.c);
          this.arrow.position.set(c.x, c.shown + 5.6 + Math.sin(G.t * 7) * 0.25, c.z);
          hud.prompt('Click', `throw to ${c.n}`);
          pr = true;
        }
      } else {
        const v = this.aimed(v => !v.done && !v.taken);
        if (v) {
          hud.prompt('Click', 'take this ballot');
          pr = true;
          this.point(v);
          if (input.hit('use')) this.grab(v);
        }
      }
    }
    if (this.phase === 'gate') {
      const v = this.aimed(),
        read = this.aimed(() => true, 6.5);
      if (read) this.inspect(read);
      else hud.compare('', '');
      if (v) {
        hud.prompt('Click', 'knock this voter out');
        pr = true;
        this.point(v);
      } else if (G.t - this.gateT > 30) this.point(this.voters.find(q => q.fake)); // a hint after half a minute
    }
    if (this.phase === 'decide') {
      const t = this.near(this.tools, 3.2);
      if (this.hasCrown) {
        const c = this.target();
        this.arrow.visible = true;
        this.arrow.material.color.set(c.c);
        this.arrow.position.set(c.x, c.shown + 5.6 + Math.sin(G.t * 7) * 0.25, c.z);
        hud.prompt('Click', `crown ${c.n}`);
        pr = true;
      }
      if (t) {
        hud.prompt('E', { crown: 'take the crown', gong: 'ring the gong', axe: 'take the axe' }[t.kind]);
        pr = true;
        if (input.hit('use')) {
          if (t.kind === 'gong') {
            p.ch.shot('Unarmed_Melee_Attack_Kick', { speed: 1.6 });
            this.ring(t);
          } else if (t.kind === 'crown' && !this.hasCrown) {
            this.hasCrown = true;
            p.setWeapon('sword');
            this.crownMesh = crown(0.9);
            p.obj.add(this.crownMesh);
            this.crownMesh.position.y = 3;
            sfx.pick(3);
          } else if (t.kind === 'axe') {
            if (this.hasCrown) {
              this.hasCrown = false;
              this.crownMesh.removeFromParent();
            }
            p.setWeapon('axe');
            sfx.pick(5);
            hud.toast('Hit the pillar of everyone on the minimum');
          }
        }
      } else if (p.weapon === 'axe') {
        const c = this.cands.filter(c => !c.out).find(c => Math.hypot(c.x - p.pos.x, c.z - p.pos.z) < 5);
        if (c) {
          hud.prompt('Click', `chop ${c.n}'s pillar`);
          pr = true;
        }
      }
      for (const q of this.tools) if (q.kind !== 'gong') q.o.rotation.y += dt * 1.2;
    }
    this.headroom = this.heldCard ? 5.6 : 3.2;
    if (!pr) hud.prompt(null);
    if (this.heldCard) this.heldCard.position.y = 2.9 + Math.sin(G.t * 5) * 0.08;
    if (this.L.fire && (this.phase === 'count' || this.phase === 'decide')) {
      this.fireT -= dt;
      if (this.fireT < 0) {
        this.fireT = this.L.fire * rand(0.7, 1.3);
        this.fireball();
      }
    }
  }
}
