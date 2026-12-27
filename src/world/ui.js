// The small set of things drawn over the isles: hearts, the item bar, one line that says what is next, talk and the bag.
import { V, camera, clamp, wait } from '../engine.js';
import { hud } from '../hud.js';
import { sfx } from '../audio.js';
import { ITEMS, pic } from './items.js';

const el = (cls, parent, html = '') => {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  parent.append(d);
  return d;
};
const HEART = 'M12 21 2.6 11.6A6 6 0 0 1 11 3.2l1 1 1-1a6 6 0 0 1 8.4 8.4z';
const q = V();
export class UI {
  constructor(w) {
    this.w = w;
    this.keys = {}; // key presses kept for the conversation, which runs between frames
    document.body.classList.add('isles');
    this.box = el('isle-ui', document.getElementById('hud'));
    this.goal = el('i-goal', this.box);
    this.mark = el('i-mark', this.box, '<b></b><span></span>');
    const bot = el('i-bottom', this.box);
    this.stat = el('i-stat', bot);
    this.bar = el('i-bar', bot);
    this.air = el('i-air', this.box, '<i></i>');
    this.boss = el('i-boss', this.box, '<span></span><i><b></b></i>');
    this.fish = el('i-fish', this.box, '<i class="zone"></i><i class="fishy"></i><b></b>');
    this.talk = el('i-talk', this.box);
    this.sea = el('i-sea', this.box);
    for (const e of [this.air, this.boss, this.fish, this.talk, this.sea, this.mark]) e.hidden = true;
  }
  close() {
    document.body.classList.remove('isles', 'talking');
    this.box.remove();
  }
  refresh() {
    const S = this.w.S;
    this.stat.innerHTML =
      `<span class="hs">${Array.from({ length: S.max }, (_, i) => `<svg viewBox="0 0 24 22" class="${i < S.hp ? '' : 'off'}"><path d="${HEART}"/></svg>`).join('')}</span>` +
      `<span class="co"><i></i>${S.coins}</span>`;
    this.bar.innerHTML = S.slots
      .map((id, i) => {
        const n = id && S.items[id];
        return `<div class="${i === S.sel ? 'on' : ''}"><u>${i + 1}</u>${n ? `<img alt="" src="${pic(id)}">${ITEMS[id].many ? `<em>${n}</em>` : ''}` : ''}</div>`;
      })
      .join('');
  }
  setGoal(t, sub) {
    const h = `<strong>${hud.esc(t)}</strong><span>${hud.rich(sub)}</span>`;
    if (this._g === h) return;
    this._g = h;
    this.goal.innerHTML = h;
    this.goal.classList.remove('new');
    void this.goal.offsetWidth;
    this.goal.classList.add('new');
  }
  // A small diamond over the place to go, pinned to the edge of the screen when it is behind you.
  point(at) {
    const m = this.mark,
      p = this.w.p;
    if (!at || this.talking || !p) {
      m.hidden = true;
      return;
    }
    const d = Math.hypot(at.x - p.pos.x, at.z - p.pos.z);
    m.hidden = d < 6;
    if (m.hidden) return;
    q.set(at.x, at.y + 3.6, at.z).project(camera);
    let x = q.x,
      y = q.y;
    const behind = q.z > 1;
    if (behind || Math.abs(x) > 0.93 || y > 0.78 || y < -0.45) {
      if (behind) {
        x = x > 0 ? -0.93 : 0.93; // turn this way
        y = 0;
      }
      x = clamp(x, -0.93, 0.93);
      y = clamp(y, -0.45, 0.72);
    }
    m.style.transform = `translate(-50%,-50%) translate(${(((x + 1) / 2) * innerWidth).toFixed(1)}px,${(((1 - y) / 2) * innerHeight).toFixed(1)}px)`;
    const t = Math.round(d) + ' m';
    if (m._t !== t) m.lastChild.textContent = m._t = t;
  }
  meter(name, k) {
    const e = this[name];
    e.hidden = k === null;
    if (k !== null) e.querySelector('i').style.width = clamp(k, 0, 1) * 100 + '%';
  }
  bossBar(foe) {
    const on = foe && foe.alive;
    this.boss.hidden = !on;
    if (!on) return;
    this.boss.firstChild.textContent = foe.K.name;
    this.boss.querySelector('b').style.width = clamp(foe.hp / foe.K.hp, 0, 1) * 100 + '%';
  }
  // ---- talk ----
  open() {
    this.talking = true;
    this.talk.hidden = false;
    document.body.classList.add('talking');
    hud.prompt(null);
  }
  shut() {
    this.talking = false;
    this.talk.hidden = true;
    document.body.classList.remove('talking');
  }
  async line(name, text, opts) {
    // types the text out; a key finishes it, the next key goes on
    const plain = text.replace(/[*`]/g, '');
    this.talk.innerHTML = `<header>${hud.esc(name)}</header><p></p><footer></footer>`;
    const p = this.talk.children[1],
      foot = this.talk.children[2];
    const hit = k => this.keys[k] && !(this.keys[k] = false);
    const pressed = () => ['use', 'attack', 'jump'].some(k => hit(k));
    this.keys = {};
    let n = 0;
    while (n < plain.length) {
      n += 1.6;
      p.textContent = plain.slice(0, n);
      if ((n | 0) % 5 === 0) sfx.line();
      await wait(0.02);
      if (!this.talking) return -1;
      if (pressed()) break;
    }
    p.innerHTML = hud.rich(text);
    if (!opts) {
      foot.innerHTML = '<kbd>E</kbd>';
      while (!pressed()) {
        await wait(0.02);
        if (!this.talking) return -1;
      }
      sfx.ui();
      return 0;
    }
    let sel = 0;
    const draw = () => {
      foot.innerHTML = opts
        .map((o, i) => `<div class="${i === sel ? 'on' : ''}"><kbd>${i + 1}</kbd>${hud.rich(o)}</div>`)
        .join('');
    };
    this.keys = {};
    draw();
    for (;;) {
      await wait(0.02);
      if (!this.talking) return -1;
      for (let i = 0; i < opts.length; i++)
        if (hit('n' + (i + 1))) {
          sfx.ui();
          return i;
        }
      const d = (hit('down') ? 1 : 0) - (hit('up') ? 1 : 0);
      if (d) {
        sel = (sel + d + opts.length) % opts.length;
        sfx.tick();
        draw();
      }
      if (pressed()) {
        sfx.ui();
        return sel;
      }
    }
  }
}
