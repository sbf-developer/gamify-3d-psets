// Third-person hero: run, double jump, dash, attack, carry.
import * as THREE from 'three';
import { G, V, input, cam, clamp, damp, angDiff, groundAt, pushOut, shake } from './engine.js';
import { Character } from './assets.js';
import { puff, ring } from './fx.js';
import { sfx } from './audio.js';

export class Player {
  constructor(kind = 'rogue_hooded') {
    this.ch = new Character(kind, { show: ['1H_Sword'] });
    this.obj = this.ch.obj;
    this.pos = this.obj.position;
    this.vel = V();
    this.heading = 0;
    this.speed = 0;
    this.grounded = true;
    this.coyote = 0;
    this.buf = 0;
    this.jumps = 0;
    this.dashT = 0;
    this.dashCd = 0;
    this.atkT = 0;
    this.atkCd = 0;
    this.stun = 0;
    this.inv = 0;
    this.stepT = 0;
    this.squash = 0;
    this.locked = false;
    this.maxSpeed = 8.6;
    this.weapon = null;
    this.lane = null;
    this.safe = V();
    this.floorY = -14;
    this.lastGround = null;
    this.carry = null;
    this.setWeapon('sword');
  }
  setWeapon(w) {
    // the sword and the axe come from the other KayKit heroes; both fit the same hand
    this.weapon = w;
    if (this.wMesh) this.wMesh.removeFromParent();
    const src = w === 'axe' ? ['barbarian', '2H_Axe'] : ['knight', '1H_Sword'];
    const c = new Character(src[0], { parent: new THREE.Group() });
    const m = c.gear[src[1]];
    if (m && this.ch.hand) {
      m.visible = true;
      this.ch.hand.add(m);
      this.wMesh = m;
    }
    for (const k in this.ch.gear) if (!/Hat|Helmet|Cape|Hood/.test(k)) this.ch.gear[k].visible = false;
    if (w === null && this.wMesh) this.wMesh.visible = false;
  }
  place(x, y, z, h = 0) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.heading = h;
    this.safe.copy(this.pos);
    this.stun = 0;
    cam.yaw = h + Math.PI;
    cam.look.set(x, y + cam.height, z);
  }
  // Put any object in the right hand.
  hold(obj, kind = 'tool') {
    this.wMesh?.removeFromParent();
    this.wMesh = obj;
    this.weapon = obj ? kind : null;
    if (obj) this.ch.hand.add(obj);
  }
  forward() {
    return V(Math.sin(this.heading), 0, Math.cos(this.heading));
  }
  hurt(from, power = 9) {
    if (this.inv > 0) return false;
    this.inv = 1.2;
    this.stun = 0.45;
    const d = this.pos.clone().sub(from);
    d.y = 0;
    if (d.lengthSq() < 0.01) d.set(0, 0, 1);
    d.normalize();
    this.vel.set(d.x * power, 7, d.z * power);
    this.grounded = false;
    this.ch.shot('Hit_A', { speed: 1.3 });
    sfx.hit();
    shake(0.6);
    G.hitstop = 0.06;
    G.mode?.onHurt?.();
    return true;
  }
  respawn() {
    this.pos.copy(this.safe);
    this.pos.y += 0.5;
    this.vel.set(0, 0, 0);
    this.inv = 1.5;
    puff(this.pos, { n: 24, color: 0xffb52e, speed: 5 });
    sfx.portal();
  }
  update(dt) {
    const p = this.pos,
      v = this.vel,
      ch = this.ch;
    for (const k of ['stun', 'inv', 'dashCd', 'atkCd', 'coyote', 'buf']) if (this[k] > 0) this[k] -= dt;
    if (G.mode?.drive?.(this, dt)) return; // swimming, sailing and the like move the hero themselves
    let ix = 0,
      iz = 0;
    if (!this.locked && this.stun <= 0) {
      ix = (input.down.right ? 1 : 0) - (input.down.left ? 1 : 0);
      iz = (input.down.down ? 1 : 0) - (input.down.up ? 1 : 0);
      if (this.auto) {
        ix = this.auto.x;
        iz = this.auto.z;
      }
    }
    const il = Math.hypot(ix, iz);
    if (il > 1) {
      ix /= il;
      iz /= il;
    }
    const y = cam.kind === 'side' || this.auto?.world ? 0 : cam.yaw;
    const c = Math.cos(y),
      s = Math.sin(y);
    const wx = ix * c + iz * s,
      wz = -ix * s + iz * c;
    const busy = this.atkT > 0 && this.grounded ? 0.35 : 1;
    const sp = (this.gliding ? 13 : this.maxSpeed) * busy;
    if (this.dashT > 0) {
      this.dashT -= dt;
      puff(p.clone().setY(p.y + 0.8), { n: 1, color: 0xfff3da, speed: 0.5, up: 0.5, size: 0.4, life: 0.3, grav: 0 });
      if (this.dashT <= 0) {
        v.x *= 0.5;
        v.z *= 0.5;
      }
    } else {
      const ac = this.grounded ? 14 : 6.5;
      if (this.stun <= 0) {
        v.x = damp(v.x, wx * sp, ac, dt);
        v.z = damp(v.z, wz * sp, ac, dt);
      } else {
        v.x = damp(v.x, 0, 1.5, dt);
        v.z = damp(v.z, 0, 1.5, dt);
      }
    }
    if (il > 0.1 && this.atkT <= 0.12 && this.dashT <= 0)
      this.heading += angDiff(this.heading, Math.atan2(wx, wz)) * (1 - Math.exp(-15 * dt));
    if (!this.locked) {
      if (input.hit('jump')) this.buf = 0.14;
      if (this.buf > 0 && this.stun <= 0) {
        if (this.grounded || this.coyote > 0) {
          v.y = 11.8;
          this.grounded = false;
          this.coyote = 0;
          this.buf = 0;
          this.jumps = 1;
          ch.shot('Jump_Start', { speed: 2.2 });
          sfx.jump();
          puff(p, { n: 8, color: 0xeadfd2, speed: 3, up: 1, size: 0.35 });
          this.squash = -0.25;
        } else if (this.jumps < 2) {
          v.y = 10.8;
          this.jumps = 2;
          this.buf = 0;
          this.flip = 0.45;
          sfx.jump();
          ring(p, { color: 0xffb52e, r: 1.6, dur: 0.35, y: 0 });
          puff(p, { n: 10, color: 0xffd98a, speed: 3 });
        }
      }
      if (!input.down.jump && v.y > 5 && !this.auto) v.y -= 34 * dt;
      if (input.hit('dash') && this.dashCd <= 0 && this.stun <= 0) {
        this.dashT = 0.2;
        this.dashCd = 0.65;
        const d = il > 0.1 ? V(wx, 0, wz).normalize() : this.forward();
        if (cam.kind === 'side') {
          d.z = 0;
          d.normalize();
        }
        v.set(d.x * 21, Math.max(v.y, 1.5), d.z * 21);
        this.heading = Math.atan2(d.x, d.z);
        sfx.dash();
        ch.shot('Dodge_Forward', { speed: 1.7 });
      }
      if (input.hit('attack') && this.atkCd <= 0 && this.stun <= 0 && !G.mode?.onAttackPress?.()) this.attack();
    }
    if (this.atkT > 0) {
      const was = this.atkT;
      this.atkT -= dt;
      if (was > this.atkHit && this.atkT <= this.atkHit) this.strike();
    }
    v.y -= (v.y < 0 ? 34 : 27) * dt;
    v.y = Math.max(v.y, -30);
    this.airT = this.grounded ? 0 : (this.airT || 0) + dt;
    this.gliding = !this.grounded && this.airT > 0.35 && v.y < 0 && input.down.jump && !!G.mode?.canGlide?.();
    if (this.gliding) {
      v.y = Math.max(v.y, -2.1);
      if (il < 0.1) {
        const f = this.forward();
        v.x = damp(v.x, f.x * 9, 8, dt);
        v.z = damp(v.z, f.z * 9, 8, dt);
      }
    }
    if (this.dashT > 0) v.y = Math.max(v.y, 0);
    const oy = p.y;
    p.addScaledVector(v, dt);
    if (this.lane !== null) {
      p.z = clamp(p.z, this.lane[0], this.lane[1]);
    }
    pushOut(p, 0.42, 1.8);
    G.mode?.constrain?.(p, v);
    const g = groundAt(p.x, p.z, Math.max(oy, p.y));
    const was = this.grounded;
    if (v.y <= 0 && p.y <= g.y + (was ? 0.35 : 0.02)) {
      p.y = g.y;
      if (!was) {
        const hard = -v.y;
        ch.once = 0;
        sfx.land();
        this.squash = clamp(hard / 40, 0.1, 0.4);
        puff(p, { n: clamp(hard | 0, 5, 18), color: 0xeadfd2, speed: 3.5, up: 1, size: 0.35, life: 0.45 });
        G.mode?.onLand?.(g.c, hard);
      }
      v.y = 0;
      this.grounded = true;
      this.jumps = 0;
      this.lastGround = g.c;
      if (g.c && !g.c.unsafe)
        this.safe.set(
          clamp(p.x, g.c.k === 'b' ? g.c.x - g.c.w + 0.5 : p.x, g.c.k === 'b' ? g.c.x + g.c.w - 0.5 : p.x),
          p.y,
          p.z,
        );
      if (g.c?.vel) p.addScaledVector(g.c.vel, dt);
    } else {
      if (was) this.coyote = 0.11;
      this.grounded = false;
    }
    if (p.y < this.floorY) {
      if (G.mode?.onFall) G.mode.onFall();
      else this.respawn();
    }
    this.speed = Math.hypot(v.x, v.z);
    // animation
    if (this.atkT <= 0 && this.dashT <= 0) {
      if (!this.grounded) {
        if (ch.once <= 0) ch.loop('Jump_Idle', { fade: 0.12 });
      } else if (this.speed > 1) {
        ch.once = Math.min(ch.once, 0.05);
        ch.loop('Running_A', { speed: clamp(this.speed / 7, 0.6, 1.5), fade: 0.12 });
      } else ch.loop('Idle', { fade: 0.2 });
    }
    if (this.grounded && this.speed > 3) {
      this.stepT -= dt * this.speed;
      if (this.stepT < 0) {
        this.stepT = 2.7;
        sfx.step();
        puff(p, { n: 2, color: 0xeadfd2, speed: 1, up: 0.8, size: 0.28, life: 0.4 });
      }
    }
    this.squash = damp(this.squash, 0, 11, dt);
    const q = this.squash;
    ch.model.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
    const turn = angDiff(this.obj.rotation.y, this.heading);
    this.obj.rotation.y = this.heading;
    ch.model.rotation.z = damp(ch.model.rotation.z, clamp((-turn / Math.max(dt, 0.001)) * 0.03, -0.28, 0.28), 8, dt);
    if (this.flip > 0) {
      this.flip -= dt;
      ch.model.rotation.x = (1 - Math.max(0, this.flip) / 0.45) * Math.PI * 2;
      ch.model.position.y = Math.sin((1 - Math.max(0, this.flip) / 0.45) * Math.PI) * 0.9;
    } else {
      ch.model.rotation.x = damp(
        ch.model.rotation.x % (Math.PI * 2) > 3 ? 0 : ch.model.rotation.x,
        this.grounded ? clamp(this.speed * 0.012, 0, 0.12) : 0,
        10,
        dt,
      );
      ch.model.position.y = 0;
    }
    this.obj.visible = this.inv <= 0 || Math.sin(G.t * 38) > -0.4;
    ch.update(dt);
  }
  attack() {
    const axe = this.weapon === 'axe';
    if (!this.weapon) return;
    this.combo = G.t - (this.lastAtk || 0) < 0.7 ? ((this.combo || 0) + 1) % 2 : 0;
    this.lastAtk = G.t;
    const sp = axe ? 1.5 : 2;
    const n = axe ? '2H_Melee_Attack_Chop' : ['1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop'][this.combo];
    const d = this.ch.shot(n, { speed: sp });
    this.atkT = d * 0.8;
    this.atkHit = this.atkT * (axe ? 0.42 : 0.55);
    this.atkCd = d * 0.72;
    G.mode?.aimAssist?.();
    if (!axe) {
      const f = this.forward();
      this.vel.x += f.x * 4;
      this.vel.z += f.z * 4;
    }
    sfx.swing();
  }
  strike() {
    const f = this.forward(),
      at = this.pos.clone().addScaledVector(f, 1.5);
    at.y += 0.9;
    puff(at, { n: 5, color: 0xffffff, speed: 3, up: 1, size: 0.22, life: 0.25 });
    if (this.weapon === 'axe' && this.grounded) {
      shake(0.35);
      ring(this.pos.clone().addScaledVector(f, 1.8), { r: 2.6, color: 0xffd98a });
    }
    G.mode?.onStrike?.(at, f);
  }
}
