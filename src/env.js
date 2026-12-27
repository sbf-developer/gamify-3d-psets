// Shared scenery: lava, cloud sea, torches, stone shapes, and the clutter used by several worlds.
import * as THREE from 'three';
import { G, V, rand } from './engine.js';
import { glow } from './assets.js';
import { puff } from './fx.js';

const own = m => {
  m.userData.own = true;
  return m;
};
export const stone = (color = 0x8d8296, rough = 0.95) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, flatShading: true });
export function lathe(points, mat, seg = 64) {
  mat.side = THREE.DoubleSide; // the stands are seen from the inside, the rim from above
  const m = own(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        points.map(p => new THREE.Vector2(p[0], p[1])),
        seg,
      ),
      mat,
    ),
  );
  m.receiveShadow = true;
  G.root.add(m);
  return m;
}
export function fluid({
  y = -3,
  r = 90,
  a = '#5a0f12',
  b = '#ff5a1f',
  c = '#ffd76a',
  scale = 0.16,
  speed = 0.25,
  hot = 1,
} = {}) {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      t: { value: 0 },
      a: { value: new THREE.Color(a) },
      b: { value: new THREE.Color(b) },
      c: { value: new THREE.Color(c) },
      s: { value: scale },
      hot: { value: hot },
    },
    vertexShader:
      '#include <fog_pars_vertex>\nvarying vec2 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xz;vec4 mvPosition=viewMatrix*q;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <fog_pars_fragment>
    varying vec2 w;uniform float t,s,hot;uniform vec3 a,b,c;
    vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
    float cell(vec2 p){vec2 i=floor(p),f=fract(p);float d1=9.,d2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g);o=.5+.45*sin(t+6.28*o);float d=length(g+o-f);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return d2-d1;}
    void main(){float e=cell(w*s),g=cell(w*s*.37+3.);float k=smoothstep(.0,.42,e);vec3 col=mix(mix(c,b,smoothstep(.0,.13,e)),a,k*.92);col=mix(col,b,(1.-smoothstep(0.,.25,g))*.35);gl_FragColor=vec4(col*hot,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    }`,
  });
  const m = own(new THREE.Mesh(new THREE.CircleGeometry(r, 48), mat));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  G.root.add(m);
  G.updaters.add(dt => {
    mat.uniforms.t.value += dt * speed * 4;
  });
  return m;
}
export function flame(x, y, z, s = 1, light = false) {
  const a = glow(0xff8a2a, 2.3 * s, 0.85),
    b = glow(0xffe08a, 0.95 * s, 1);
  a.position.set(x, y, z);
  b.position.set(x, y, z);
  let L;
  if (light && G.quality > 1) {
    L = new THREE.PointLight(0xff9a48, 40 * s, 18 * s, 1.7);
    L.position.set(x, y + 0.4, z);
    G.root.add(L);
  }
  const o = rand(9);
  let t = 0;
  G.updaters.add(dt => {
    if (a.parent && !a.parent.visible) return; // its room is not on screen
    const f = 0.88 + Math.sin(G.t * 11 + o) * 0.07 + Math.sin(G.t * 23 + o * 3) * 0.05;
    a.scale.setScalar(2.3 * s * f);
    b.scale.set(0.8 * s * f, 1.15 * s * f, 1);
    if (L) L.intensity = 40 * s * f;
    t -= dt;
    if (t < 0 && G.quality > 0) {
      t = rand(0.25, 0.7);
      puff(V(x, y + 0.2, z), { n: 1, color: 0xffb04a, speed: 0.4, up: 2, size: 0.13, grav: -1.5, life: 0.9 });
    }
  });
}
export function motes(color, n = 40, box = 26, y = 6) {
  G.updaters.add(() => {
    if (Math.random() < n / 60 && G.player) {
      const p = G.player.pos;
      puff(V(p.x + rand(-box, box), rand(0, y) + p.y - 1, p.z + rand(-box, box)), {
        n: 1,
        color,
        speed: 0.4,
        up: 0.5,
        size: 0.14,
        grav: -0.25,
        life: 2.6,
        drag: 0.3,
      });
    }
  });
}
export function cyl(r1, r2, h, mat, seg = 24) {
  const m = own(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat));
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function crown(s = 1) {
  const g = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({
      color: 0xffc02e,
      metalness: 0.55,
      roughness: 0.28,
      emissive: 0x7a4a00,
      emissiveIntensity: 0.6,
      side: THREE.DoubleSide,
    });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.55, 0.42, 20, 1, true), m);
  g.add(b);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283,
      c = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.5, 4), m);
    c.position.set(Math.cos(a) * 0.6, 0.4, Math.sin(a) * 0.6);
    g.add(c);
    const q = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xff5d4a, emissive: 0xff5d4a, emissiveIntensity: 0.5 }),
    );
    q.position.set(Math.cos(a) * 0.6, 0.7, Math.sin(a) * 0.6);
    g.add(q);
  }
  g.traverse(o => {
    if (o.isMesh) o.castShadow = true;
  });
  g.scale.setScalar(s);
  return g;
}
export function gong() {
  const g = new THREE.Group(),
    w = stone(0x7a4a2c),
    m = new THREE.MeshStandardMaterial({ color: 0xd99a34, metalness: 0.6, roughness: 0.35, emissive: 0x4a2a00 });
  for (const x of [-1.25, 1.25]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.4, 0.25), w);
    p.position.set(x, 1.7, 0);
    g.add(p);
  }
  const t = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.28, 0.3), w);
  t.position.y = 3.4;
  g.add(t);
  const d = new THREE.Group(),
    a = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.14, 28), m),
    b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 10), m);
  a.rotation.x = Math.PI / 2;
  b.scale.z = 0.5;
  b.position.z = 0.08;
  d.add(a, b);
  d.position.y = 2;
  g.add(d);
  g.disc = d;
  g.traverse(o => {
    if (o.isMesh) o.castShadow = true;
  });
  return g;
}
export function arrow(color = 0xffb52e) {
  const m = own(
    new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 4), new THREE.MeshBasicMaterial({ color, toneMapped: false })),
  );
  m.rotation.x = Math.PI;
  m.visible = false;
  G.root.add(m);
  return m;
}
