// Everything you can carry, and how it looks in the hand and in the item bar.
import * as THREE from 'three';
import { G, V } from '../engine.js';
import { A, Character, glow } from '../assets.js';
import { mesh, icon } from './kit.js';

const lam = (color, emissive = 0) => new THREE.MeshLambertMaterial({ color, emissive });
const own = m => {
  m.userData.own = true;
  return m;
};
export function rod() {
  const g = new THREE.Group(),
    a = own(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 2.6, 6), lam(0x9a6236))),
    b = own(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 10), lam(0xd9b45a)));
  a.position.y = 1;
  b.rotation.z = Math.PI / 2;
  b.position.set(0.08, 0.2, 0);
  g.add(a, b);
  g.tip = V(0, 2.3, 0);
  return g;
}
export function lantern(lit = true) {
  const g = mesh('h_lantern_standing', 0.75);
  g.position.y = -0.75;
  const o = new THREE.Group();
  o.add(g);
  if (lit) glow(0xffc46a, 1.6, 0.8, o).position.y = -0.4;
  return o;
}
export function ember(s = 1) {
  const g = new THREE.Group(),
    m = own(
      new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.42 * s, 0),
        new THREE.MeshBasicMaterial({ color: 0xffc04a, toneMapped: false }),
      ),
    );
  g.add(m);
  g.core = m;
  glow(0xff8a2a, 3.4 * s, 0.9, g);
  glow(0xffe9a8, 1.4 * s, 1, g);
  return g;
}
export function kite(s = 1) {
  const g = new THREE.Group(),
    geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 0.5, 1.5, -2.3, 0, -0.7, 0, 0.55, -0.7, 0, 0.5, 1.5, 0, 0.55, -0.7, 2.3, 0, -0.7],
      3,
    ),
  );
  geo.computeVertexNormals();
  const m = own(
    new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xff6a4d, side: THREE.DoubleSide, emissive: 0x4a1208 })),
  );
  g.add(m);
  const bar = own(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), lam(0x9a6236)));
  bar.rotation.z = Math.PI / 2;
  bar.position.y = -0.7;
  g.add(bar);
  for (const x of [-0.5, 0.5]) {
    const l = own(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.15, 4), lam(0xfff3da)));
    l.position.set(x, -0.15, 0);
    g.add(l);
  }
  g.scale.setScalar(s);
  return g;
}
const blob = (color, r = 0.5) => {
  const m = new THREE.Mesh(
    new THREE.IcosahedronGeometry(r, 1),
    lam(color, new THREE.Color(color).multiplyScalar(0.25)),
  );
  m.scale.y = 0.75;
  return m;
};
const ring = () => {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 24), lam(0xe8b84a)),
    b = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), lam(0x7fd0ff, 0x204a66));
  b.position.y = -0.45;
  g.add(a, b);
  return g;
};
const sword = () => {
  const c = new Character('knight', { parent: new THREE.Group() }),
    m = c.gear['1H_Sword'].clone();
  m.visible = true;
  m.position.set(0, 0, 0);
  m.rotation.set(0, 0, 0);
  return m;
};

export const ITEMS = {
  sword: { name: 'Sword', text: 'Click to swing. Tilda can sharpen it.', make: sword, turn: [0, 0, -0.8] },
  crossbow: {
    name: 'Crossbow',
    text: 'Click to shoot. It aims for you when something is close to the middle of the view.',
    make: () => mesh('w_crossbow_1handed'),
    turn: [0.6, 0.9, 0.2],
  },
  rod: {
    name: 'Fishing rod',
    text: 'Stand by the water and click to cast. Click when the float dips, then hold and let go to stay on the fish.',
    make: rod,
    turn: [0, 0, -0.8],
  },
  lantern: {
    name: 'Lantern',
    text: 'Lights the way in dark places, and lights old braziers.',
    make: () => lantern(false),
    turn: [0.1, 0.5, 0],
  },
  stew: {
    name: 'Hot stew',
    text: 'Click to eat. Gives back three hearts.',
    make: () => mesh('r_food_stew'),
    turn: [0.7, 0, 0],
    many: true,
  },
  fish: {
    name: 'Fish',
    text: 'Fresh. Click to eat it for one heart, or give it to someone who asks.',
    make: () => mesh('fish'),
    turn: [0.1, 1.2, 0],
    many: true,
  },
  gel: {
    name: 'Slime gel',
    text: 'Sticky and useless, unless you are a blacksmith.',
    make: () => blob(0x6fce5a),
    turn: [0, 0, 0],
    many: true,
  },
  crystal: {
    name: 'Glow crystal',
    text: 'Warm to the touch. They grow in the old mine.',
    make: () => mesh('crystal'),
    turn: [0.2, 0.4, 0],
    many: true,
  },
  kite: {
    name: "Pip's kite",
    text: 'Hold Space in the air to glide.',
    make: () => kite(1),
    turn: [0.9, 0.5, 0],
    passive: true,
  },
  aircap: {
    name: 'Lungcap',
    text: 'A mushroom that breathes for you. Your air lasts twice as long under water.',
    make: () => mesh('h_pumpkin_yellow_small'),
    turn: [0.4, 0, 0],
    passive: true,
  },
  locket: {
    name: "The queen's locket",
    text: 'It belongs to someone who has forgotten who he is.',
    make: ring,
    turn: [0, 0.3, 0],
    passive: true,
  },
  key: {
    name: 'Iron key',
    text: 'Opens the last door of the crypt.',
    make: () => mesh('key', 1),
    turn: [0.3, 0.2, 0.6],
    passive: true,
  },
  hearthstone: {
    name: 'Hearthstone',
    text: 'Tilda made it from glow crystals. It stays warm for a hundred years.',
    make: () => blob(0xff9a4a, 0.5),
    turn: [0, 0, 0],
    passive: true,
  },
  ember: {
    name: 'Ember',
    text: 'A piece of the lighthouse flame.',
    make: () => ember(1).core,
    turn: [0.3, 0.4, 0],
    passive: true,
    many: true,
  },
};
export const pic = id => icon(id, ITEMS[id].make, ITEMS[id].turn);

// Put the chosen thing in the hero's hand.
export function equip(p, id) {
  if (!id || ITEMS[id].passive) return p.hold(null);
  if (id === 'sword') {
    p.setWeapon('sword');
    return;
  }
  const o = id === 'rod' ? rod() : id === 'lantern' ? lantern() : ITEMS[id].make();
  if (id === 'fish') o.scale.setScalar(0.6);
  if (id === 'stew') o.scale.setScalar(0.8);
  p.hold(o, id);
  if (id === 'lantern' && G.quality > 0) {
    const l = new THREE.PointLight(0xffc27a, 30, 16, 1.5);
    l.position.y = 0.4;
    o.add(l);
  }
}
export const hasModel = n => !!A.props[n];
