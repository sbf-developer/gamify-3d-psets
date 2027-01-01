// Boot, menus, saved progress and switching between worlds.
import {
  G,
  frame,
  setQuality,
  input,
  lock,
  unlock,
  perf,
  step,
  render,
  scene,
  camera,
  cam,
  renderer,
} from './engine.js';
import { loadAll } from './assets.js';
import { loadCode } from './code.js';
import { updateFx } from './fx.js';
import { hud } from './hud.js';
import { startAudio, sfx, toggleMute, toggleMusic, hushAudio } from './audio.js';
import { Hub } from './hub.js';
import { MODES } from './modes.js';
import { findCapabilities } from './voice.js';

const $ = id => document.getElementById(id);
let save = {};
try {
  save = JSON.parse(localStorage.getItem('runtime-save') || '{}');
} catch {
  /* storage is optional */
}
const persist = () => {
  try {
    localStorage.setItem('runtime-save', JSON.stringify(save));
  } catch {
    /* ignore */
  }
};
G.save = save;
G.persist = persist;

export function pause(on) {
  G.paused = on;
  G.wantLock = !on;
  input.hits = {};
  input.down = {};
  if (on) unlock();
  else {
    G.unpausedAt = G.t;
    lock();
    $('view').focus();
  }
}
G.onLostLock = () => {
  if (!G.paused && $('panel').hidden) menu();
};

let going = false;
async function go(mode) {
  if (going) return; // a double click must not start two worlds
  going = true;
  hud.closePanel();
  await hud.fade(true);
  G.mode?.exit?.();
  G.mode = null;
  G.player = null;
  pause(false);
  G.mode = mode;
  const e = mode.enter();
  perf.rest = 5;
  going = false;
  hud.fade(false);
  await e;
}
const toHub = () => go(new Hub(open));
function play(key, i) {
  const M = MODES[key];
  go(new M.cls(i, r => results(key, i, r)));
}
function open(key) {
  // level picker for a portal
  const M = MODES[key];
  if (M.open) return play(key, 0); // one big world, nothing to choose
  pause(true);
  hud.prompt(null);
  sfx.ui();
  const p = hud.panel(
    `<h2>${M.title}</h2><p>${hud.rich(M.intro)}</p><div class="levels ${M.levels.length > 5 ? 'two' : ''}">${M.levels.map((l, i) => `<button data-i="${i}"><span>${i + 1}. ${hud.esc(l.name)}</span><em>${stars(save[key + i])}</em><small>${hud.esc(l.blurb)}</small></button>`).join('')}</div><div class="row"><button class="alt" data-x>Back</button></div>`,
  );
  p.querySelectorAll('[data-i]').forEach(b => {
    b.onclick = () => play(key, +b.dataset.i);
  });
  p.querySelector('[data-x]').onclick = () => {
    hud.closePanel();
    pause(false);
  };
}
const stars = n => (n ? '★'.repeat(n) + '☆'.repeat(3 - n) : '');
const star = on =>
  `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}"><path d="m12 2 3 6.6 7.2.8-5.4 4.8 1.6 7.1L12 17.6l-6.400 3.700 1.600-7.100L1.800 9.400 9 8.600z"/></svg>`;
