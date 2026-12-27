// Everything drawn over the 3D view.
import { G } from './engine.js';
import { CODE, PLAIN, lines, paint } from './code.js';
import { sfx } from './audio.js';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rich = s =>
  esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*([^*]+)\*/g, '<strong>$1</strong>');
let shown = null,
  queue = [],
  until = 0,
  quietAt = 0,
  held = null;
const last = {};
// There is one place to read: the page on the right, with the goal, the code and the numbers. C swaps the code for a
// single line under the hero, or hides it.
const VIEWS = ['side', 'under', 'off'],
  NAMES = {
    side: 'The whole code on the right',
    under: 'Only the current line, under your hero',
    off: 'Code hidden',
  };
const view = () => (VIEWS.includes(G.save?.page) ? G.save.page : 'side');
let now = []; // the numbers shown right now

export const hud = {
  esc,
  rich,
  show(on) {
    $('hud').hidden = !on;
  },
  objective(title, text) {
    $('obj-t').textContent = title;
    $('obj-p').innerHTML = rich(text || '');
    const o = $('obj');
    o.classList.remove('pop');
    void o.offsetWidth;
    o.classList.add('pop');
  },
  code(key) {
    // show a chunk without marking a line
    if (shown === key || !CODE[key]) {
      if (!key) {
        $('code').hidden = true;
        $('strip').hidden = true;
        shown = null;
      }
      return;
    }
    shown = key;
    $('code').hidden = view() !== 'side';
    $('code-f').textContent = CODE[key].file;
    $('code-b').innerHTML = lines(key, PLAIN[key]);
    $('code-b').scrollTop = 0;
    $('why').innerHTML = '';
    this.values();
  },
  // Numbers sit at the end of the line that makes them, like in a debugger. The rest go below the code.
  values() {
    const src = shown ? CODE[shown].text.split('\n') : [],
      rows = [...$('code-b').querySelectorAll('.ln')];
    rows.forEach(l => l.querySelector('output')?.remove());
    const left = now.filter(v => {
      const i = $('code').hidden ? -1 : src.findIndex(l => new RegExp('^\\s*(int )?' + (v.n || v.k) + ' = ').test(l));
      if (i < 0) return true;
      const o = document.createElement('output');
      o.textContent = v.v;
      if (v.ch) o.className = 'chg';
      rows[i]?.insertBefore(o, rows[i].querySelector('small'));
      return false;
    });
    const el = $('vars');
    el.hidden = !left.length || !$('calc').hidden;
    el.innerHTML = left
      .map(
        v =>
          `<div class="${v.hot ? 'hot' : ''}${v.ch ? ' chg' : ''}"><span>${esc(v.k)}</span><output style="${v.c ? 'color:' + v.c : ''}">${esc(v.v)}</output></div>`,
      )
      .join('');
  },
  hl(key, find, why, hold = 0.8) {
    const bad = !!held && held.text === why;
    if (bad) held = null;
    queue.push({ key, find: [].concat(find), why, hold, bad });
    if (queue.length > 6) queue.splice(0, queue.length - 6);
  },
  hlSoon(...a) {
    // for quick events: only the newest one waits its turn
    queue = [];
    this.hl(...a);
  },
  hlNow(key, find, why, hold = 1.2) {
    queue = [];
    until = 0;
    this.hl(key, find, why, hold);
  },
  flushHl() {
    queue = [];
    until = 0;
  },
  cycleCode() {
    G.save.page = VIEWS[(VIEWS.indexOf(view()) + 1) % 3];
    G.persist?.();
    this.layout();
    this.values();
    quietAt = G.t + 3;
    this.pop(NAMES[view()] + '. Press C to change.', 'info', 2.2);
  },
  layout() {
    const v = view();
    $('code').hidden = v !== 'side' || !shown;
    $('strip').hidden = v !== 'under' || !$('strip').innerHTML;
  },
  // Something to compare, below the code. Only redrawn when it changes.
  compare(title, html) {
    if (this._cmp === html) return;
    this._cmp = html;
    $('extra').hidden = !html;
    $('extra').innerHTML = html ? `<header>${rich(title)}</header>${html}` : '';
  },
  // Movies: what is wanted, and the step you are on in plain words.
  quest(ask, steps, at, where) {
    this.objective(steps[at] || 'Done', '');
    $('obj-p').innerHTML =
      `<span class="ask"><small>Wanted</small>${esc(ask)}</span><span class="where">Step ${Math.min(at + 1, steps.length)} of ${steps.length}. ${rich(where)}</span>`;
  },
  vars(list) {
    now = (list || []).map((v, i) => {
      const id = v.k + i,
        ch = last[id] !== undefined && last[id] !== String(v.v);
      last[id] = String(v.v);
      return { ...v, ch };
    });
    this.values();
  },
  hearts(n, max = 5) {
    $('hearts').innerHTML = Array.from(
      { length: max },
      (_, i) =>
        `<svg viewBox="0 0 24 22" class="${i < n ? '' : 'off'}"><path d="M12 21 2.6 11.6A6 6 0 0 1 11 3.2l1 1 1-1a6 6 0 0 1 8.4 8.4z"/></svg>`,
    ).join('');
  },
  stat(s) {
    $('stat').innerHTML = rich(s || '');
  },
  prompt(...pairs) {
    // prompt(null) hides it; prompt('E', 'yes', 'Q', 'no') shows one or more keys
    const p = $('prompt');
    if (!pairs[0]) {
      p.hidden = true;
      return;
    }
    p.hidden = false;
    let h = '';
    for (let i = 0; i < pairs.length; i += 2) h += `<span><kbd>${esc(pairs[i])}</kbd>${rich(pairs[i + 1])}</span>`;
    if (p._h !== h) {
      p.innerHTML = h;
      p._h = h;
    }
  },
  toast(text, kind = 'info', dur = 3.2) {
    // a mistake that also has a code line is shown on that line, not twice
    if (kind === 'bad' && view() !== 'off') {
      held = { text, dur };
      return;
    }
    this.pop(text, kind, dur);
  },
  pop(text, kind, dur) {
    const d = document.createElement('div');
    d.className = 'toast ' + kind;
    d.innerHTML = rich(text);
    const box = $('toasts');
    box.append(d);
    while (box.children.length > 1) box.firstChild.remove();
    setTimeout(() => d.classList.add('out'), dur * 1000);
    setTimeout(() => d.remove(), dur * 1000 + 350);
  },
  clearToasts() {
    $('toasts').replaceChildren();
  },
  big(text, sub = '', dur = 1.8) {
    const b = $('big');
    b.innerHTML = `<h2>${rich(text)}</h2>${sub ? `<p>${rich(sub)}</p>` : ''}`;
    b.className = '';
    void b.offsetWidth;
    b.className = 'on';
    clearTimeout(b._t);
    b._t = setTimeout(() => {
      b.className = '';
    }, dur * 1000);
  },
  flash(c = '#ff5d4a') {
    const f = $('flash');
    f.style.background = c;
    f.className = '';
    void f.offsetWidth;
    f.className = 'on';
  },
  fade(on) {
    $('fade').className = on ? 'on' : '';
    return new Promise(r => setTimeout(r, 380));
  },
  panel(html, guard = 0) {
    const p = $('panel');
    p.innerHTML = `<div class="sheet">${html}</div>`;
    p.hidden = false;
    const b = p.querySelector('[data-main]') || p.querySelector('button');
    // keys and clicks that were meant for the game must not press a button that just appeared
    p.inert = true;
    clearTimeout(p._t);
    p._t = setTimeout(() => {
      p.inert = false;
      b?.focus({ preventScroll: true });
    }, guard);
    return p;
  },
  closePanel() {
    $('panel').hidden = true;
    $('panel').innerHTML = '';
  },
  calc(o) {
    // o.rows: {t, v, a, b, c}; a and b are where the bar starts and ends on the o.lo..o.hi scale
    const el = $('calc');
    if (!o) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    el.hidden = false;
    $('vars').hidden = true;
    const X = v => ((v - o.lo) / (o.hi - o.lo)) * 100,
      zero = o.lo < 0 ? `<s style="left:${X(0)}%"></s>` : '';
    el.innerHTML =
      `<h3>${esc(o.title)}</h3>` +
      o.rows
        .map((r, i) => {
          const l = X(Math.min(r.a, r.b)),
            w = Math.max(1.2, Math.abs(X(r.b) - X(r.a))),
            fresh = i >= o.rows.length - (o.fresh || 0);
          return `<div class="cr${r.hot ? ' hot' : ''}"><span>${rich(r.t)}</span><output>${esc(r.v)}</output><i>${zero}<b class="${fresh ? 'fresh' : ''} ${r.b < r.a ? 'neg' : ''}" style="left:${l}%;width:${w}%;background:${r.c}"></b></i></div>`;
        })
        .join('');
  },
  dread(k) {
    $('dread').style.opacity = k;
  },
  reset() {
    document.body.classList.remove('hub');
    held = null;
    now = [];
    this.compare('', '');
    $('strip').innerHTML = '';
    $('strip').hidden = true;
    for (const k in last) delete last[k];
    this.calc(null);
    this.dread(0);
    queue = [];
    until = 0;
    shown = null;
    $('code').hidden = true;
    this.vars(null);
    this.prompt(null);
    this.stat('');
    $('toasts').innerHTML = '';
    $('big').className = '';
    $('obj-t').textContent = '';
    $('obj-p').textContent = '';
    $('hearts').innerHTML = '';
  },
  update() {
    if (held) {
      this.pop(held.text, 'bad', held.dur);
      held = null;
    }
    const st = $('strip');
    if (!st.hidden) st.classList.toggle('quiet', G.t > quietAt);
    if (!queue.length || G.t < until) return;
    const q = queue.shift();
    if (shown !== q.key) this.code(q.key);
    until = G.t + Math.max(1.1, q.hold) * (queue.length > 3 ? 0.55 : 1);
    quietAt = G.t + Math.max(4.5, q.hold + 1.5);
    const C = CODE[q.key],
      src = C.text.split('\n'),
      hit = src.map((l, i) => (q.find.some(f => f && l.includes(f)) ? i : -1)).filter(i => i >= 0),
      show = [...new Set(hit.map(i => src[i].trim()))].slice(0, 2);
    const box = $('code-b'),
      rows = [...box.querySelectorAll('.ln')];
    rows.forEach((l, i) => l.classList.toggle('on', hit.includes(i)));
    // the explanation has its own fixed place under the code, so the lines never jump
    const w = $('why');
    w.innerHTML = rich(q.why || '');
    w.className = q.bad ? 'bad' : '';
    void w.offsetWidth;
    w.classList.add('new');
    if (hit.length) box.scrollTop = Math.max(0, rows[hit[0]].offsetTop - box.clientHeight * 0.35);
    const top = /^(bool|void|int|while)/.test(src[0]) && hit[0] !== 0 ? paint(src[0], C.lang) : esc(C.file);
    st.innerHTML = `<header>${top}</header>${show.map(l => `<pre>${paint(l, C.lang)}</pre>`).join('')}${q.why ? `<p class="${q.bad ? 'bad' : ''}">${rich(q.why)}</p>` : ''}`;
    st.classList.remove('pulse');
    void st.offsetWidth;
    this.layout();
    st.classList.add('pulse');
    sfx.line();
  },
};
