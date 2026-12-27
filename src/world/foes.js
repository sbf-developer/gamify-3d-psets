// Enemies: they wander, notice you, wind up where you can see it, and strike.
import * as THREE from 'three';
import { G, V, rand, clamp, damp, angDiff, groundAt, pushOut, shake } from '../engine.js';
import { Character, glow } from '../assets.js';
import { puff, debris, ring, say } from '../fx.js';
import { sfx } from '../audio.js';
import { mesh } from './kit.js';

const bones = {
  idle: 'Idle_B',
  move: 'Running_C',
  hit: '1H_Melee_Attack_Chop',
  hurt: 'Hit_A',
  die: 'Death_C_Skeletons',
};
export const KINDS = {
  slime: {
    model: 'slime_green',
    scale: 0.55,
    hp: 3,
    speed: 3,
    dmg: 1,
    reach: 1.8,
    wind: 0.5,
    aggro: 9,
    r: 0.6,
    tall: 1.2,
    coins: 2,
    drop: 'gel',
    name: 'Slime',
    clips: { idle: 'Idle', move: 'Walk', hit: 'Bite_Front', hurt: 'HitRecieve', die: 'Death' },
  },
  wolf: {
    model: 'wolf',
    scale: 0.52,
    hp: 4,
    speed: 6.4,
    dmg: 1,
    reach: 2.1,
    wind: 0.42,
    aggro: 13,
    r: 0.6,
    tall: 1.6,
    coins: 3,
    name: 'Wolf',
    clips: { idle: 'Idle', move: 'Gallop', hit: 'Attack', hurt: 'Idle_HitReact_Left', die: 'Death' },
  },
  crab: {
    model: 'crab',
    scale: 0.6,
    hp: 2,
    speed: 2.6,
    dmg: 1,
    reach: 1.6,
    wind: 0.45,
    aggro: 6,
    r: 0.6,
    tall: 1,
    coins: 2,
    name: 'Crab',
    clips: { idle: 'Idle', move: 'Walk', hit: 'Bite_Front', hurt: 'HitRecieve', die: 'Death' },
  },
  bat: {
    model: 'bat',
    scale: 0.3,
    hp: 2,
    speed: 5,
    dmg: 1,
    reach: 1.7,
    wind: 0.35,
    aggro: 10,
    r: 0.4,
    tall: 2.3,
    fly: 1.2,
    coins: 1,
    name: 'Bat',
    clips: { idle: 'Bat_Flying', move: 'Bat_Flying', hit: 'Bat_Attack', hurt: 'Bat_Hit', die: 'Bat_Death' },
  },
  minion: {
    model: 'skeleton',
    scale: 1,
    hp: 4,
    speed: 4.2,
    dmg: 1,
    reach: 2.1,
    wind: 0.5,
    aggro: 11,
    r: 0.5,
    tall: 2.3,
    coins: 3,
    gear: 'w_Skeleton_Blade',
    name: 'Skeleton',
    clips: bones,
  },
  warrior: {
    model: 'skeleton_warrior',
    scale: 1.12,
    hp: 7,
    speed: 3.8,
    dmg: 1,
    reach: 2.4,
    wind: 0.62,
    aggro: 12,
    r: 0.6,
    tall: 2.6,
    coins: 6,
    gear: 'w_Skeleton_Axe',
    name: 'Guard',
    clips: bones,
  },
  king: {
    model: 'skeleton_warrior',
    scale: 2,
    hp: 26,
    speed: 3.6,
    dmg: 1,
    reach: 4,
    wind: 0.85,
    aggro: 30,
    r: 1.2,
    tall: 5,
    coins: 25,
    gear: 'w_Skeleton_Axe',
    boss: true,
    heavy: true,
    name: 'The Bone King',
    clips: { ...bones, spin: '2H_Melee_Attack_Spin' },
  },
  dragon: {
    model: 'dragon',
    scale: 2.3,
    hp: 30,
    speed: 5,
    dmg: 1,
    reach: 5,
    wind: 0.8,
    aggro: 60,
    r: 2,
    tall: 7,
    fly: 0.6,
    coins: 0,
    boss: true,
    heavy: true,
    fire: 2.6,
    name: 'Ashmaw',
    clips: { idle: 'Flying_Idle', move: 'Fast_Flying', hit: 'Headbutt', hurt: 'HitReact', die: 'Death' },
  },
};

