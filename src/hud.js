// Everything drawn over the 3D view.
import { G } from './engine.js';
import { CODE, paint } from './code.js';
import { sfx } from './audio.js';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rich = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*([^*]+)\*/g, '<strong>$1</strong>');
let shown = null, queue = [], until = 0, codeOpen = true;

export const hud = {
  esc, rich,
  show(on) { $('hud').hidden = !on; },
  objective(title, text) { $('obj-t').textContent = title; $('obj-p').innerHTML = rich(text || ''); const o = $('obj'); o.classList.remove('pop'); void o.offsetWidth; o.classList.add('pop'); },
  code(key) { // show a chunk without marking a line
    if (shown === key || !CODE[key]) { if (!key) { $('code').hidden = true; shown = null; } return; }
    shown = key; const c = CODE[key]; $('code').hidden = !codeOpen; $('code-f').textContent = c.file;
    $('code-b').innerHTML = c.text.split('\n').map((l, i) => { const ind = l.match(/^ */)[0].length; return `<div class="ln" data-i="${i}" style="padding-left:${ind + 4.2}ch;text-indent:-4.2ch"><u>${i + 1}</u>${paint(l.trimStart(), c.lang) || ' '}</div>`; }).join('');
    $('why').innerHTML = ''; $('code-b').scrollTop = 0;
  },
  hl(key, find, why, hold = 0.8) { queue.push({ key, find: [].concat(find), why, hold }); if (queue.length > 6) queue.splice(0, queue.length - 6); },
  hlNow(key, find, why, hold = 1.2) { queue = []; until = 0; this.hl(key, find, why, hold); },
  flushHl() { queue = []; until = 0; },
  toggleCode() { codeOpen = !codeOpen; $('code').hidden = !codeOpen || !shown; },
  vars(list) { $('vars').hidden = !list || !list.length; $('vars').innerHTML = (list || []).map(v => `<div${v.hot ? ' class="hot"' : ''}><span>${esc(v.k)}</span><output style="${v.c ? 'color:' + v.c : ''}">${esc(v.v)}</output></div>`).join(''); },
  hearts(n, max = 5) { $('hearts').innerHTML = Array.from({ length: max }, (_, i) => `<svg viewBox="0 0 24 22" class="${i < n ? '' : 'off'}"><path d="M12 21 2.6 11.6A6 6 0 0 1 11 3.2l1 1 1-1a6 6 0 0 1 8.4 8.4z"/></svg>`).join(''); },
  stat(s) { $('stat').innerHTML = rich(s || ''); },
  prompt(key, text) { const p = $('prompt'); if (!key) { p.hidden = true; return; } p.hidden = false; const h = `<kbd>${esc(key)}</kbd>${rich(text)}`; if (p._h !== h) { p.innerHTML = h; p._h = h; } },
  toast(text, kind = 'info', dur = 3.2) { const d = document.createElement('div'); d.className = 'toast ' + kind; d.innerHTML = rich(text); const box = $('toasts'); box.append(d); while (box.children.length > 2) box.firstChild.remove(); setTimeout(() => d.classList.add('out'), dur * 1000); setTimeout(() => d.remove(), dur * 1000 + 350); },
  big(text, sub = '', dur = 1.8) { const b = $('big'); b.innerHTML = `<h2>${rich(text)}</h2>${sub ? `<p>${rich(sub)}</p>` : ''}`; b.className = ''; void b.offsetWidth; b.className = 'on'; clearTimeout(b._t); b._t = setTimeout(() => { b.className = ''; }, dur * 1000); },
  flash(c = '#ff5d4a') { const f = $('flash'); f.style.background = c; f.className = ''; void f.offsetWidth; f.className = 'on'; },
  fade(on) { $('fade').className = on ? 'on' : ''; return new Promise(r => setTimeout(r, 380)); },
  panel(html, cls = '') { const p = $('panel'); p.className = cls; p.innerHTML = `<div class="sheet">${html}</div>`; p.hidden = false; const b = p.querySelector('[data-main]') || p.querySelector('button'); b?.focus({ preventScroll: true }); return p; },
  closePanel() { $('panel').hidden = true; $('panel').innerHTML = ''; },
  reset() { queue = []; until = 0; shown = null; $('code').hidden = true; this.vars(null); this.prompt(null); this.stat(''); $('toasts').innerHTML = ''; $('big').className = ''; $('obj-t').textContent = ''; $('obj-p').textContent = ''; $('hearts').innerHTML = ''; },
  update() {
    if (!queue.length || G.t < until) return; const q = queue.shift(); if (shown !== q.key) this.code(q.key); until = G.t + q.hold * (queue.length > 3 ? 0.5 : 1);
    const lines = [...$('code-b').children]; let first = null; lines.forEach(l => { const src = CODE[q.key].text.split('\n')[l.dataset.i]; const on = q.find.some(f => f && src.includes(f)); l.classList.toggle('on', on); if (on && !first) first = l; });
    if (first) { const b = $('code-b'); b.scrollTop = Math.max(0, first.offsetTop - b.clientHeight * 0.4); }
    if (q.why) $('why').innerHTML = rich(q.why); sfx.line();
  },
};
