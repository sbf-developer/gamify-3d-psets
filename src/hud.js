// Everything drawn over the 3D view.
import { G, V, camera, damp, clamp } from './engine.js';
import { CODE, paint } from './code.js';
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
  held = null,
  card = false,
  sx = 0,
  sy = 0;
const last = {},
  head = V();
// Where the code goes: under the hero like a subtitle, floating above the head, the whole chunk at the side, or nowhere.
const VIEWS = ['under', 'above', 'side', 'off'],
  NAMES = {
    under: 'Code under your hero',
    above: 'Code above your head',
    side: 'Full code at the side',
    off: 'Code hidden',
  };
const view = () => {
  if (G.mode?.fullCode) return G.save?.hallCode === false ? 'off' : 'side'; // the exam hall shows the whole chunk or nothing
  return G.save?.code || 'under';
};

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
    o.classList.remove('quiet');
    clearTimeout(o._t);
    if (text && !G.mode?.fullCode) o._t = setTimeout(() => o.classList.add('quiet'), 8000);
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
    const c = CODE[key];
    $('code').hidden = view() !== 'side';
    $('code-f').textContent = c.file;
    $('code-b').innerHTML = c.text
      .split('\n')
      .map((l, i) => {
        const ind = l.match(/^ */)[0].length;
        return `<div class="ln" data-i="${i}" style="padding-left:${ind + 4.2}ch;text-indent:-4.2ch"><u>${i + 1}</u>${paint(l.trimStart(), c.lang) || ' '}</div>`;
      })
      .join('');
    $('why').innerHTML = '';
    $('code-b').scrollTop = 0;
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
    if (G.mode?.fullCode) G.save.hallCode = G.save.hallCode === false;
    else G.save.code = VIEWS[(VIEWS.indexOf(view()) + 1) % 4];
    const v = view();
    G.persist?.();
    this.layout();
    quietAt = G.t + 3;
    this.toast(NAMES[v] + '. Press C to change.', 'info', 2.2);
  },
  layout() {
    const v = view();
    $('code').hidden = v !== 'side' || !shown;
    $('strip').hidden = !card && (!(v === 'under' || v === 'above') || !$('strip').innerHTML);
    $('strip').className = card ? 'under' : v;
    document.body.classList.toggle('coded', v === 'side' && !!shown);
    document.body.classList.toggle('hall', !!G.mode?.fullCode);
  },
  compare(title, html) {
    // like card(), but with ready-made markup; only redrawn when it changes
    if (this._cmp === html && card) return;
    this._cmp = html;
    card = true;
    $('strip').innerHTML = `<header>${rich(title)}</header>${html}`;
    this.layout();
  },
  // The left panel for Movies: what is wanted, the plan in plain words, and where you are in it.
  quest(ask, steps, now, where) {
    this.objective(steps[now] || 'Done', '');
    $('obj-p').innerHTML =
      `<span class="where">${rich(where)}</span><span class="ask"><small>Wanted</small>${esc(ask)}</span><ol>` +
      steps.map((t, i) => `<li class="${i < now ? 'done' : i === now ? 'now' : ''}">${esc(t)}</li>`).join('') +
      '</ol>';
  },
  card(title, text) {
    // a message that stays until it is taken away, such as the model answer in the exam hall
    this._cmp = null;
    card = !!title;
    $('strip').innerHTML = card ? `<header>${esc(title)}</header><p>${rich(text)}</p>` : '';
    this.layout();
  },
  vars(list, keep) {
    // numbers stay faint until one of them changes
    const el = $('vars');
    el.hidden = !list || !list.length;
    let ch = false;
    el.innerHTML = (list || [])
      .map((v, i) => {
        const id = v.k + i,
          c = last[id] !== undefined && last[id] !== String(v.v);
        if (c) ch = true;
        last[id] = String(v.v);
        return `<div class="${v.hot ? 'hot' : ''}${c ? ' chg' : ''}"><span>${esc(v.k)}</span><output style="${v.c ? 'color:' + v.c : ''}">${esc(v.v)}</output></div>`;
      })
      .join('');
    el.classList.toggle('keep', !!keep);
    if (ch || keep) {
      el.classList.remove('faint');
      clearTimeout(el._t);
      if (!keep) el._t = setTimeout(() => el.classList.add('faint'), 2600);
    } else if (!el._t) el.classList.add('faint');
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
    if (kind === 'bad' && ['under', 'above'].includes(view())) {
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
    card = false;
    held = null;
    sx = sy = 0;
    $('strip').innerHTML = '';
    $('strip').hidden = true;
    for (const k in last) delete last[k];
    $('vars')._t = 0;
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
  update(dt = 0.016) {
    if (held) {
      this.pop(held.text, 'bad', held.dur);
      held = null;
    }
    const v = view(),
      st = $('strip');
    if ((v === 'side') !== document.body.classList.contains('coded') || ((v === 'side') === $('code').hidden && shown))
      this.layout();
    if (!st.hidden) {
      st.classList.toggle('quiet', !card && G.t > quietAt);
      if (v === 'above' && G.player && !G.cineOn?.()) {
        head.copy(G.player.pos);
        head.y += G.mode?.headroom || 3.1;
        head.project(camera);
        const w = st.offsetWidth / 2 + 12,
          x = clamp(((head.x + 1) / 2) * innerWidth, w, innerWidth - w),
          y = clamp(((1 - head.y) / 2) * innerHeight, st.offsetHeight + 12, innerHeight - 40);
        sx = sx ? damp(sx, x, 9, dt) : x;
        sy = sy ? damp(sy, y, 9, dt) : y;
        st.style.transform = `translate(-50%,-100%) translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`;
      } else st.style.transform = '';
    }
    if (!queue.length || G.t < until) return;
    const q = queue.shift();
    if (shown !== q.key) this.code(q.key);
    until = G.t + Math.max(1.1, q.hold) * (queue.length > 3 ? 0.55 : 1);
    quietAt = G.t + Math.max(4.5, q.hold + 1.5);
    const C = CODE[q.key],
      src = C.text.split('\n'),
      hit = src.map((l, i) => (q.find.some(f => f && l.includes(f)) ? i : -1)).filter(i => i >= 0),
      show = [...new Set(hit.map(i => src[i].trim()))].slice(0, 2);
    const lines = [...$('code-b').children];
    lines.forEach((l, i) => l.classList.toggle('on', hit.includes(i)));
    if (hit.length) {
      const b = $('code-b');
      b.scrollTop = Math.max(0, lines[hit[0]].offsetTop - b.clientHeight * 0.4);
    }
    if (q.why) $('why').innerHTML = rich(q.why);
    $('why').classList.toggle('bad', !!q.bad);
    const top = /^(bool|void|int|while)/.test(src[0]) && hit[0] !== 0 ? paint(src[0], C.lang) : esc(C.file);
    if (card) return;
    st.innerHTML = `<header>${top}</header>${show.map(l => `<pre>${paint(l, C.lang)}</pre>`).join('')}${q.why ? `<p class="${q.bad ? 'bad' : ''}">${rich(q.why)}</p>` : ''}`;
    st.classList.remove('pulse');
    void st.offsetWidth;
    this.layout();
    st.classList.add('pulse');
    sfx.line();
  },
};