function results(key, i, r) {
  pause(true);
  const M = MODES[key],
    next = !M.levels[i + 1]?.mock && !M.levels[i].mock && M.levels[i + 1];
  if (r.lost) {
    const p = hud.panel(
      `<h2>Process crashed</h2><p>You ran out of hearts. The red notes told you which line you broke, so try it again while it is fresh.</p><div class="row"><button data-main data-r>Run it again</button><button class="alt" data-h>Back to the island</button></div>`,
      700,
    );
    p.querySelector('[data-r]').onclick = () => play(key, i);
    p.querySelector('[data-h]').onclick = toHub;
    return;
  }
  save[key + i] = Math.max(save[key + i] || 0, r.stars);
  persist();
  const p = hud.panel(
    `<h2>${hud.esc(r.title || M.levels[i].name)}, done</h2><div class="stars">${[1, 2, 3].map(n => star(n <= r.stars)).join('')}</div><p>${r.time < 100 ? r.time + ' seconds' : Math.floor(r.time / 60) + ' min ' + (r.time % 60) + ' s'}, ${key === 'stage' ? r.mist + ' to practise again' : r.mist === 0 ? 'no mistakes' : r.mist + (r.mist === 1 ? ' mistake' : ' mistakes')}.</p>${r.note ? `<h3>From the examiner</h3><p class="notes">${hud.rich(r.note)}</p>` : ''}<h3>${key === 'stage' ? 'How it went' : 'What you just ran'}</h3><ul class="recap">${r.recap.map(([a, b]) => `<li><code>${hud.esc(a)}</code><span>${hud.rich(b)}</span></li>`).join('')}</ul><div class="row">${next ? '<button data-main data-n>Next level</button>' : ''}${M.stage ? `<button ${next ? 'class="alt"' : 'data-main'} data-s>Explain it out loud</button>` : ''}<button class="alt" data-r>Again</button><button class="alt" data-h>Island</button></div>`,
    700,
  );
  if (next) p.querySelector('[data-n]').onclick = () => play(key, i + 1);
  if (M.stage) p.querySelector('[data-s]').onclick = () => play('stage', M.stage(i));
  p.querySelector('[data-r]').onclick = () => play(key, i);
  p.querySelector('[data-h]').onclick = toHub;
}
function menu() {
  if (!G.mode || !$('panel').hidden) return;
  pause(true);
  const q = ['Low', 'Medium', 'High'];
  const p = hud.panel(
    `<h2>Paused</h2><p>Move with WASD, look with the mouse, jump twice with Space, dash with Shift. Click hits or throws, E grabs. V changes the view in Readability. C changes the code (the whole page, only the current line, hidden), N turns the music off, M turns all sound off.</p><div class="row"><button data-main data-c>Keep playing</button><button class="alt" data-h>Back to the island</button><button class="alt" data-q>Graphics: ${q[G.quality]}</button></div>`,
  );
  p.querySelector('[data-c]').onclick = () => {
    hud.closePanel();
    pause(false);
  };
  p.querySelector('[data-h]').onclick = toHub;
  p.querySelector('[data-q]').onclick = e => {
    perf.auto = false;
    setQuality((G.quality + 1) % 3);
    save.quality = G.quality;
    persist();
    e.target.textContent = 'Graphics: ' + q[G.quality];
  };
}
addEventListener('keydown', e => {
  if (e.target.matches?.('textarea,input') && e.code !== 'Escape') return;
  if (e.code === 'KeyC' && !G.paused && !G.mode?.ownUi) hud.cycleCode();
  if (e.code === 'KeyM') {
    const m = toggleMute();
    hud.toast(m ? 'Sound off' : 'Sound on');
  }
  if (e.code === 'KeyN') {
    save.noMusic = !toggleMusic();
    persist();
    hud.toast(save.noMusic ? 'Music off' : 'Music on');
  }
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
    if (!$('panel').hidden) {
      const b = $('panel').querySelector('[data-c],[data-x],[data-h]');
      if (b) b.click();
    } else if (!G.paused) menu();
  }
});

function loop(t) {
  if (!G.manual) {
    frame(t);
    if (!G.paused || !G.mode) updateFx(G.paused ? 0.016 : G.dt);
    if (!G.paused) hud.update(G.dt);
  }
  requestAnimationFrame(loop);
}
G.tick = (dt, n = 1, draw = true) => {
  for (let i = 0; i < n; i++) {
    step(dt);
    updateFx(G.dt);
    hud.update(dt);
  }
  if (draw) render();
}; // used by the automated tests
G.cineOn = () => !!cam.cine;
G.panelOpen = () => !$('hud').hidden && !$('code').hidden && !G.mode?.ownUi;
G.run = async (sec, dt = 1 / 30) => {
  for (let t = 0; t < sec; t += dt) {
    step(dt);
    updateFx(G.dt);
    hud.update(dt);
    for (let k = 0; k < 6; k++) await null;
  }
};
G.resume = () => pause(false);
G.pauseFor = (html, on) => {
  pause(true);
  hud.prompt(null);
  const p = hud.panel(html, 250);
  for (const [sel, fn] of Object.entries(on)) {
    const b = p.querySelector(sel);
    if (b)
      b.onclick = () => {
        hud.closePanel();
        pause(false);
        fn();
      };
  }
}; // a question that stops the game
document.addEventListener('visibilitychange', () => {
  hushAudio(document.hidden);
  if (document.hidden && !G.paused) menu();
});
Object.assign(G, { play, toHub, MODES, camera, scene, cam, input, renderer, hud });
self.__G = G;

findCapabilities();
(async () => {
  try {
    perf.auto = save.quality === undefined; // a setting you picked yourself is never changed for you
    setQuality(save.quality ?? ((navigator.hardwareConcurrency || 4) >= 6 ? 2 : 1));
    await Promise.all([
      loadAll(k => {
        document.querySelector('#bar i').style.width = k * 100 + '%';
      }),
      loadCode(),
      document.fonts?.load?.('600 20px Fredoka').catch(() => {}),
      document.fonts?.load?.('700 20px "JetBrains Mono"').catch(() => {}),
    ]);
    const hub = new Hub(open);
    hub.attract = true;
    G.mode = hub;
    hub.enter();
    G.paused = true;
    hud.show(false);
    step(0.016);
    requestAnimationFrame(loop);
    $('bar').hidden = true;
    $('play').hidden = false;
    $('play').focus();
    $('play').onclick = () => {
      toggleMusic(!save.noMusic);
      startAudio();
      sfx.portal();
      $('title').hidden = true;
      hub.attract = false;
      hub.start();
      pause(false);
    };
  } catch (e) {
    console.error(e);
    $('bar').outerHTML =
      `<p>The game could not load: ${hud.esc(e.message)}. If you opened the file directly, start a local server first (see the README).</p>`;
  }
})();
