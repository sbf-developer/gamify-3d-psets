// The floating island that links the worlds.
import * as THREE from 'three';
import { G, V, cam, camera, setSky, freshRoot, addCyl, rand, pick, input, wait } from './engine.js';
import { Character, Scatter, label, glow } from './assets.js';
import { Player } from './player.js';
import { puff } from './fx.js';
import { stone, flame, motes, cyl } from './env.js';
import { hud } from './hud.js';
import { sfx, setSong } from './audio.js';
import { MODES } from './modes.js';

export function portalDisc(color, r = 2.2) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: { t: { value: 0 }, c: { value: new THREE.Color(color) }, k: { value: 0 } },
    vertexShader:
      'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 u;uniform float t,k;uniform vec3 c;void main(){float r=length(u),a=atan(u.y,u.x);float s=sin(a*3.+r*9.-t*3.)*.5+.5,q=sin(a*5.-r*14.+t*4.)*.5+.5;vec3 o=mix(c*.55,c*1.25+.12,s*.7+q*.3);o=mix(o,vec3(1.),smoothstep(.45,0.,r)*(.45+k*.5));gl_FragColor=vec4(o,smoothstep(1.,.86,r)*.96);\n#include <colorspace_fragment>\n}',
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat);
  m.userData.own = true;
  G.updaters.add(dt => {
    mat.uniforms.t.value += dt;
    mat.uniforms.k.value += ((m.hot ? 1 : 0) - mat.uniforms.k.value) * Math.min(1, dt * 8);
  });
  return m;
}
export function island(x, y, z, r, seed = 1, parentScatter, { grass = 0x7fb84e, rock = 0x8a7466, solid = true } = {}) {
  const g = new THREE.CylinderGeometry(r, r * 0.94, 1.1, 40, 1),
    u = new THREE.ConeGeometry(r * 0.95, r * 0.95, 26, 5);
  u.rotateX(Math.PI);
  u.translate(0, -r * 0.475 - 1, 0);
  const wob = a => 1 + Math.sin(a * 3 + seed) * 0.05 + Math.sin(a * 7 + seed * 2) * 0.03;
  for (const q of [g, u]) {
    const p = q.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i),
        Z = p.getZ(i),
        Y = p.getY(i),
        a = Math.atan2(Z, X),
        w = wob(a) * (q === u ? 1 + Math.sin(a * 9 + Y * 1.7 + seed) * 0.13 : 1);
      p.setX(i, X * w);
      p.setZ(i, Z * w);
      if (q === u && Y < -1.2) p.setY(i, Y * (1 + Math.sin(a * 5 + seed) * 0.12));
    }
    q.computeVertexNormals();
  }
  const a = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: grass, roughness: 1, flatShading: true })),
    b = new THREE.Mesh(u, new THREE.MeshStandardMaterial({ color: rock, roughness: 1, flatShading: true }));
  a.position.set(x, y - 0.55, z);
  b.position.set(x, y, z);
  a.receiveShadow = true;
  for (const m of [a, b]) {
    m.userData.own = true;
    G.root.add(m);
  }
  if (solid) addCyl(x, y - 1.1, z, r * 0.95, 1.1, { floor: true });
}
export function clouds(s, n, r0, r1, y0, y1, sc = 6) {
  for (let i = 0; i < n; i++) {
    const a = rand(6.28),
      r = rand(r0, r1);
    s.put(
      pick(['cloud_big', 'cloud_small']),
      Math.sin(a) * r,
      rand(y0, y1),
      Math.cos(a) * r,
      rand(6),
      rand(0.6, 1.4) * sc,
    );
  }
}