export class Foe {
  constructor(kind, x, z, world) {
    const K = (this.K = KINDS[kind]);
    this.kind = kind;
    this.w = world;
    this.ch = new Character(K.model, { scale: K.scale });
    if (K.gear && this.ch.hand) this.ch.hand.add(mesh(K.gear));
    this.pos = this.ch.obj.position;
    this.home = V(x, 0, z);
    this.pos.set(x, Math.max(0, groundAt(x, z, 60).y), z);
    this.vel = V();
    this.goal = this.pos.clone();
    this.hp = K.hp;
    this.state = 'idle';
    this.t = rand(2);
    this.cool = 0;
    this.turn = 0;
    this.count = 0;
    this.ch.play(K.clips.idle);
    this.ch.mixer.setTime(rand(1.5));
    this.bar = new THREE.Group();
    const strip = c => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ color: c, depthTest: false, fog: false, toneMapped: false }),
      );
      s.center.set(0, 0.5);
      s.renderOrder = 21;
      this.bar.add(s);
      return s;
    };
    this.back = strip(0x2a1a2e);
    this.fill = strip(0xff5d4a);
    this.bar.visible = false;
    G.root.add(this.bar);
  }
  get alive() {
    return this.state !== 'dead';
  }
  say(n) {
    const c = this.K.clips[n];
    if (c) this.ch.loop(c, { speed: n === 'move' ? 1.15 : 1 });
  }
  hurt(dmg, from) {
    if (!this.alive) return false;
    const K = this.K;
    this.hp -= dmg;
    const d = this.pos.clone().sub(from).setY(0);
    if (d.lengthSq() < 0.01) d.set(0, 0, 1);
    this.vel.copy(d.normalize()).multiplyScalar(K.heavy ? 2.5 : 9);
    this.angry = true;
    sfx.hit();
    G.hitstop = K.heavy ? 0.05 : 0.07;
    shake(0.32);
    puff(this.pos.clone().setY(this.pos.y + K.tall * 0.5), { n: 14, color: 0xffffff, speed: 6 });
    say(this.pos.clone().setY(this.pos.y + K.tall + 0.4), String(dmg), { color: '#ffd98a', size: 0.9, dur: 0.7 });
    this.ch.tint(0xffffff, 0.8);
    this.flash = 0.1;
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    if (!K.heavy || this.state !== 'wind') {
      this.state = 'hurt';
      this.t = K.heavy ? 0.12 : 0.34;
      this.ch.shot(K.clips.hurt, { speed: 1.4 });
    }
    return true;
  }
  die() {
    const K = this.K;
    this.state = 'dead';
    this.t = K.boss ? 3 : 1.5;
    this.bar.visible = false;
    this.ch.once = 0;
    this.ch.shot(K.clips.die, { hold: true, speed: 1.2 });
    sfx.smash();
    debris(this.pos.clone().setY(this.pos.y + 0.6), { n: K.boss ? 50 : 10, color: 0xf0e4d0, size: 0.3 });
    this.w.foeDown(this);
  }
  strike() {
    const K = this.K,
      p = this.w.p,
      d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z),
      spin = this.spin;
    sfx.swing();
    if (K.heavy) {
      shake(0.5);
      ring(this.pos, { r: spin ? 6 : 4.5, color: 0xff8a5a });
    }
    const off = Math.abs(angDiff(this.ch.obj.rotation.y, Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z)));
    if (d < K.reach + (spin ? 1.4 : 0.5) && (spin || off < 1) && Math.abs(p.pos.y - this.pos.y) < 2.6)
      this.w.hitPlayer(this.pos, K.dmg, K.heavy ? 14 : 9);
  }
  update(dt) {
    const K = this.K,
      p = this.w.p,
      o = this.pos;
    this.ch.update(dt);
    if (this.flash > 0 && (this.flash -= dt) <= 0) this.ch.tint(0x000000, 0);
    if (this.state === 'dead') {
      this.t -= dt;
      if (this.t < 0) {
        puff(o, { n: 18, color: 0xd9cdde, speed: 4 });
        this.gone = true;
        this.remove();
      }
      return;
    }
    const dx = p.pos.x - o.x,
      dz = p.pos.z - o.z,
      d = Math.hypot(dx, dz),
      sees = this.w.canBeSeen() && (d < K.aggro || (this.angry && d < 26)) && Math.abs(p.pos.y - o.y) < 7;
    if (!sees) this.angry = false;
    this.t -= dt;
    this.cool -= dt;
    let sp = 0,
      face = null;
    if (this.state === 'hurt') {
      if (this.t < 0) this.state = 'idle';
    } else if (this.state === 'wind') {
      if (this.t > 0.15) face = Math.atan2(dx, dz);
      if (this.mark) this.mark.scale.setScalar(1 - (Math.max(0, this.t) / K.wind) * 0.6);
      if (this.t < 0) {
        this.state = 'rest';
        this.t = 0.5;
        this.mark?.removeFromParent();
        this.mark = null;
        this.strike();
        this.spin = false;
      }
    } else if (this.state === 'rest') {
      if (this.t < 0) this.state = 'idle';
    } else if (sees) {
      face = Math.atan2(dx, dz);
      if (K.fire && this.cool < 0 && d > K.reach) {
        this.cool = K.fire * rand(0.8, 1.2);
        this.ch.shot('Punch', { speed: 1.2 });
        this.w.fireball(o.clone().setY(o.y + 3), p);
      }
      if (d < K.reach && this.cool < 0) {
        this.state = 'wind';
        this.t = K.wind;
        this.cool = K.wind + rand(0.9, 1.5);
        this.spin = !!K.clips.spin && ++this.count % 3 === 0;
        const c = this.spin ? K.clips.spin : K.clips.hit,
          len = this.ch.clips[c]?.duration || 1;
        this.ch.once = 0;
        this.ch.shot(c, { speed: (len * 0.5) / K.wind });
        puff(o.clone().setY(o.y + K.tall), { n: 6, color: 0xff5d4a, speed: 2 });
        if (K.heavy) {
          const m = (this.mark = new THREE.Mesh(
            new THREE.CircleGeometry(K.reach + (this.spin ? 1.4 : 0.5), 32),
            new THREE.MeshBasicMaterial({ color: 0xff3d1f, transparent: true, opacity: 0.35, depthWrite: false }),
          ));
          m.rotation.x = -Math.PI / 2;
          m.position.set(o.x, o.y - (K.fly || 0) + 0.06, o.z);
          m.userData.own = true;
          G.root.add(m);
        }
      } else if (d > K.reach * 0.75) sp = K.speed;
      this.say(sp ? 'move' : 'idle');
      if (K.boss && K.clips.spin && !this.called && this.hp < K.hp / 2) {
        this.called = true;
        this.w.callHelp(this);
      }
    } else {
      if (this.t < 0) {
        this.t = rand(2, 6);
        const a = rand(6.28),
          r = rand(1, 5);
        this.goal.set(this.home.x + Math.sin(a) * r, 0, this.home.z + Math.cos(a) * r);
      }
      const gx = this.goal.x - o.x,
        gz = this.goal.z - o.z;
      if (Math.hypot(gx, gz) > 0.6) {
        face = Math.atan2(gx, gz);
        sp = K.speed * 0.35;
      }
      this.say(sp ? 'move' : 'idle');
    }
    if (face !== null) this.ch.obj.rotation.y += angDiff(this.ch.obj.rotation.y, face) * Math.min(1, dt * 9);
    const h = this.ch.obj.rotation.y,
      ox = o.x,
      oz = o.z,
      base = o.y - (K.fly || 0);
    this.vel.multiplyScalar(Math.exp(-7 * dt));
    o.x += (Math.sin(h) * sp + this.vel.x) * dt;
    o.z += (Math.cos(h) * sp + this.vel.z) * dt;
    for (const f of this.w.space.foes)
      if (f !== this && f.alive) {
        const ax = o.x - f.pos.x,
          az = o.z - f.pos.z,
          l = Math.hypot(ax, az),
          m = K.r + f.K.r;
        if (l < m && l > 0.01) {
          o.x += (ax / l) * (m - l) * 0.5;
          o.z += (az / l) * (m - l) * 0.5;
        }
      }
    if (d < K.r + 0.45 && d > 0.01) {
      o.x -= (dx / d) * (K.r + 0.45 - d);
      o.z -= (dz / d) * (K.r + 0.45 - d);
    }
    const q = { x: o.x, y: base, z: o.z };
    pushOut(q, K.r, K.tall);
    const g = groundAt(q.x, q.z, base + 0.6).y;
    if (g < -0.4 || g - base > 1.2 || (this.w.space.name !== 'isle' && g < -0.5)) {
      o.x = ox; // no swimming, no climbing walls, no walking off the floor
      o.z = oz;
    } else {
      o.x = q.x;
      o.z = q.z;
      o.y = damp(base, g, 14, dt) + (K.fly ? K.fly + Math.sin(G.t * 3 + this.home.x) * 0.2 : 0);
    }
    const show = this.hp < K.hp && !K.boss;
    this.bar.visible = show;
    if (show) {
      this.bar.position.set(o.x, o.y + K.tall + 0.35, o.z);
      const k = clamp(this.hp / K.hp, 0, 1);
      this.back.scale.set(1.3, 0.2, 1);
      this.fill.scale.set(1.2 * k, 0.12, 1);
      this.back.center.set(0.5, 0.5);
      this.fill.center.set(0.5 / Math.max(k, 0.01), 0.5);
    }
  }
  remove() {
    this.mark?.removeFromParent();
    this.bar.removeFromParent();
    this.ch.remove();
  }
}
// a soft light for things worth picking up
export const shine = (color, size = 3) => glow(color, size, 0.6, null);
