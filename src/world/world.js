// The Lantern Isles: the world behind the blue portal, for a break from the exam.
import * as THREE from 'three';
import {
  G,
  V,
  input,
  cam,
  scene,
  camera,
  clamp,
  damp,
  lerp,
  rand,
  angDiff,
  groundAt,
  setSky,
  freshRoot,
  wait,
  tween,
  shake,
  cine,
  endCine,
  addCyl,
} from '../engine.js';
import { Character, peek, peekUp, prop, glow } from '../assets.js';
import { Player } from '../player.js';
import { puff, debris, ring, confetti, say, beam as flash } from '../fx.js';
import { hud } from '../hud.js';
import { sfx, setSong } from '../audio.js';
import { loadWorldKit, mesh } from './kit.js';
import { AT, heightAt, slopeAt, noise } from './terrain.js';
import { buildIsle, buildRooms, nameTag } from './places.js';
import { Foe } from './foes.js';
import { ITEMS, pic, equip, ember, kite } from './items.js';
import { UI } from './ui.js';
import { PEOPLE, TALK, goals } from './story.js';

export const WORLD_LEVELS = [
  { name: 'The Lantern Isles', blurb: 'A small open world. Explore, fight, fish, sail and dive.' },
];
const NEW = () => ({
  v: 1,
  hp: 5,
  max: 5,
  coins: 0,
  dmg: 1,
  items: { sword: 1 },
  slots: ['sword', null, null, null, null, null],
  sel: 0,
  q: {},
  embers: [],
  open: {},
  time: 0.18,
  bed: { space: 'isle', x: 5, z: 33, h: Math.PI },
});
const SLOT = { sword: 0, crossbow: 1, rod: 2, lantern: 3, stew: 4, fish: 5 };
// morning, noon, evening, night
const SKIES = [
  {
    k: 0.0,
    top: '#5b8fd0',
    mid: '#ffd7b0',
    bot: '#e8b49a',
    sunCol: '#ffd9a8',
    sunI: 2.3,
    hemiTop: '#dbe6ff',
    hemiBot: '#a98f7a',
    hemiI: 1.5,
    stars: 0,
    sun: [60, 22, 10],
  },
  {
    k: 0.25,
    top: '#3f86d8',
    mid: '#bfe3f5',
    bot: '#9fc8d8',
    sunCol: '#fff3d8',
    sunI: 2.9,
    hemiTop: '#dcefff',
    hemiBot: '#8fa06a',
    hemiI: 1.6,
    stars: 0,
    sun: [20, 60, 24],
  },
  {
    k: 0.5,
    top: '#3a4f9a',
    mid: '#ff9f6b',
    bot: '#b56a78',
    sunCol: '#ffb070',
    sunI: 2.2,
    hemiTop: '#ffd3c0',
    hemiBot: '#7a5a6a',
    hemiI: 1.35,
    stars: 0.2,
    sun: [-60, 16, 14],
  },
  {
    k: 0.64,
    top: '#0d1638',
    mid: '#26386e',
    bot: '#141b3c',
    sunCol: '#a9c0ff',
    sunI: 1.1,
    hemiTop: '#8fa4e6',
    hemiBot: '#3a4468',
    hemiI: 1.15,
    stars: 1,
    sun: [-24, 50, 20],
  },
  {
    k: 0.92,
    top: '#0d1638',
    mid: '#2a3c74',
    bot: '#141b3c',
    sunCol: '#a9c0ff',
    sunI: 1.1,
    hemiTop: '#8fa4e6',
    hemiBot: '#3a4468',
    hemiI: 1.15,
    stars: 1,
    sun: [-24, 50, 20],
  },
];
const c1 = new THREE.Color(),
  c2 = new THREE.Color(),
  tmp = V();