const SPOTS = { runoff: [-16.5, -1], words: [-11, -11.5], movies: [0, -16.5], stage: [11, -11.5], isles: [16.5, -1] };
export class Hub {
  constructor(open) {
    this.open = open;
  }
  async enter() {
    freshRoot();
    setSong('hub');
    hud.reset();
    document.body.classList.add('hub');
    setSky({
      top: '#3f6fc4',
      mid: '#ffd9a8',
      bot: '#e79a86',
      sun: [30, 24, -30],
      sunCol: '#ffe0b0',
      sunI: 3,
      hemiTop: '#cfe2ff',
      hemiBot: '#c98f7a',
      hemiI: 1.7,
      fog: '#f3c4a0',
      near: 60,
      far: 210,
    });
    const s = new Scatter(),
      far = new Scatter();
    island(0, 0, 0, 24, 1);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283 + 0.2;
      if (Math.cos(a) < 0.1) continue;
      const x = Math.sin(a) * rand(19, 21.5),
        z = Math.cos(a) * rand(19, 21.5);
      if (Math.hypot(x, z - 18) < 6) continue;
      const n = pick(['trees_A_large', 'trees_B_large', 'trees_A_medium', 'tree_single_A', 'tree_single_B']);
      s.put(n, x, 0, z, rand(6), n.includes('single') ? 4 : 2.8);
      addCyl(x, 0, z, n.includes('single') ? 0.6 : 2, 5);
    }
    for (let i = 0; i < 24; i++) {
      const a = rand(6.28),
        r = rand(8, 21);
      s.put(
        pick(['rock_single_A', 'rock_single_C', 'rock_single_D']),
        Math.sin(a) * r,
        -0.05,
        Math.cos(a) * r,
        rand(6),
        rand(1.4, 2.6),
      );
    }
    for (const [n, x, z, ry, sc] of [
      ['building_home_A_red', -17, 10.5, 1.9, 4.4],
      ['building_windmill_red', 18, 10.5, -1.9, 4.4],
      ['building_well_blue', 7.5, 4.5, 0.4, 3.2],
      ['building_market_yellow', 9, 12.5, -2.4, 3.4],
    ]) {
      s.put(n, x, 0, z, ry, sc);
      addCyl(x, 0, z, sc * 0.55, 6);
    }
    // stepping stones from the middle to each portal
    for (const k in SPOTS) {
      const [x, z] = SPOTS[k];
      for (let i = 1; i < 6; i++)
        s.put('floor_tile_small', (x * i) / 6.6 + rand(-0.2, 0.2), 0.06, (z * i) / 6.6 + rand(-0.2, 0.2), rand(6), 0.8);
    }
    s.put('floor_tile_large', 0, 0.05, 0, 0.4, 1.1);
    this.portals = [];
    for (const k of Object.keys(MODES)) if (SPOTS[k] && !MODES[k].hidden) this.portal(k, s);
    s.build();
    [
      [-46, -6, -52, 15, 'building_castle_blue', 7],
      [50, 4, -46, 13, 'building_church_blue', 8],
      [-62, 9, 8, 11, 'building_tower_A_red', 7],
      [60, -9, 20, 14, 'mountain_A_grass_trees', 8],
      [4, 15, -92, 18, 'building_castle_blue', 6],
      [-24, -12, 62, 12, 'mountain_C_grass', 7],
    ].forEach(([x, y, z, r, n, sc], i) => {
      island(x, y, z, r, i * 3 + 2, null, { solid: false });
      far.put(n, x, y, z, rand(6), sc);
      for (let j = 0; j < 7; j++) {
        const a = rand(6.28),
          q = rand(r * 0.45, r * 0.82);
        far.put(
          pick(['trees_A_large', 'trees_B_medium', 'tree_single_B', 'building_home_B_yellow', 'building_home_A_green']),
          x + Math.sin(a) * q,
          y,
          z + Math.cos(a) * q,
          rand(6),
          3,
        );
      }
    });
    clouds(far, 46, 42, 150, -34, -10, 9);
    clouds(far, 16, 70, 160, 22, 48, 7);
    far.build({ cast: false, receive: false });
    motes(0xfff0c0, 22);
    this.npc = [];
    for (const [k, x, z, an, t] of [
      [
        'mage',
        -4.5,
        5,
        'Idle',
        'Pick a portal. Red is C, gold is Python, violet is SQL. Green is the exam hall. And when you need a break, the blue one is just for fun.',
      ],
      ['barbarian', 8.5, -0.5, 'Sit_Floor_Idle', 'Say it out loud while you play. That is the part they grade.'],
      ['knight', -8.5, 0.5, 'Idle', 'The panel on the right is your own code. It lights up when you run it.'],
    ]) {
      const c = new Character(k);
      c.obj.position.set(x, 0, z);
      c.obj.rotation.y = Math.atan2(-x, 6 - z);
      c.play(an);
      c.line = t;
      addCyl(x, 0, z, 0.55, 2);
      this.npc.push(c);
    }
    if (!this.attract) this.start();
  }
  portal(k, s) {
    const M = MODES[k],
      [x, z] = SPOTS[k],
      ry = Math.atan2(-x, -z),
      g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    G.root.add(g);
    const st = stone(0xa79bb0);
    const base = cyl(4, 4.5, 0.4, st, 12);
    base.position.y = 0.2;
    g.add(base);
    addCyl(x, 0, z, 4.1, 0.4, { floor: true });
    const n = 13;
    for (let i = 0; i <= n; i++) {
      const a = -0.42 + ((Math.PI + 0.84) * i) / n,
        b = new THREE.Mesh(
          new THREE.BoxGeometry(1.05, 1.02, 1.3),
          i === 6 || i === 7 ? new THREE.MeshStandardMaterial({ color: M.color, roughness: 0.6 }) : st,
        );
      b.position.set(Math.cos(a) * 3.1, 3.3 + Math.sin(a) * 3.1, 0);
      b.rotation.z = a;
      b.castShadow = b.receiveShadow = true;
      b.userData.own = true;
      g.add(b);
    }
    const d = portalDisc(M.color, 2.65);
    d.position.y = 3.3;
    g.add(d);
    const gl = glow(M.color, 11, 0.4, g);
    gl.position.set(0, 3.3, -0.3);
    const c = Math.cos(ry),
      q = Math.sin(ry);
    for (const o of [-1, 1]) {
      addCyl(x + c * 2.9 * o, 0, z - q * 2.9 * o, 0.7, 5);
      s.put('torch_lit', x + c * 4.6 * o + q * 0.6, 0.9, z - q * 4.6 * o + c * 0.6, 0, 1.6);
      flame(x + c * 4.6 * o + q * 0.6, 2.2, z - q * 4.6 * o + c * 0.6, 0.9);
    }
    const got = M.levels.reduce((n, _, i) => n + (G.save[k + i] || 0), 0);
    const l = label(
      [
        { t: M.portal, size: 0.84 },
        { t: M.open ? M.lang : `${M.lang}   ${got} / ${M.levels.length * 3} stars`, size: 0.56, c: '#fff3da' },
      ],
      { size: 2.1, w: 520, h: 190, fade: 5, stroke: '#2a1a2e', color: '#fff' },
    );
    l.position.set(x, 8.7, z);
    this.portals.push({ k, pos: V(x, 0, z), d, M });
  }
  start() {
    const p = (G.player = new Player());
    p.place(0, 0, 11, Math.PI);
    cam.pitch = 0.3;
    hud.show(true);
    const total = Object.entries(G.save).reduce((a, [k, v]) => a + (/\d$/.test(k) ? v : 0), 0);
    hud.objective(
      'The island',
      G.save.again?.length
        ? `*${G.save.again.length}* exam ${G.save.again.length === 1 ? 'question' : 'questions'} to practise again, behind the green portal.`
        : total
          ? `You have *${total} ${total === 1 ? 'star' : 'stars'}*. Pick a portal.`
          : 'Run into a portal to start. *Red* is Runoff.',
    );
    wait(7).then(() => hud.objective('', ''));
  }
  update(dt) {
    for (const c of this.npc) c.update(dt);
    if (this.attract) {
      this.a = (this.a ?? 0.5) + dt * 0.05;
      const a = Math.sin(this.a) * 0.5 - 0.15;
      camera.position.set(Math.sin(a) * 27, 8.5, Math.cos(a) * 27);
      cam.look.set(-4, 4, -5);
      camera.lookAt(cam.look);
      return;
    }
    const p = G.player;
    let pr = false;
    for (const q of this.portals) {
      const d = q.pos.distanceTo(p.pos);
      q.d.hot = d < 6;
      if (d < 1.9 && !this.gone) {
        this.gone = true;
        sfx.portal();
        puff(p.pos.clone().setY(2), { n: 50, color: q.M.color, speed: 9, up: 7 });
        p.pos.copy(q.pos).multiplyScalar(0.68);
        p.vel.set(0, 0, 0);
        this.open(q.k);
        setTimeout(() => {
          this.gone = false;
        }, 500);
      }
    }
    for (const c of this.npc) {
      const o = c.obj.position;
      if (o.distanceTo(p.pos) < 3.2) {
        hud.prompt('E', 'talk');
        pr = true;
        if (input.hit('use')) {
          hud.toast(c.line, 'info', 5);
          sfx.pick(2);
          if (c.cur === c.acts.Idle) c.shot('Interact');
        }
      }
    }
    if (!pr) hud.prompt(null);
  }
}