export class World {
  constructor() {
    this.ownUi = true;
    this.S = G.save.isles?.v === 1 ? G.save.isles : (G.save.isles = NEW());
  }
  async enter() {
    G.base = freshRoot();
    hud.reset();
    const load = document.createElement('div');
    load.id = 'sail';
    load.innerHTML = '<p>Sailing to the isles</p><div><i></i></div>';
    document.body.append(load);
    this.loadEl = load;
    try {
      await loadWorldKit(k => {
        load.querySelector('i').style.width = k * 100 + '%';
      });
    } catch (e) {
      load.innerHTML = `<p>The isles could not load: ${hud.esc(e.message)}. Press Esc to go back.</p>`;
      return;
    }
    if (G.mode !== this) return;
    await new Promise(r => setTimeout(r, 30));
    this.spaces = {};
    this.npcs = [];
    this.shots = [];
    this.drops = [];
    this.hits = [];
    const p = (this.p = new Player());
    G.base.add(p.obj);
    this.spaces.isle = buildIsle(this);
    buildRooms(this);
    this.ui = new UI(this);
    this.addPeople();
    this.dragonHere();
    if (this.S.embers.includes('temple')) this.cage.position.y = -18;
    this.cageBox.on = !this.S.embers.includes('temple');
    for (const o of this.bells) o.on = !this.cageBox.on;
    if (this.S.q.kingdead && !this.S.embers.includes('crypt')) this.dropEmber('crypt');
    if (this.S.q.dragon === 'dead' && !this.S.embers.includes('dragon')) this.dropEmber('dragon');
    if (!this.S.embers.includes('temple')) this.dropEmber('temple');
    if (this.S.boat) this.boat.position.set(this.S.boat[0], 0, this.S.boat[1]);
    else this.boat.position.set(AT.dock[0] + 4.4, 0, AT.dock[1] + 11);
    this.boat.vel = 0;
    this.kite = kite(0.8);
    this.kite.position.set(0, 2.9, 0);
    this.kite.visible = false;
    p.obj.add(this.kite);
    this.bobber = null;
    this.air = 1;
    this.moveTo(this.S.bed.space, this.S.bed);
    this.equip();
    G.player = p;
    this.ready = true;
    this.sky(true);
    this.goalNow = null;
    this.ui.refresh();
    hud.show(true);
    load.remove();
    this.onKey = e => {
      if (this.bag && (e.code === 'KeyI' || e.code === 'Tab')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) this.closeBag();
      }
    };
    addEventListener('keydown', this.onKey, true);
    if (!this.S.q.seen) {
      this.S.q.seen = 1;
      this.bigText('The Lantern Isles', 'The great light has gone out');
      wait(3).then(() => hud.toast('*1 to 6* choose what you hold. *I* opens your bag and the map.', 'info', 7));
    }
  }
  exit() {
    this.save();
    removeEventListener('keydown', this.onKey, true);
    this.loadEl?.remove();
    this.ui?.close();
    G.root = G.base;
    peek.value = 0;
    G.colliders = [];
    for (const s of Object.values(this.spaces || {})) s.group.visible = true;
  }
  save() {
    if (this.ready) {
      this.S.boat = [this.boat.position.x, this.boat.position.z];
      G.persist();
    }
  }
  // ---------- places ----------
  moveTo(name, at) {
    const s = this.spaces[name];
    if (this.space) this.space.group.visible = false;
    this.space = s;
    s.group.visible = true;
    G.root = s.group;
    G.colliders = s.colliders;
    const inside = name !== 'isle';
    const y = groundAt(at.x, at.z, 60).y;
    this.p.floorY = inside ? -14 : -40;
    this.p.place(at.x, Math.max(y, -1), at.z, at.h ?? 0);
    this.swim = false;
    this.boating = false;
    this.p.ch.once = 0;
    cam.pitch = inside ? 0.82 : 0.34;
    cam.dist = inside ? 11.5 : 9.5;
    cam.free = 1;
    if (inside) setSky(s.look.sky);
    else this.sky(true);
    setSong(inside ? s.look.song || 'hub' : 'isles');
    for (const d of this.drops) d.o.removeFromParent();
    this.drops = this.drops.filter(d => d.keep);
    for (const d of this.drops) d.space.group.add(d.o);
    for (const b of this.shots) b.o.removeFromParent();
    this.shots = [];
    this.pugTo(this.p.pos);
    if (inside) s.hideWalls();
  }
  async go(name, at) {
    if (this.moving) return;
    this.moving = true;
    this.p.locked = true;
    sfx.portal();
    await hud.fade(true);
    if (!this.ready || G.mode !== this) return;
    this.moveTo(name, at);
    this.p.locked = false;
    this.moving = false;
    hud.fade(false);
    if (name === 'crypt' && !this.S.q.crypt) {
      this.S.q.crypt = 1;
      this.bigText('The crypt', 'Something still walks down here');
    }
  }
  door(space, at, to, text) {
    this.thing(space, {
      x: at.x,
      z: at.z,
      r: 2.3,
      text,
      use: () => this.go(to, to === 'isle' ? this.outside[space.name] : this.spaces[to].spawn),
    });
  }
  thing(space, o) {
    space.things.push(o);
    return o;
  }
  fire(space, x, z) {
    // a campfire: rest, and start again from here if you fall
    const y = heightAt(x, z),
      m = prop('campfire', G.root, 1);
    m.position.set(x, y, z);
    const b = new THREE.Box3().setFromObject(m).getSize(V());
    m.scale.setScalar(2 / Math.max(b.x, b.z));
    addCyl(x, y, z, 0.8, 0.7);
    const g = glow(0xff9a3a, 3.4, 0.95),
      h = glow(0xffe08a, 1.4, 1);
    g.position.set(x, y + 0.7, z);
    h.position.set(x, y + 0.7, z);
    G.updaters.add(() => {
      if (!space.group.visible) return;
      const f = 0.9 + Math.sin(G.t * 10 + x) * 0.08;
      g.scale.setScalar(3.4 * f);
      h.scale.set(1.2 * f, 1.8 * f, 1);
      if (Math.random() < 0.05 && this.p && Math.hypot(this.p.pos.x - x, this.p.pos.z - z) < 40)
        puff(V(x, y + 0.8, z), { n: 1, color: 0xffb04a, speed: 0.5, up: 2.4, size: 0.14, grav: -1.5, life: 1 });
    });
    this.thing(space, {
      x,
      z,
      r: 2.6,
      text: 'rest by the fire',
      use: () => {
        this.S.hp = this.S.max;
        this.S.bed = { space: 'isle', x: x + 1.8, z: z + 1.2, h: 0 };
        this.ui.refresh();
        this.save();
        this.p.ch.shot('Use_Item');
        sfx.good(1);
        hud.toast('Rested. If you fall, you wake up here.', 'good', 3);
      },
    });
  }
  chest(space, x, y, z, ry, id, loot, gold) {
    const o = prop(gold ? 'chest_gold' : 'chest', G.root, 0.95);
    o.position.set(x, y, z);
    o.rotation.y = ry;
    const lid = o.children.find(c => /lid|top/i.test(c.name)),
      g = glow(0xffd98a, 3, 0.35);
    g.position.set(x, y + 0.9, z);
    addCyl(x, y, z, 0.95, 1.2, { nocam: true });
    const openLid = () => {
      if (lid) lid.rotation.x = -1.1;
      g.visible = false;
    };
    if (this.S.open[id]) openLid();
    this.thing(space, {
      x,
      z,
      y,
      r: 2.4,
      text: 'open the chest',
      on: () => !this.S.open[id],
      use: async () => {
        this.S.open[id] = 1;
        this.p.ch.shot('Interact');
        sfx.good(3);
        openLid();
        puff(V(x, y + 1, z), { n: 26, color: [0xffd98a, 0xffffff], speed: 4, up: 5 });
        await wait(0.35);
        loot();
        this.save();
      },
    });
  }
  breakable(space, name, x, y, z, sc) {
    const o = prop(name, G.root, sc);
    o.position.set(x, y, z);
    const c = addCyl(x, y, z, 0.75 * sc, 1.2, { nocam: true });
    (space.breaks ||= []).push({ o, c, pos: V(x, y + 0.6, z), color: /pumpkin/.test(name) ? 0xf08a3a : 0x9a6236 });
  }
  crystal(space, x, z, n) {
    const o = prop('crystal', G.root, 1),
      b = new THREE.Box3().setFromObject(o).getSize(V());
    o.scale.setScalar(1.9 / b.y);
    o.position.set(x, 0, z);
    const g = glow(0x6fe0ff, 5, 0.6);
    g.position.set(x, 1, z);
    const c = addCyl(x, 0, z, 0.8, 1.8, { nocam: true });
    const e = { o, c, g, pos: V(x, 0.8, z), color: 0x7fe0ff, crystal: 'cr' + n, hp: 2 };
    if (this.S.open['cr' + n]) {
      o.visible = g.visible = c.on = false;
      return;
    }
    (space.breaks ||= []).push(e);
  }
  // ---------- people ----------
  addPeople() {
    for (const n of PEOPLE) {
      const s = this.spaces[n.space];
      s.build(() => {
        const ch = new Character(n.model, { scale: n.scale || 1 }),
          o = ch.obj.position,
          y = n.space === 'isle' ? groundAt(n.at[0], n.at[1], 60).y : n.y || 0;
        o.set(n.at[0], y + (n.float || 0), n.at[1]);
        ch.obj.rotation.y = n.h;
        const idle = [n.idle, 'Idle', 'Flying_Idle'].find(k => k && ch.clips[k]) || Object.keys(ch.clips)[0];
        ch.play(idle);
        ch.mixer.setTime(rand(2));
        if (n.id === 'queen') {
          ch.ghost(0.72);
          ch.tint(0x9fc4ff, 0.55);
        }
        if (n.id === 'marrow') ch.hand?.add(mesh('w_spellbook_closed'));
        const top = new THREE.Box3().setFromObject(ch.obj).max.y - o.y;
        nameTag(n.name, Math.min(top, 5) + 0.55, ch.obj);
        addCyl(o.x, y, o.z, n.id === 'king' ? 1.5 : 0.6, 2.4, { nocam: true });
        const me = { ...n, ch, idle, pos: o, home: n.h, tall: top };
        this.npcs.push(me);
        this.thing(s, {
          x: o.x,
          z: o.z,
          y,
          r: n.id === 'king' ? 4 : n.id === 'oda' ? 4.2 : 3,
          text: `talk to ${n.name.split(',')[0].replace(/^The /, 'the ')}`,
          use: () => this.talk(me),
        });
      });
    }
    // the dog
    this.spaces.isle.build(() => {
      const d = (this.pug = new Character('pug', { scale: 0.36 }));
      d.play('Idle');
      const home = this.S.q.pip === 3;
      d.obj.position.set(home ? 5.4 : 17, 0, home ? 18.4 : -66);
      d.obj.position.y = heightAt(d.obj.position.x, d.obj.position.z);
      d.vel = 0;
      const o = this.thing(this.spaces.isle, {
        x: 0,
        z: 0,
        r: 2,
        text: () => (this.S.q.pip === 1 ? 'call Biscuit' : 'pet Biscuit'),
        on: () => this.S.q.pip !== 2,
        use: () => {
          sfx.pick(5);
          d.shot('Jump');
          puff(d.obj.position.clone().setY(d.obj.position.y + 1), {
            n: 8,
            color: 0xff7a9a,
            speed: 1.5,
            up: 3,
            size: 0.3,
            grav: -1,
            life: 1,
          });
          if (this.S.q.pip === 1) {
            this.S.q.pip = 2;
            this.save();
            hud.toast('Biscuit will follow you. Take him home to *Pip*.', 'good', 4);
          } else if (!this.S.q.pip)
            hud.toast('A small round dog. He looks worried. Somebody must be missing him.', 'info', 4);
        },
      });
      Object.defineProperty(o, 'x', { get: () => d.obj.position.x });
      Object.defineProperty(o, 'z', { get: () => d.obj.position.z });
    });
  }
  pugTo(pos) {
    if (this.pug && this.S.q.pip === 2 && this.space?.name === 'isle')
      this.pug.obj.position.set(pos.x + 1.4, Math.max(-0.2, heightAt(pos.x + 1.4, pos.z + 1)), pos.z + 1);
  }
  dragonHere() {
    // Ashmaw lies by her egg until you talk to her, fight her, or bring her something warm.
    this.spaces.isle.build(sp => {
      const [x, z] = AT.dragon,
        y = heightAt(x, z);
      const S = this.S;
      if (S.q.dragon === 'dead') return;
      const d = (this.ash = new Character('dragon', { scale: 2.1 }));
      d.obj.position.set(x - 1, y + 0.5, z - 6);
      d.play('Flying_Idle');
      this.ashC = addCyl(x - 1, y, z - 6, 2, 4, { nocam: true });
      const c = this.ash;
      if (S.q.dragon === 'friend') this.hatch(true);
      this.thing(sp, {
        x: x - 1,
        z: z - 6,
        r: 6.5,
        text: 'talk to Ashmaw',
        on: () => !!this.ash,
        use: () => this.talk({ id: 'ash', name: 'Ashmaw', ch: c, pos: c.obj.position, tall: 7, big: true }),
      });
    });
  }
  hatch(quiet) {
    this.egg.visible = false;
    this.spaces.isle.build(() => {
      const w = (this.whelp = new Character('dragon_whelp', { scale: 0.55 }));
      w.obj.position.copy(this.egg.position);
      w.play('Flying_Idle');
      w.a = 0;
      const o = this.thing(this.spaces.isle, {
        x: 0,
        z: 0,
        r: 2.6,
        text: 'say hello',
        use: () => {
          w.shot('Yes');
          sfx.pick(7);
        },
      });
      Object.defineProperty(o, 'x', { get: () => w.obj.position.x });
      Object.defineProperty(o, 'z', { get: () => w.obj.position.z });
    });
    if (!quiet) {
      debris(this.egg.position, { n: 22, color: 0x9fb7c9, size: 0.3 });
      sfx.smash();
      sfx.win();
    }
  }
  async ashTalk() {
    const S = this.S,
      me = 'Ashmaw';
    if (S.q.dragon === 'friend')
      return this.say(
        me,
        S.q.lit
          ? 'I saw it from here, little keeper. We both did. She tried to fly to it.'
          : 'She bites everything. I have never been so tired. Thank you.',
      );
    await this.say(
      me,
      S.q.ash
        ? 'You again. Speak softly. She is sleeping, I think. I *hope* she is sleeping.'
        : 'Another one with a sword. Look at my egg before you lift it. She has not moved for nine days.',
    );
    S.q.ash = 1;
    const o = ['Give me the ember.', 'I will find another way.'];
    if (S.items.hearthstone) o.unshift('I brought a *hearthstone*. It stays warm forever.');
    const c = await this.ask(
      me,
      'The ember keeps her alive. If I give it to you, she goes cold. *So I ask you, what would you do?*',
      o,
    );
    const pick = o[c] || '';
    if (pick.startsWith('I brought')) {
      this.take('hearthstone');
      await this.say(me, 'You... made this? For *her*?');
      this.hatch();
      await this.wait(0.8);
      this.ash.shot('Yes');
      await this.say(me, 'Oh. OH. There you are. Look at you. You are so *loud*.');
      await this.say(me, 'Take the ember, keeper. And come back when she can fly. I would like her to know your name.');
      S.q.dragon = 'friend';
      this.gotEmber('dragon');
    } else if (pick.startsWith('Give')) {
      const d = await this.ask(me, 'Then you will have to take it. *I will not go easily.*', [
        'So be it. (fight)',
        'Wait. Not like this.',
      ]);
      if (d === 0) {
        this.ash.remove();
        this.ash = null;
        this.ashC.on = false;
        const f = new Foe('dragon', AT.dragon[0] - 1, AT.dragon[1] - 6, this);
        f.angry = true;
        this.space.foes.push(f);
        this.boss = f;
        sfx.gong();
        shake(0.8);
      } else
        await this.say(me, 'Good. There are people who can make things that stay warm. Smiths, I think you call them.');
    } else await this.say(me, 'Then hurry. A smith could do it, if a smith wanted to.');
  }
  // ---------- talk ----------
  say(n, t) {
    if (this.talker && Math.random() < 0.6)
      this.talker.ch.shot(['Interact', 'Yes', 'Wave'].find(k => this.talker.ch.clips[k]) || '-');
    return this.ui.line(n, t);
  }
  ask(n, t, o) {
    return this.ui.line(n, t, o);
  }
  wait(s) {
    return wait(s);
  }
  async talk(n) {
    const p = this.p,
      dist = cam.dist,
      pitch = cam.pitch;
    this.talker = n;
    p.locked = true;
    p.vel.set(0, 0, 0);
    this.ui.open();
    const a = Math.atan2(n.pos.x - p.pos.x, n.pos.z - p.pos.z),
      want = a + Math.PI - 0.75; // over the shoulder, both of them in the picture
    const y0 = cam.yaw,
      dy = angDiff(y0, want),
      inside = this.space.name !== 'isle';
    tween(0.6, k => {
      cam.yaw = y0 + dy * k;
      cam.dist = lerp(dist, n.big ? 13 : 7, k);
      cam.pitch = lerp(pitch, inside ? 0.5 : 0.2, k);
      p.heading += angDiff(p.heading, a) * 0.2;
    });
    try {
      await (n.id === 'ash' ? this.ashTalk() : TALK[n.id](this, this.S));
    } finally {
      this.talker = null;
      if (this.ui.talking) this.ui.shut();
      p.locked = false;
      const d0 = cam.dist,
        q0 = cam.pitch;
      tween(0.5, k => {
        cam.dist = lerp(d0, dist, k);
        cam.pitch = lerp(q0, pitch, k);
      });
      input.hits = {};
      p.atkCd = 0.3;
      this.save();
    }
  }
  // ---------- things you own ----------
  give(id, n = 1) {
    const S = this.S,
      had = S.items[id];
    S.items[id] = (had || 0) + n;
    if (!ITEMS[id].passive && !S.slots.includes(id) && SLOT[id] !== undefined) {
      const i = S.slots[SLOT[id]] ? S.slots.indexOf(null) : SLOT[id];
      if (i >= 0) S.slots[i] = id;
    }
    this.ui.refresh();
    if (id === 'ember') {
      // the big words already say it
    } else if (!had || !ITEMS[id].many) {
      const i = S.slots.indexOf(id);
      this.gotCard(id, i);
    } else
      say(this.p.pos.clone().setY(this.p.pos.y + 2.8), `${ITEMS[id].name} ${S.items[id]}`, {
        size: 0.7,
        color: '#ffd98a',
      });
    sfx.good(2);
    this.save();
  }
  gotCard(id, slot) {
    // a picture, the name and what it is for
    const I = ITEMS[id],
      d = document.createElement('div');
    d.className = 'i-got';
    d.innerHTML = `<img alt="" src="${pic(id)}"><div><strong>${hud.esc(I.name)}</strong><span>${hud.rich(I.text)}${slot >= 0 ? ` Press *${slot + 1}* to hold it.`.replace(/\*(\d)\*/, '<kbd>$1</kbd>') : ''}</span></div>`;
    this.ui.box.querySelectorAll('.i-got').forEach(e => e.remove());
    this.ui.box.append(d);
    setTimeout(() => d.classList.add('out'), 5200);
    setTimeout(() => d.remove(), 5600);
  }
  take(id, n = 1) {
    const S = this.S;
    S.items[id] -= n;
    if (S.items[id] <= 0) {
      delete S.items[id];
      const i = S.slots.indexOf(id);
      if (i >= 0) {
        S.slots[i] = null;
        if (S.sel === i) {
          S.sel = Math.max(0, S.slots.indexOf('sword'));
          this.equip();
        }
      }
    }
    this.ui.refresh();
  }
  coins(n) {
    for (let i = 0; i < Math.min(n, 12); i++)
      this.coin(this.p.pos.clone().add(V(0, 2.4, 0)), i === 0 ? n - Math.min(n, 12) + 1 : 1);
  }
  coin(at, n = 1) {
    const o = prop('coin', G.root, 1.1);
    o.position.copy(at);
    this.drops.push({ o, n, v: V(rand(-3, 3), rand(5, 8), rand(-3, 3)), t: 0, kind: 'coin', space: this.space });
  }
  get held() {
    const id = this.S.slots[this.S.sel];
    return id && this.S.items[id] ? id : null;
  }
  equip() {
    this.stopFishing();
    equip(this.p, this.held);
    this.ui?.refresh();
  }
  forge() {
    this.ui.talk.hidden = false;
    this.talker?.ch.shot('1H_Melee_Attack_Chop');
    for (let i = 0; i < 3; i++)
      wait(0.3 + i * 0.35).then(() => {
        sfx.hit();
        puff(this.anvil, { n: 22, color: [0xffd98a, 0xff8a3a], speed: 6, up: 6, size: 0.16 });
      });
  }
  // ---------- fighting ----------
  canBeSeen() {
    return !this.ui.talking && !this.moving && !this.swim && !this.boating && !this.down;
  }
  hitPlayer(from, dmg, pow) {
    if (this.down || this.ui.talking || this.p.dashT > 0 || !this.p.hurt(from, pow)) return;
    this.S.hp = Math.max(0, this.S.hp - dmg);
    hud.flash();
    this.stopFishing();
    this.ui.refresh();
    if (this.S.hp <= 0) this.faint();
  }
  async faint(why = 'You fell') {
    if (this.down) return;
    this.down = true;
    const p = this.p;
    p.locked = true;
    p.ch.once = 0;
    if (!this.swim) p.ch.shot('Death_A', { hold: true });
    this.bigText(why, 'Somebody carried you back to the fire');
    await wait(2);
    await hud.fade(true);
    if (G.mode !== this) return;
    this.S.coins = Math.floor(this.S.coins * 0.9);
    this.S.hp = this.S.max;
    this.air = 1;
    if (this.boss?.kind === 'dragon' && this.boss.alive) {
      this.boss.remove();
      this.space.foes = this.space.foes.filter(f => f !== this.boss);
      this.dragonHere();
    } else if (this.boss?.alive) {
      this.boss.remove();
      this.spaces.crypt.foes = this.spaces.crypt.foes.filter(f => f !== this.boss);
      this.boss = null;
    }
    this.boss = null;
    this.moveTo(this.S.bed.space, this.S.bed);
    p.ch.once = 0;
    p.locked = false;
    p.inv = 1;
    this.down = false;
    this.ui.refresh();
    this.save();
    hud.fade(false);
  }
  foeDown(f) {
    for (let i = 0; i < Math.min(f.K.coins, 10); i++)
      this.coin(f.pos.clone().setY(f.pos.y + 1), Math.ceil(f.K.coins / 10));
    if (f.K.drop) this.drop(f.K.drop, f.pos);
    else if (Math.random() < 0.2) this.drop('heart', f.pos);
    f.deadAt = G.t;
    if (f.kind === 'king') {
      this.S.q.kingdead = 1;
      if (this.S.q.queen === 1) this.S.q.queen = 3;
      this.boss = null;
      wait(1.6).then(() => this.dropEmber('crypt', f.pos));
    }
    if (f.kind === 'dragon') {
      this.S.q.dragon = 'dead';
      this.boss = null;
      wait(1.6).then(() => this.dropEmber('dragon', f.pos));
    }
    this.save();
  }
  callHelp(f) {
    hud.toast('The king calls his guard.', 'bad', 2.5);
    sfx.gong();
    for (const o of [-1, 1]) {
      const g = new Foe('minion', f.pos.x + o * 4, f.pos.z + 1, this);
      g.angry = true;
      puff(g.pos.clone().setY(1), { n: 26, color: 0xb9a0ff, speed: 4, up: 6 });
      this.space.foes.push(g);
    }
  }
  drop(id, at) {
    const o = id === 'heart' ? glow(0xff5d6a, 1.5, 1) : id === 'ember' ? ember(1) : ITEMS[id].make();
    G.root.add(o);
    o.position.copy(at);
    o.position.y += 1;
    this.drops.push({ o, kind: id, v: V(rand(-2, 2), 6, rand(-2, 2)), t: 0, space: this.space });
  }
  dropEmber(which, at) {
    // an ember waits where it is until you walk into it
    const s = this.spaces[which === 'crypt' ? 'crypt' : 'isle'],
      o = ember(1.3);
    const b = this.bossAt,
      q =
        which === 'temple'
          ? V(AT.temple[0], -11.4, AT.temple[1])
          : which === 'crypt'
            ? V(at?.x ?? b.x, 1.4, at?.z ?? b.z)
            : V(
                at?.x ?? AT.dragon[0],
                heightAt(at?.x ?? AT.dragon[0], at?.z ?? AT.dragon[1] - 6) + 1.4,
                at?.z ?? AT.dragon[1] - 6,
              );
    s.group.add(o);
    o.position.copy(q);
    this.drops.push({ o, kind: 'ember', which, keep: true, still: true, v: V(), t: 0, space: s });
  }
  gotEmber(which) {
    const S = this.S;
    if (S.embers.includes(which)) return;
    S.embers.push(which);
    this.give('ember');
    sfx.win();
    S.hp = S.max;
    confetti(this.p.pos.clone().setY(this.p.pos.y + 3));
    this.ui.refresh();
    const n = S.embers.length;
    this.bigText(
      n === 3 ? 'All three embers' : `Ember ${n} of 3`,
      n === 3 ? 'Take them to the lighthouse' : 'The fog draws back a little',
    );
    this.save();
  }
  fireball(from, p) {
    const o = ember(0.9);
    o.position.copy(from);
    G.root.add(o);
    const to = p.pos.clone().setY(p.pos.y + 1),
      d = to.sub(from),
      t = clamp(d.length() / 15, 0.5, 2);
    this.shots.push({ o, v: V(d.x / t, d.y / t + 0.5 * 9 * t, d.z / t), g: 9, t: 3, foe: true });
    sfx.throw();
  }
  shoot() {
    const p = this.p;
    if (p.atkCd > 0) return;
    p.atkCd = 0.75;
    const look = V(Math.sin(cam.yaw + Math.PI), 0, Math.cos(cam.yaw + Math.PI));
    let best = null,
      bs = 0.93;
    for (const f of this.space.foes) {
      if (!f.alive) continue;
      tmp.copy(f.pos).sub(p.pos).setY(0);
      const d = tmp.length(),
        dot = tmp.normalize().dot(look);
      if (d < 28 && dot > bs) {
        bs = dot;
        best = f;
      }
    }
    const from = p.pos.clone().setY(p.pos.y + 1.4),
      to = best
        ? best.pos.clone().setY(best.pos.y + best.K.tall * 0.5)
        : from
            .clone()
            .addScaledVector(look, 20)
            .setY(from.y - Math.sin(cam.pitch - 0.3) * 8);
    p.heading = Math.atan2(to.x - from.x, to.z - from.z);
    p.ch.shot('Spellcast_Shoot', { speed: 1.8 });
    const o = mesh('w_arrow', 1.3),
      d = to.sub(from).normalize();
    from.addScaledVector(d, 1);
    o.position.copy(from);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d);
    G.root.add(o);
    this.shots.push({ o, v: d.multiplyScalar(38), g: 0, t: 1.4 });
    sfx.throw();
  }
  aimAssist() {
    const p = this.p;
    let b = null,
      m = 5.2;
    for (const f of this.space.foes) {
      const d = f.pos.distanceTo(p.pos) - f.K.r;
      if (f.alive && d < m && Math.abs(angDiff(p.heading, Math.atan2(f.pos.x - p.pos.x, f.pos.z - p.pos.z))) < 1.9) {
        m = d;
        b = f;
      }
    }
    if (b) p.heading = Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z);
  }
  onStrike(at) {
    for (const f of this.space.foes)
      if (f.alive && Math.hypot(f.pos.x - at.x, f.pos.z - at.z) < 1.9 + f.K.r && Math.abs(f.pos.y - this.p.pos.y) < 3.4)
        f.hurt(this.S.dmg, this.p.pos);
    for (const b of this.space.breaks || []) {
      if (!b.c.on || Math.hypot(b.pos.x - at.x, b.pos.z - at.z) > 2.2 || Math.abs(b.pos.y - at.y) > 2.5) continue;
      if (b.hp > 1) {
        b.hp--;
        sfx.hit();
        puff(b.pos, { n: 14, color: b.color, speed: 5 });
        continue;
      }
      b.c.on = b.o.visible = false;
      if (b.g) b.g.visible = false;
      sfx.smash();
      debris(b.pos, { n: 14, color: b.color, size: 0.35 });
      if (b.crystal) {
        this.S.open[b.crystal] = 1;
        this.give('crystal');
      } else {
        const n = Math.floor(rand(1, 4));
        for (let i = 0; i < n; i++) this.coin(b.pos.clone());
        if (Math.random() < 0.15) this.drop('heart', b.pos);
      }
    }
  }
  onAttackPress() {
    // returns true when the click meant something other than a sword swing
    const id = this.held;
    if (this.ui.talking) return true;
    if (id === 'sword') return false;
    if (id === 'crossbow') this.shoot();
    if (id === 'rod') this.cast();
    if (id === 'stew' || id === 'fish') {
      if (this.S.hp >= this.S.max) hud.toast('You are not hungry. All your hearts are full.', 'info', 2);
      else {
        this.p.ch.shot('Use_Item');
        this.S.hp = Math.min(this.S.max, this.S.hp + (id === 'stew' ? 3 : 1));
        this.take(id);
        sfx.good(1);
        puff(this.p.pos.clone().setY(this.p.pos.y + 1.6), { n: 14, color: 0xff7a8a, speed: 2, up: 3, grav: -1 });
      }
    }
    return true;
  }
  // ---------- fishing ----------
  cast() {
    if (this.fishing) return this.fishClick();
    const p = this.p,
      f = p.forward();
    if (this.space.name !== 'isle' || !p.grounded) return;
    let at = null;
    for (const d of [8, 6.5, 5, 9.5]) {
      const x = p.pos.x + f.x * d,
        z = p.pos.z + f.z * d;
      if (heightAt(x, z) < -0.9 && groundAt(x, z, 1).y < -0.5) {
        at = V(x, 0, z);
        break;
      }
    }
    if (!at) return hud.toast('Face the water to cast.', 'info', 2);
    p.ch.shot('Throw');
    p.atkCd = 0.4;
    sfx.throw();
    const b = new THREE.Group(),
      m = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 8),
        new THREE.MeshLambertMaterial({ color: 0xff5d4a, emissive: 0x551510 }),
      );
    m.userData.own = true;
    b.add(m);
    b.position.copy(p.pos).setY(p.pos.y + 2);
    G.root.add(b);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([V(), V()]),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }),
    );
    line.frustumCulled = false;
    line.userData.own = true;
    G.root.add(line);
    this.fishing = { b, line, at, from: b.position.clone(), t: 0, st: 'fly', bite: rand(2, 5.5) };
    p.locked = true;
  }
  fishClick() {
    const F = this.fishing;
    if (F.st === 'wait') {
      hud.toast('Too early. Wait until the float goes under.', 'info', 2.2);
      this.stopFishing();
    } else if (F.st === 'bite') {
      F.st = 'reel';
      F.y = 0.3;
      F.v = 0;
      F.fy = 0.5;
      F.ft = 0.5;
      F.k = 0.3;
      F.hard = rand(0.6, 1.2);
      this.ui.fish.hidden = false;
      sfx.good(0);
    }
  }
  stopFishing() {
    if (!this.fishing) return;
    this.fishing.b.removeFromParent();
    this.fishing.line.removeFromParent();
    this.fishing = null;
    this.ui.fish.hidden = true;
    this.p.locked = this.ui.talking || this.moving || !!this.down;
    this.p.atkCd = 0.4;
  }
  updateFishing(dt) {
    const F = this.fishing;
    if (!F) return;
    F.t += dt;
    const moved = input.down.up || input.down.down || input.down.left || input.down.right;
    if (F.st === 'fly') {
      const k = Math.min(1, F.t / 0.55);
      F.b.position.lerpVectors(F.from, F.at, k).y += Math.sin(k * 3.14) * 2.4;
      if (k >= 1) {
        F.st = 'wait';
        F.t = 0;
        ring(F.at, { r: 1.2 });
        sfx.pick(-3);
      }
    } else if (F.st === 'wait') {
      F.b.position.y = Math.sin(G.t * 3) * 0.06;
      if (F.t > F.bite) {
        F.st = 'bite';
        F.t = 0;
        ring(F.at, { r: 2.2, color: 0xffd98a });
        say(this.p.pos.clone().setY(this.p.pos.y + 2.8), 'Click!', { color: '#ffd98a' });
        sfx.gong();
      }
    } else if (F.st === 'bite') {
      F.b.position.y = -0.35 + Math.sin(G.t * 30) * 0.08;
      if (F.t > 1.1) {
        hud.toast('It got away.', 'info', 2);
        this.stopFishing();
        return;
      }
    } else if (F.st === 'reel') {
      // hold to lift the white bar, let go to lower it, keep it over the fish
      const hold = this.mouse || input.down.attack || input.down.jump;
      F.v += (hold ? 2.4 : -2.2) * dt;
      F.v = clamp(F.v, -0.95, 0.95);
      F.y = clamp(F.y + F.v * dt, 0, 1);
      if (F.y <= 0 || F.y >= 1) F.v *= -0.25;
      F.ft -= dt;
      if (F.ft < 0) {
        F.ft = rand(0.6, 1.5);
        F.to = rand(0.05, 0.95);
      }
      F.fy = damp(F.fy, F.to ?? 0.5, 1.7 * F.hard, dt);
      const on = Math.abs(F.y - F.fy) < 0.17;
      F.k += (on ? 0.34 : -0.2) * dt;
      const [zone, fishy, bar] = this.ui.fish.children;
      zone.style.bottom = F.y * 74 + '%';
      zone.classList.toggle('on', on);
      fishy.style.bottom = F.fy * 88 + '%';
      bar.style.height = clamp(F.k, 0, 1) * 100 + '%';
      F.b.position.y = -0.3 + Math.sin(G.t * 26) * 0.1;
      F.b.position.x = F.at.x + Math.sin(G.t * 3) * 0.6;
      if (Math.random() < 0.3) puff(F.b.position, { n: 2, color: 0xffffff, speed: 2, up: 3, size: 0.2 });
      if (F.k >= 1) {
        const at = F.b.position.clone();
        this.stopFishing();
        const S = this.S;
        S.caught = (S.caught || 0) + 1;
        if (S.caught % 5 === 0) {
          hud.toast('An old purse, full of coins.', 'good', 3);
          this.coins(15);
        } else this.give('fish');
        puff(at, { n: 30, color: 0xffffff, speed: 4, up: 7 });
        this.p.ch.shot('Cheer');
        return;
      }
      if (F.k <= 0) {
        hud.toast('The line went slack. It got away.', 'info', 2.4);
        this.stopFishing();
        return;
      }
    }
    if (moved && F.st !== 'reel' && F.t > 0.3) return this.stopFishing();
    if (!this.fishing) return;
    const a = this.p.wMesh?.tip ? this.p.wMesh.localToWorld(this.p.wMesh.tip.clone()) : this.p.pos;
    const g = F.line.geometry.attributes.position;
    g.setXYZ(0, a.x, a.y, a.z);
    g.setXYZ(1, F.b.position.x, F.b.position.y + 0.15, F.b.position.z);
    g.needsUpdate = true;
  }
  // ---------- crypt and temple ----------
  light(o) {
    if (!this.S.items.lantern)
      return hud.toast('You need a flame. *Marrow* at the lighthouse has a lantern.', 'info', 3);
    o.on = true;
    this.p.ch.shot('Interact');
    sfx.good(2);
    const g = glow(0xff8a2a, 3, 1),
      h = glow(0xffe08a, 1.3, 1);
    g.position.set(o.x, 1.7, o.z);
    h.position.copy(g.position);
    puff(g.position, { n: 20, color: 0xffb04a, speed: 3, up: 4 });
    if (this.braziers.every(b => b.on)) this.lift(this.gate);
  }
  async lift(g) {
    g.c.on = false;
    sfx.rise();
    shake(0.35);
    await tween(1.4, k => {
      g.m.position.y = -4.2 * k;
    });
  }
  openBossGate() {
    if (!this.S.items.key) return hud.toast('Locked. Something in the *side room* might have the key.', 'info', 3);
    this.take('key');
    this.S.q.gate = 1;
    this.lift(this.bossGate);
  }
  cryptTick() {
    const S = this.S,
      p = this.p,
      b = this.spaces.crypt.boss;
    if (S.q.gate && this.bossGate.c.on) {
      this.bossGate.c.on = false;
      this.bossGate.m.position.y = -4.2;
      if (this.gate.c.on) {
        this.gate.c.on = false;
        this.gate.m.position.y = -4.2;
        for (const o of this.braziers) o.on = true;
      }
    }
    const k = (G.t % 3.2) / 3.2,
      up = k < 0.45 ? 0 : k < 0.52 ? (k - 0.45) / 0.07 : k < 0.85 ? 1 : 1 - (k - 0.85) / 0.15;
    this.spikes.position.y = -1.75 + up * 1.75;
    if (
      up > 0.6 &&
      Math.abs(p.pos.x - this.spikes.position.x) < 1.6 &&
      Math.abs(p.pos.z - this.spikes.position.z) < 1.6 &&
      p.pos.y < 1
    )
      this.hitPlayer(this.spikes.position, 1, 10);
    const inRoom = Math.abs(p.pos.x - b.x) < 8 && Math.abs(p.pos.z - b.z) < 5.6;
    if (inRoom && !this.boss && !S.embers.includes('crypt') && !S.q.kingdead && !this.kingCalm && !this.down) {
      const f = new Foe('king', this.bossAt.x, this.bossAt.z - 1.5, this);
      f.ch.shot('Spawn_Ground_Skeletons', { speed: 0.9 });
      f.state = 'hurt';
      f.t = 2.2;
      this.space.foes.push(f);
      this.boss = f;
      this.bigText(
        'The Bone King',
        S.items.locket ? 'He has forgotten who he is. *Show him the locket.*' : 'He does not want visitors',
      );
      sfx.gong();
      shake(0.6);
    }
  }
  async calmKing() {
    const f = this.boss;
    if (!f) return;
    this.kingCalm = true;
    this.boss = null;
    f.remove();
    for (const o of this.space.foes) if (o !== f && o.alive && o.angry) o.hurt(99, this.p.pos);
    this.space.foes = this.space.foes.filter(o => o !== f);
    const ch = new Character('skeleton_warrior', { scale: 2 });
    ch.obj.position.copy(f.pos);
    ch.obj.rotation.y = f.ch.obj.rotation.y;
    ch.play('Sit_Floor_Down', { once: true, hold: true });
    puff(f.pos.clone().setY(2), { n: 40, color: 0xffd98a, speed: 4, up: 5, grav: -1 });
    sfx.win();
    const n = { ch, pos: ch.obj.position, tall: 4, big: false, id: 'calm' };
    TALK.calm = async w => {
      await w.say('The Bone King', '...Where did you get that?');
      await w.say(
        'The Bone King',
        'Elin. Her name is *Elin*. I gave it to her by the sea wall. I had forgotten the sea wall.',
      );
      await w.say(
        'The Bone King',
        'I took the ember because I was cold. I am not cold now. Here. Tell her I am coming up.',
      );
    };
    await this.talk(n);
    this.S.q.queen = 2;
    this.take('locket');
    this.gotEmber('crypt');
    this.thing(this.space, {
      x: n.pos.x,
      z: n.pos.z,
      r: 4,
      text: 'talk to the king',
      use: () => hud.toast('He is humming something, very quietly.', 'info', 3),
    });
  }
  ringBell(o) {
    o.on = true;
    sfx.gong();
    ring(o.pos.clone().setY(o.pos.y + 2), { r: 6, color: 0xffd98a, dur: 1 });
    this.p.ch.shot('Interact');
    tween(2, k => {
      o.g.disc.rotation.x = Math.sin(k * 26) * 0.5 * (1 - k);
    });
    const left = this.bells.filter(b => !b.on).length;
    if (left) hud.toast(left === 1 ? 'One more bell.' : 'Two more bells. *Bubbles* give you air.', 'good', 3);
    else {
      this.cageBox.on = false;
      sfx.rise();
      shake(0.5);
      hud.toast('The cage opens. Take the ember.', 'good', 4);
      tween(2, k => {
        this.cage.position.y = -13 - 4.6 * k;
      });
    }
  }
  // ---------- moving through water and by boat ----------
  canGlide() {
    return !!this.S.items.kite && this.space?.name === 'isle';
  }
  camBlocked(q) {
    return this.space?.name === 'isle' && heightAt(q.x, q.z) > q.y - 0.35;
  }
  constrain(p, v) {
    if (this.space.name !== 'isle') return;
    p.x = clamp(p.x, -130, 130);
    p.z = clamp(p.z, -106, 206);
    // steep rock: you slide, you do not climb
    const h = heightAt(p.x, p.z);
    if (this.prev && p.y < h + 0.6 && slopeAt(p.x, p.z) > 1.12 && h > heightAt(this.prev.x, this.prev.z)) {
      const gx = heightAt(p.x + 0.6, p.z) - heightAt(p.x - 0.6, p.z),
        gz = heightAt(p.x, p.z + 0.6) - heightAt(p.x, p.z - 0.6),
        l = Math.hypot(gx, gz) || 1,
        up = (v.x * gx + v.z * gz) / l;
      if (up > 0) {
        p.x = this.prev.x - (gx / l) * 0.03;
        p.z = this.prev.z - (gz / l) * 0.03;
        v.x -= (gx / l) * up;
        v.z -= (gz / l) * up;
      }
    }
    // a dash uphill must not end inside the hill
    if (!this.swim) p.y = Math.max(p.y, heightAt(p.x, p.z));
    (this.prev ||= V()).copy(p);
  }
  drive(p, dt) {
    if (this.space?.name !== 'isle') return false;
    if (this.boating) {
      this.sail(p, dt);
      return true;
    }
    const g = groundAt(p.pos.x, p.pos.z, p.pos.y).y;
    if (!this.swim) {
      if (g < -1.15 && p.pos.y < -0.85) {
        this.swim = true;
        this.gliding = false;
        sfx.land();
        puff(V(p.pos.x, 0.1, p.pos.z), { n: 26, color: 0xffffff, speed: 4, up: 6 });
        ring(V(p.pos.x, 0, p.pos.z), { r: 2.5 });
        p.vel.multiplyScalar(0.4);
        p.dashT = 0;
        p.ch.model.rotation.set(0, 0, 0);
        p.ch.model.scale.setScalar(1);
        p.ch.model.position.y = 0;
      } else return false;
    }
    this.swimTick(p, g, dt);
    return true;
  }
  swimTick(p, g, dt) {
    const v = p.vel,
      lock = p.locked || p.stun > 0,
      ix = lock ? 0 : (input.down.right ? 1 : 0) - (input.down.left ? 1 : 0),
      iz = lock ? 0 : (input.down.down ? 1 : 0) - (input.down.up ? 1 : 0),
      il = Math.hypot(ix, iz) || 1,
      c = Math.cos(cam.yaw),
      s = Math.sin(cam.yaw),
      wx = (ix * c + iz * s) / il,
      wz = (-ix * s + iz * c) / il,
      top = p.pos.y > -1.35,
      sp = top ? 6.2 : 6.8;
    v.x = damp(v.x, wx * sp, 4, dt);
    v.z = damp(v.z, wz * sp, 4, dt);
    const dive = !lock && input.down.dash,
      rise = !lock && input.down.jump;
    if (top && !dive) {
      v.y = damp(v.y, (-1.05 + Math.sin(G.t * 2) * 0.06 - p.pos.y) * 6, 8, dt);
      if (!lock && input.hit('jump')) {
        // a hop, to climb onto a dock or into the air
        v.y = 9.6;
        this.swim = false;
        p.grounded = false;
        p.pos.y = -0.8;
        p.jumps = 1;
        sfx.jump();
        puff(V(p.pos.x, 0, p.pos.z), { n: 16, color: 0xffffff, speed: 3, up: 5 });
      }
    } else v.y = damp(v.y, dive ? -5.6 : rise ? 5.8 : 0.25, 5, dt);
    p.pos.addScaledVector(v, dt);
    const q = p.pos;
    this.push(q);
    const h = groundAt(q.x, q.z, q.y + 1).y;
    if (q.y < h) {
      q.y = h;
      v.y = Math.max(0, v.y);
    }
    q.x = clamp(q.x, -130, 130);
    q.z = clamp(q.z, -106, 206);
    if (this.swim && top && h > -1.05) {
      this.swim = false;
      p.grounded = true;
      q.y = h;
    }
    const mv = Math.hypot(v.x, v.z);
    p.speed = mv;
    if (mv > 0.8) p.heading += angDiff(p.heading, Math.atan2(v.x, v.z)) * (1 - Math.exp(-7 * dt));
    p.obj.rotation.y = p.heading;
    const m = p.ch.model,
      lean = this.swim ? (top ? clamp(mv * 0.13, 0, 0.75) : 1.1 + clamp(-v.y * 0.12, -0.7, 0.5)) : 0;
    m.rotation.x = damp(m.rotation.x, lean, 6, dt);
    m.position.y = damp(m.position.y, this.swim ? 0.5 * Math.min(1, lean) : 0, 6, dt);
    m.rotation.z = damp(m.rotation.z, 0, 8, dt);
    p.ch.loop(mv > 0.8 || !top ? 'Walking_A' : 'Jump_Idle', { speed: 0.7 + mv * 0.14, fade: 0.25 });
    p.ch.update(dt);
    p.obj.visible = true;
    p.dashT = 0;
    p.atkT = 0;
    if (Math.random() < dt * (top ? 6 : 3)) {
      if (top && mv > 2) puff(V(q.x, 0.05, q.z), { n: 3, color: 0xffffff, speed: 1.6, up: 1.4, size: 0.25 });
      else if (!top)
        puff(q.clone().setY(q.y + 1.6), {
          n: 2,
          color: 0xcff4ff,
          speed: 0.5,
          up: 1.5,
          size: 0.16,
          grav: -4,
          life: 1.2,
        });
    }
  }
  push(q) {
    // solid things under water
    for (const c of G.colliders) {
      if (!c.on || c.floor || q.y + 1.8 < c.y || q.y + 0.4 > c.y + c.h) continue;
      const dx = q.x - c.x,
        dz = q.z - c.z;
      if (c.k === 'c') {
        const d = Math.hypot(dx, dz),
          m = c.r + 0.5;
        if (d < m && d > 1e-3) {
          q.x = c.x + (dx / d) * m;
          q.z = c.z + (dz / d) * m;
        }
      } else if (c.k === 'b') {
        const ox = c.w + 0.5 - Math.abs(dx),
          oz = c.d + 0.5 - Math.abs(dz);
        if (ox > 0 && oz > 0) {
          if (ox < oz) q.x += Math.sign(dx) * ox;
          else q.z += Math.sign(dz) * oz;
        }
      }
    }
  }
  sail(p, dt) {
    const b = this.boat,
      f = (input.down.up ? 1 : 0) - (input.down.down ? 0.5 : 0),
      t = (input.down.left ? 1 : 0) - (input.down.right ? 1 : 0);
    b.vel = damp(b.vel, f * 15, 0.9, dt);
    b.turn = damp(b.turn || 0, t * (0.55 + Math.abs(b.vel) * 0.05), 3, dt);
    b.rotation.y += b.turn * dt;
    const x = b.position.x + Math.sin(b.rotation.y) * b.vel * dt,
      z = b.position.z + Math.cos(b.rotation.y) * b.vel * dt,
      bow = 2.4 * Math.sign(b.vel || 1),
      bx = x + Math.sin(b.rotation.y) * bow,
      bz = z + Math.cos(b.rotation.y) * bow;
    const dock = Math.abs(x - AT.dock[0]) < 3.4 && z < AT.dock[1] + 19.5 && z > AT.dock[1] - 8;
    if (heightAt(bx, bz) > -0.55 || dock || Math.abs(x) > 128 || z < -104 || z > 204) {
      if (Math.abs(b.vel) > 4) {
        shake(0.3);
        sfx.land();
      }
      b.vel *= -0.25;
    } else {
      b.position.x = x;
      b.position.z = z;
    }
    p.pos.set(
      b.position.x - Math.sin(b.rotation.y) * 1.1,
      b.position.y + 0.22,
      b.position.z - Math.cos(b.rotation.y) * 1.1,
    );
    p.vel.set(Math.sin(b.rotation.y) * b.vel, 0, Math.cos(b.rotation.y) * b.vel);
    p.speed = Math.abs(b.vel);
    p.heading = b.rotation.y;
    p.obj.rotation.y = p.heading;
    p.ch.model.rotation.set(0, 0, 0);
    p.ch.model.position.y = 0;
    p.obj.visible = true;
    p.ch.loop('Sit_Floor_Idle');
    p.ch.update(dt);
    if (Math.abs(b.vel) > 3 && Math.random() < 0.6)
      puff(V(b.position.x - Math.sin(b.rotation.y) * 2.8, 0.1, b.position.z - Math.cos(b.rotation.y) * 2.8), {
        n: 2,
        color: 0xffffff,
        speed: 1.4,
        up: 1,
        size: 0.4,
        life: 1,
        grav: 1,
      });
  }
  boatNear() {
    const b = this.boat.position,
      p = this.p.pos;
    return Math.hypot(b.x - p.x, b.z - p.z) < 4.6;
  }
  toggleBoat() {
    const p = this.p;
    if (!this.boating) {
      this.boating = true;
      this.swim = false;
      p.hold(null);
      this.boat.vel = 0;
      cam.dist = 14;
      sfx.land();
      cam.yaw = this.boat.rotation.y + Math.PI;
      return;
    }
    // step off onto the nearest place that is dry or shallow
    const b = this.boat.position;
    for (let r = 3; r < 9; r += 0.8)
      for (let i = 0; i < 16; i++) {
        const a = this.boat.rotation.y + (i / 16) * 6.283,
          x = b.x + Math.sin(a) * r,
          z = b.z + Math.cos(a) * r,
          y = groundAt(x, z, 3).y;
        if (y < -0.4 || y > 2.6) continue;
        this.boating = false;
        this.boat.vel = 0;
        p.place(x, y, z, a);
        cam.dist = 9.5;
        this.equip();
        sfx.land();
        this.save();
        return;
      }
    // open water: jump in
    this.boating = false;
    this.swim = true;
    p.pos.set(b.x + Math.cos(this.boat.rotation.y) * 3, -1, b.z - Math.sin(this.boat.rotation.y) * 3);
    cam.dist = 9.5;
    this.equip();
  }
  // ---------- time ----------
  async sleep() {
    await hud.fade(true);
    if (G.mode !== this) return;
    const S = this.S;
    S.hp = S.max;
    S.time = 0.05;
    S.bed = this.space.name === 'isle' ? S.bed : { space: this.space.name, ...this.spaces[this.space.name].spawn };
    for (const f of this.spaces.isle.foes) f.deadAt = -999;
    this.ui.refresh();
    this.sky(true);
    if (this.space.name !== 'isle') setSky(this.space.look.sky);
    this.save();
    await hud.fade(false);
    hud.toast('A new morning. All your hearts are back.', 'good', 3);
  }
  sky(now) {
    // blends the four skies; every ember you find pushes the fog away
    if (!now && G.t < (this.skyAt || 0)) return;
    this.skyAt = G.t + 0.2;
    const t = this.S.time % 1;
    let i = SKIES.length - 1;
    while (i > 0 && SKIES[i].k > t) i--;
    const a = SKIES[i],
      b = SKIES[(i + 1) % SKIES.length],
      k = clamp((t - a.k) / ((b.k || 1) - a.k), 0, 1),
      o = {};
    for (const n in a) {
      if (typeof a[n] === 'string') o[n] = '#' + c1.set(a[n]).lerp(c2.set(b[n]), k).getHexString();
      else if (Array.isArray(a[n])) o[n] = a[n].map((v, j) => lerp(v, b[n][j], k));
      else o[n] = lerp(a[n], b[n], k);
    }
    const e = this.S.q.lit ? 4 : this.S.embers.length;
    o.near = [26, 40, 60, 80, 110][e];
    o.far = [125, 160, 205, 260, 420][e];
    this.night = a.stars * (1 - k) + b.stars * k;
    this.under = camera.position.y < -0.15;
    if (this.under)
      Object.assign(o, {
        fog: '#1c7f92',
        top: '#4fd0d0',
        mid: '#1c7f92',
        bot: '#0c4a63',
        near: 2,
        far: 46,
        stars: 0,
        sunI: o.sunI * 0.7,
        hemiTop: '#8ff0e6',
        hemiBot: '#2a7f8a',
      });
    setSky(o);
    this.sea.material.uniforms.light.value = lerp(1, 0.4, this.night);
    this.ui && (this.ui.sea.hidden = !this.under);
    for (const l of this.lamps) l.material.opacity = 0.25 + this.night * 0.75;
    const lit = !!this.S.q.lit;
    this.beam.visible = lit;
    this.flame.visible = lit;
    for (const c of this.beam.children) c.children[0].material.opacity = 0.05 + this.night * 0.16;
  }
  bigText(a, b) {
    hud.big(a, b, 3.2);
  }
  async finale() {
    const S = this.S,
      l = this.lampAt;
    this.ui.shut();
    S.q.lit = 1;
    S.q.told = 1;
    S.items.ember && this.take('ember', S.items.ember);
    this.p.locked = true;
    S.time = 0.62;
    this.busy = true;
    document.body.classList.add('talking');
    await cine(V(l.x + 16, l.y + 3, l.z + 14), l.clone(), 2.4);
    for (let i = 0; i < 3; i++) {
      const from = V(l.x + Math.sin(i * 2.1) * 9, l.y - 8, l.z + Math.cos(i * 2.1) * 9);
      flash(from, l, 0xffb04a, 0.7, 0.2);
      sfx.good(i * 2);
      await wait(0.6);
    }
    this.sky(true);
    sfx.win();
    shake(0.5);
    puff(l, { n: 90, color: [0xffd98a, 0xff8a3a], speed: 12, up: 9, size: 0.6, life: 1.4 });
    await wait(1.4);
    confetti(l);
    await cine(V(-30, 46, 80), V(-20, 6, 0), 5, 1.5);
    this.bigText('The light is home', 'You can see all the isles');
    await wait(3.4);
    endCine();
    this.busy = false;
    document.body.classList.remove('talking');
    this.p.locked = false;
    this.save();
    hud.toast(
      'Thank you for playing. The isles stay open: fish, sail, or ask *Ashmaw* about the little one.',
      'good',
      7,
    );
  }
  // ---------- the bag ----------
  openBag() {
    const S = this.S;
    this.bag = true;
    G.pauseFor('', {});
    const list = goals(S),
      t = this.track();
    let pickd = null;
    const panel = document.getElementById('panel').querySelector('.sheet');
    panel.classList.add('bagsheet');
    const draw = () => {
      panel.innerHTML = `<div class="bag"><section><h2>Bag</h2><div class="slots">${S.slots.map((id, i) => `<button data-s="${i}" class="${i === S.sel ? 'on' : ''}"><u>${i + 1}</u>${id ? `<img alt="${ITEMS[id].name}" src="${pic(id)}">` : ''}</button>`).join('')}</div><div class="things">${Object.keys(
        S.items,
      )
        .map(
          id =>
            `<button data-i="${id}" class="${pickd === id ? 'on' : ''}"><img alt="${ITEMS[id].name}" src="${pic(id)}">${ITEMS[id].many ? `<em>${S.items[id]}</em>` : ''}</button>`,
        )
        .join(
          '',
        )}</div><p class="about">${pickd ? `<strong>${ITEMS[pickd].name}</strong> ${ITEMS[pickd].text}${ITEMS[pickd].passive ? '' : ' Click a slot above to put it there.'}` : 'Click a thing to read about it, then click a slot to move it.'}</p></section><section><h2>To do</h2><div class="todo">${list.map(g => `<button data-g="${g.id}" class="${t?.id === g.id ? 'on' : ''}"><strong>${hud.esc(g.title)}</strong><span>${hud.rich(g.text)}</span></button>`).join('') || '<p>Nothing left that must be done. Enjoy the light.</p>'}</div></section><section class="mapbox"><h2>Map</h2><canvas width="540" height="640"></canvas></section></div><div class="row"><button data-main data-c>Close</button><button class="alt" data-new>Start over</button></div>`;
      this.drawMap(panel.querySelector('canvas'), list);
      panel.querySelectorAll('[data-i]').forEach(b => {
        b.onclick = () => {
          pickd = b.dataset.i;
          sfx.ui();
          draw();
        };
      });
      panel.querySelectorAll('[data-s]').forEach(b => {
        b.onclick = () => {
          const i = +b.dataset.s;
          if (pickd && !ITEMS[pickd].passive) {
            const j = S.slots.indexOf(pickd);
            if (j >= 0) S.slots[j] = S.slots[i];
            S.slots[i] = pickd;
            pickd = null;
          } else S.sel = i;
          sfx.ui();
          this.equip();
          draw();
        };
      });
      panel.querySelectorAll('[data-g]').forEach(b => {
        b.onclick = () => {
          S.track = b.dataset.g;
          sfx.ui();
          this.closeBag();
        };
      });
      panel.querySelector('[data-c]').onclick = () => this.closeBag();
      const nw = panel.querySelector('[data-new]');
      nw.onclick = () => {
        if (nw.textContent !== 'Sure? Click again') {
          nw.textContent = 'Sure? Click again';
          return;
        }
        this.bag = false;
        this.ready = false;
        delete G.save.isles;
        G.persist();
        hud.closePanel();
        G.play('isles', 0);
      };
    };
    draw();
  }
  closeBag() {
    this.bag = false;
    hud.closePanel();
    G.resume();
    this.goalNow = null;
  }
  drawMap(cv, list) {
    const x = cv.getContext('2d'),
      W = cv.width,
      Hh = cv.height,
      wx = v => ((v + 125) / 250) * W,
      wz = v => ((v + 95) / 296) * Hh;
    if (!this.mapImg) {
      const im = x.createImageData(W / 2, Hh / 2);
      for (let j = 0; j < Hh / 2; j++)
        for (let i = 0; i < W / 2; i++) {
          const X = ((i * 2) / W) * 250 - 125,
            Z = ((j * 2) / Hh) * 296 - 95,
            h = heightAt(X, Z),
            sh = (heightAt(X + 2, Z + 2) - h) * 14,
            c =
              h < 0
                ? [70 + h * 2, 160 + h * 5, 180 + h * 4]
                : h < 1
                  ? [234, 210, 154]
                  : h > 18
                    ? [240, 240, 244]
                    : h > 13.5
                      ? [150, 142, 150]
                      : [128 + noise(X * 0.1, Z * 0.1) * 10, 178, 88];
          im.data.set([c[0] - sh, c[1] - sh, c[2] - sh, 255], (j * (W / 2) + i) * 4);
        }
      const c = document.createElement('canvas');
      c.width = W / 2;
      c.height = Hh / 2;
      c.getContext('2d').putImageData(im, 0, 0);
      this.mapImg = c;
    }
    x.imageSmoothingEnabled = true;
    x.drawImage(this.mapImg, 0, 0, W, Hh);
    x.textAlign = 'center';
    x.font = '600 21px Fredoka, sans-serif';
    x.lineWidth = 5;
    x.strokeStyle = '#2a1a2e';
    for (const [n, k, dy] of [
      ['Village', 'village', 0],
      ['Castle', 'castle', 0],
      ['Lighthouse', 'lighthouse', -16],
      ['Crypt', 'crypt', 0],
      ['Mine', 'cave', 0],
      ['Forest', 'forest', 0],
      ['Dock', 'dock', 0],
      ['Pond', 'pond', 0],
      ['Dragon isle', 'dragon', 0],
    ]) {
      x.strokeText(n, clamp(wx(AT[k][0]), 52, W - 60), wz(AT[k][1]) + dy);
      x.fillStyle = '#fff3da';
      x.fillText(n, clamp(wx(AT[k][0]), 52, W - 60), wz(AT[k][1]) + dy);
    }
    const t = this.track();
    for (const g of list) {
      x.fillStyle = t?.id === g.id ? '#ffb52e' : '#fff3da';
      x.beginPath();
      const a = wx(g.x),
        b = wz(g.z) + 16;
      x.moveTo(a, b - 10);
      x.lineTo(a + 9, b);
      x.lineTo(a, b + 10);
      x.lineTo(a - 9, b);
      x.closePath();
      x.stroke();
      x.fill();
    }
    const p = this.space.name === 'isle' ? this.p.pos : this.outside[this.space.name],
      h = this.p.heading;
    x.save();
    x.translate(wx(p.x), wz(p.z));
    x.rotate(-h + Math.PI);
    x.fillStyle = '#ff5d4a';
    x.beginPath();
    x.moveTo(0, -15);
    x.lineTo(10, 11);
    x.lineTo(0, 5);
    x.lineTo(-10, 11);
    x.closePath();
    x.stroke();
    x.fill();
    x.restore();
  }
  track() {
    const l = goals(this.S);
    return l.find(g => g.id === this.S.track) || l[0];
  }
  // ---------- every frame ----------
  update(dt) {
    if (!this.ready) return;
    const p = this.p,
      ui = this.ui,
      isle = this.space.name === 'isle';
    if (ui.talking) for (const k in input.hits) if (input.hits[k]) ui.keys[k] = true;
    for (const f of [...this.space.foes]) {
      if (isle && f.pos.distanceTo(p.pos) > 58) {
        f.ch.obj.visible = f.pos.distanceTo(p.pos) < 64;
        continue;
      }
      f.ch.obj.visible = true;
      f.update(dt);
      if (f.gone) {
        this.space.foes = this.space.foes.filter(o => o !== f);
        if (isle && !f.K.boss) (this.asleep ||= []).push(f);
      }
    }
    if (isle && this.asleep)
      this.asleep = this.asleep.filter(f => {
        if (G.t - f.deadAt < 150 || Math.hypot(f.home.x - p.pos.x, f.home.z - p.pos.z) < 45) return true;
        this.space.foes.push(new Foe(f.kind, f.home.x, f.home.z, this));
        return false;
      });
    for (const n of this.npcs) {
      if (n.space !== this.space.name) continue;
      const d = n.pos.distanceTo(p.pos);
      n.ch.obj.visible = d < 62;
      if (d > 45) continue;
      const seat = /Sit/.test(n.idle),
        h = n === this.talker || d < 5 ? Math.atan2(p.pos.x - n.pos.x, p.pos.z - n.pos.z) : n.home;
      if (!seat) n.ch.obj.rotation.y += angDiff(n.ch.obj.rotation.y, h) * Math.min(1, dt * 5);
      n.ch.loop(n.idle, { fade: 0.3 });
      n.ch.update(dt);
    }
    if (isle) this.isleTick(dt);
    else {
      this.space.hideWalls();
      if (this.space.name === 'crypt') this.cryptTick();
    }
    this.updateDrops(dt);
    this.updateShots(dt);
    this.updateFishing(dt);
    ui.bossBar(this.boss);
    peek.value = cam.cine || this.under ? 0 : camera.position.distanceTo(cam.look);
    peekUp.value = camera.position.y - cam.look.y;
    if (!ui.talking && !this.moving && !this.down && !this.busy) this.controls();
    else if (!this.fishing) hud.prompt(null);
    this.breath(dt);
    this.kite.visible = !!p.gliding && !this.swim && !this.boating;
    const g = this.track(),
      key = g ? g.id + g.text : '-';
    if (key !== this.goalNow) {
      this.goalNow = key;
      ui.setGoal(g ? g.title : 'The light is home', g ? g.text : 'The isles are yours. Fish, sail, explore.');
    }
    const at = g && isle && !this.busy ? { x: g.x, z: g.z, y: Math.max(0, heightAt(g.x, g.z)) } : null;
    ui.point(at);
    if ((this.saveT = (this.saveT || 0) + dt) > 15) {
      this.saveT = 0;
      this.save();
    }
  }
  controls() {
    const S = this.S,
      p = this.p;
    for (let i = 0; i < 6; i++)
      if (input.hit('n' + (i + 1)) && S.sel !== i && !this.boating) {
        S.sel = i;
        sfx.tick();
        this.equip();
      }
    if (input.hit('bag')) return this.openBag();
    if (this.fishing && input.hit('attack')) this.fishClick();
    let b = null,
      m = 99;
    if (!this.fishing && !this.boating)
      for (const t of this.space.things) {
        if (t.on && !t.on()) continue;
        const d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z);
        if (d < t.r && d < m && (t.y === undefined || Math.abs(t.y - p.pos.y) < 3.5)) {
          m = d;
          b = t;
        }
      }
    if (this.boss?.kind === 'king' && S.items.locket && this.boss.pos.distanceTo(p.pos) < 9)
      b = { text: 'show the locket', use: () => this.calmKing() };
    if (this.space.name === 'isle' && !this.fishing && (this.boating || (!b && this.boatNear())))
      b = S.q.boat
        ? { text: this.boating ? 'get off' : 'take the boat', use: () => this.toggleBoat() }
        : { text: "Captain Perrin's boat. Ask him first", use: () => sfx.bad() };
    if (b) {
      hud.prompt('E', typeof b.text === 'function' ? b.text() : b.text);
      if (input.hit('use')) {
        hud.prompt(null);
        p.vel.x = p.vel.z = 0;
        b.use();
      }
    } else if (this.swim && p.pos.y > -1.4 && heightAt(p.pos.x, p.pos.z) < -4)
      hud.prompt('Shift', 'dive', 'Space', 'come up');
    else if (this.fishing?.st === 'reel') hud.prompt('Hold click', 'pull', 'Let go', 'rest');
    else hud.prompt(null);
  }
  breath(dt) {
    const p = this.p,
      below = this.swim && p.pos.y < -1.7;
    let air = 1;
    if (below) {
      for (const v of this.vents) if (Math.hypot(v.x - p.pos.x, v.z - p.pos.z) < 2.4 && p.pos.y < -5) air = 2;
      if (air === 2) {
        this.air = Math.min(1, this.air + dt * 0.9);
        if (Math.random() < 0.2) sfx.pick(3);
      } else this.air -= dt / (this.S.items.aircap ? 50 : 22);
      if (this.air <= 0) {
        this.air = 0;
        this.faint('Out of air');
      }
    } else this.air = Math.min(1, this.air + dt * 1.4);
    this.ui.meter('air', below || this.air < 0.99 ? this.air : null);
    this.ui.air.classList.toggle('low', this.air < 0.3);
  }
  isleTick(dt) {
    const p = this.p,
      S = this.S;
    if (!this.busy) S.time = (S.time + dt / 600) % 1;
    const under = camera.position.y < -0.15;
    this.sky(under !== this.under);
    this.sea.material.uniforms.t.value += dt;
    this.sea.position.x = p.pos.x;
    this.beam.rotation.y += dt * 0.35;
    if (G.t > (this.cullAt || 0)) {
      // scenery that the fog hides is not drawn at all
      this.cullAt = G.t + 0.4;
      const far = scene.fog.far;
      for (const g of this.patches)
        g.visible = Math.hypot(g.userData.x - camera.position.x, g.userData.z - camera.position.z) < far + 34;
    }
    for (const c of this.critters) c.update(dt, p);
    for (const f of this.frogs)
      if (f.obj.position.distanceTo(p.pos) < 45) {
        if (Math.random() < dt * 0.2) f.shot('Frog_Jump');
        f.loop('Frog_Idle');
        f.update(dt);
      }
    if (p.pos.z > 58) this.school.tick(dt);
    const b = this.boat;
    b.position.y = -0.12 + Math.sin(G.t * 1.3) * 0.1;
    b.rotation.z = Math.sin(G.t * 1.1) * 0.05 - (b.turn || 0) * 0.12 * (this.boating ? 1 : 0);
    b.rotation.x = Math.sin(G.t * 0.9) * 0.03;
    if (this.ash) {
      const d = this.ash.obj.position.distanceTo(p.pos);
      if (d < 70) {
        if (d < 22)
          this.ash.obj.rotation.y +=
            angDiff(
              this.ash.obj.rotation.y,
              Math.atan2(p.pos.x - this.ash.obj.position.x, p.pos.z - this.ash.obj.position.z),
            ) *
            dt *
            2;
        this.ash.loop('Flying_Idle', { speed: 0.6 });
        this.ash.update(dt);
      }
    }
    if (this.whelp) {
      const w = this.whelp;
      w.a += dt * 0.7;
      const x = AT.dragon[0] + Math.sin(w.a) * 5,
        z = AT.dragon[1] + 1 + Math.cos(w.a) * 5;
      w.obj.position.set(x, heightAt(x, z) + 1 + Math.sin(G.t * 2) * 0.3, z);
      w.obj.rotation.y = w.a + Math.PI / 2;
      w.loop('Fast_Flying');
      w.update(dt);
    }
    // the dog trots at your side, out of the way of the camera
    const d = this.pug,
      o = d.obj.position,
      sx = p.pos.x + Math.cos(cam.yaw) * 2,
      sz = p.pos.z - Math.sin(cam.yaw) * 2,
      far = Math.hypot(sx - o.x, sz - o.z);
    if (S.q.pip === 2 && far > 1.1 && !this.swim && !this.boating) {
      if (far > 24) this.pugTo(p.pos);
      const a = Math.atan2(sx - o.x, sz - o.z),
        sp = clamp(far * 3, 2, 11);
      d.obj.rotation.y += angDiff(d.obj.rotation.y, a) * Math.min(1, dt * 8);
      o.x += Math.sin(d.obj.rotation.y) * sp * dt;
      o.z += Math.cos(d.obj.rotation.y) * sp * dt;
      d.hop = (d.hop || 0) + dt * sp * 1.6;
      o.y = damp(o.y, heightAt(o.x, o.z) + Math.abs(Math.sin(d.hop)) * 0.35, 18, dt);
    } else o.y = damp(o.y, heightAt(o.x, o.z), 12, dt);
    if (far < 45) {
      d.loop('Idle');
      d.update(dt);
    }
    // small living things in the air
    if (Math.random() < dt * (this.night > 0.5 ? 9 : 2.5) && p.pos.y > -1) {
      const a = rand(6.28),
        r = rand(4, 22),
        x = p.pos.x + Math.sin(a) * r,
        z = p.pos.z + Math.cos(a) * r,
        h = heightAt(x, z);
      if (h > 0.6)
        puff(V(x, h + rand(0.4, 2.4), z), {
          n: 1,
          color: this.night > 0.5 ? 0xe8ff8a : 0xfff6d8,
          speed: 0.5,
          up: 0.4,
          size: this.night > 0.5 ? 0.2 : 0.1,
          grav: -0.1,
          life: 3,
          drag: 0.3,
        });
    }
    if (p.pos.z > 80)
      for (const v of this.vents)
        if (Math.random() < dt * 14)
          puff(V(v.x + rand(-0.6, 0.6), v.y + 0.8, v.z + rand(-0.6, 0.6)), {
            n: 1,
            color: 0xd8f8ff,
            speed: 0.3,
            up: 5,
            size: 0.34,
            grav: -3,
            life: 2.4,
            drag: 0.6,
          });
  }
  updateDrops(dt) {
    const p = this.p;
    for (const d of [...this.drops]) {
      if (d.space !== this.space) continue;
      d.t += dt;
      const o = d.o.position;
      d.o.rotation.y += dt * 3;
      const far = Math.hypot(o.x - p.pos.x, o.y - p.pos.y - 1, o.z - p.pos.z);
      if (d.still) {
        if (d.y0 === undefined) d.y0 = o.y;
        o.y = d.y0 + Math.sin(G.t * 2) * 0.2;
      } else if (d.t > 0.5 && far < 4.5) {
        tmp
          .set(p.pos.x, p.pos.y + 1, p.pos.z)
          .sub(o)
          .normalize();
        o.addScaledVector(tmp, dt * (8 + d.t * 6));
      } else {
        d.v.y -= 22 * dt;
        o.addScaledVector(d.v, dt);
        const g = Math.max(groundAt(o.x, o.z, o.y + 0.5).y, this.space.name === 'isle' ? -0.2 : 0) + 0.45;
        if (o.y < g) {
          o.y = g;
          d.v.y *= -0.35;
          d.v.x *= 0.6;
          d.v.z *= 0.6;
        }
      }
      if (far < (d.still ? 2 : 1.1) && d.t > 0.3 && !this.ui.talking) {
        if (d.which === 'temple' && this.cageBox.on) continue;
        d.o.removeFromParent();
        this.drops.splice(this.drops.indexOf(d), 1);
        if (d.kind === 'coin') {
          this.S.coins += d.n;
          sfx.pick(4);
          this.ui.refresh();
        } else if (d.kind === 'heart') {
          this.S.hp = Math.min(this.S.max, this.S.hp + 1);
          sfx.good(2);
          this.ui.refresh();
        } else if (d.kind === 'ember') this.gotEmber(d.which);
        else this.give(d.kind);
      }
    }
  }
  updateShots(dt) {
    const p = this.p;
    for (const b of [...this.shots]) {
      const o = b.o.position;
      b.t -= dt;
      b.v.y -= b.g * dt;
      o.addScaledVector(b.v, dt);
      let hit = b.t < 0;
      if (b.foe) {
        puff(o, { n: 1, color: 0xff8a3a, speed: 0.5, up: 0.5, size: 0.4, life: 0.4, grav: 0 });
        if (o.distanceTo(tmp.copy(p.pos).setY(p.pos.y + 1)) < 1.3) {
          this.hitPlayer(o, 1, 9);
          hit = true;
        }
      } else
        for (const f of this.space.foes)
          if (
            f.alive &&
            Math.hypot(f.pos.x - o.x, f.pos.z - o.z) < f.K.r + 0.6 &&
            Math.abs(f.pos.y + f.K.tall * 0.5 - o.y) < f.K.tall * 0.8
          ) {
            f.hurt(this.S.dmg, o.clone().addScaledVector(b.v, -0.05));
            hit = true;
            break;
          }
      const g = groundAt(o.x, o.z, o.y + 0.4).y;
      if (
        o.y < g ||
        (!b.foe &&
          G.colliders.some(
            c =>
              c.on &&
              !c.floor &&
              c.k === 'c' &&
              !c.nocam &&
              o.y > c.y &&
              o.y < c.y + c.h &&
              Math.hypot(o.x - c.x, o.z - c.z) < c.r,
          ))
      )
        hit = true;
      if (hit) {
        if (b.foe) {
          puff(o, { n: 24, color: [0xffb04a, 0xff5d2a], speed: 5, up: 4 });
          sfx.hit();
          if (p.pos.distanceTo(o) < 2) this.hitPlayer(o, 1, 9);
        }
        b.o.removeFromParent();
        this.shots.splice(this.shots.indexOf(b), 1);
      }
    }
  }
  onFall() {
    this.p.respawn();
  }
}
addEventListener('mousedown', e => {
  if (e.button === 0 && G.mode instanceof World) G.mode.mouse = true;
});
addEventListener('mouseup', () => {
  if (G.mode instanceof World) G.mode.mouse = false;
});
