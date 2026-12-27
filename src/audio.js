// All sound is synthesised, so there are no audio files to load.
let ac,
  master,
  music,
  muted = false;
const now = () => ac.currentTime;
export function startAudio() {
  if (ac) {
    ac.resume();
    return;
  }
  const X = self.AudioContext || self.webkitAudioContext;
  if (!X) return;
  ac = new X();
  master = ac.createDynamicsCompressor();
  const g = ac.createGain();
  g.gain.value = 0.55;
  master.connect(g);
  g.connect(ac.destination);
  master.out = g;
  music = ac.createGain();
  music.gain.value = 0;
  music.connect(master);
  tick();
}
export function hushAudio(on) {
  if (ac) on ? ac.suspend() : ac.resume();
}
export function toggleMute() {
  muted = !muted;
  if (ac) master.out.gain.value = muted ? 0 : 0.55;
  return muted;
}
function tone(f, d = 0.15, { type = 'triangle', v = 0.25, to, at = 0, dest = master, a = 0.004 } = {}) {
  if (!ac || muted) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = now() + at;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + d + 0.03);
}
let nb;
function noise(d = 0.2, { v = 0.25, f = 1200, to, q = 0.8, at = 0, type = 'bandpass', dest = master } = {}) {
  if (!ac || muted) return;
  if (!nb) {
    nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const x = nb.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource(),
    b = ac.createBiquadFilter(),
    g = ac.createGain(),
    t = now() + at;
  s.buffer = nb;
  b.type = type;
  b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  b.Q.value = q;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(b);
  b.connect(g);
  g.connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + d);
}
const SC = [0, 2, 4, 7, 9];
let base = 392;
const deg = n => base * 2 ** ((SC[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
export const sfx = {
  step() {
    noise(0.05, { v: 0.05, f: 500 + Math.random() * 300 });
  },
  jump() {
    tone(260, 0.18, { to: 560, v: 0.14 });
    noise(0.12, { v: 0.05, f: 900, to: 2200 });
  },
  land() {
    noise(0.1, { v: 0.14, f: 260 });
    tone(110, 0.09, { to: 60, v: 0.18, type: 'sine' });
  },
  dash() {
    noise(0.28, { v: 0.2, f: 500, to: 3200 });
  },
  swing() {
    noise(0.16, { v: 0.2, f: 2400, to: 500, q: 1.4 });
  },
  hit() {
    noise(0.12, { v: 0.4, f: 900, to: 180 });
    tone(170, 0.14, { to: 55, v: 0.4, type: 'sine' });
  },
  pick(n = 0) {
    tone(deg(n), 0.16, { v: 0.2 });
    tone(deg(n) * 2, 0.1, { v: 0.07, type: 'sine', at: 0.03 });
  },
  throw() {
    noise(0.2, { v: 0.2, f: 700, to: 2600 });
    tone(300, 0.2, { to: 720, v: 0.1 });
  },
  good(n = 0) {
    [0, 2, 4].forEach((k, i) => tone(deg(n + k), 0.24, { v: 0.18, at: i * 0.055 }));
  },
  bad() {
    tone(190, 0.28, { to: 90, type: 'sawtooth', v: 0.16 });
    tone(143, 0.3, { to: 70, type: 'square', v: 0.08, at: 0.05 });
  },
  smash() {
    noise(0.5, { v: 0.6, f: 700, to: 80, q: 0.5, type: 'lowpass' });
    tone(90, 0.45, { to: 28, v: 0.6, type: 'sine' });
    noise(0.3, { v: 0.2, f: 2600, to: 600, at: 0.04 });
  },
  gong() {
    [98, 147, 221, 293, 415].forEach((f, i) => tone(f, 2.4 - i * 0.3, { v: 0.16 / (1 + i * 0.4), type: 'sine' }));
    noise(0.2, { v: 0.2, f: 1800 });
  },
  rise() {
    tone(120, 0.5, { to: 260, v: 0.12, type: 'sawtooth' });
    noise(0.5, { v: 0.12, f: 160, to: 420 });
  },
  win() {
    [0, 2, 4, 5, 7, 9].forEach((k, i) => {
      tone(deg(k), 0.42, { v: 0.2, at: i * 0.1 });
      tone(deg(k) / 2, 0.4, { v: 0.1, at: i * 0.1, type: 'square' });
    });
  },
  tick() {
    tone(880, 0.05, { v: 0.08, type: 'square' });
  },
  portal() {
    tone(180, 0.8, { to: 900, v: 0.16, type: 'sine' });
    noise(0.8, { v: 0.14, f: 300, to: 4000 });
  },
  zap() {
    tone(1400, 0.16, { to: 220, type: 'sawtooth', v: 0.12 });
    noise(0.1, { v: 0.12, f: 4200 });
  },
  ui() {
    tone(620, 0.06, { v: 0.1 });
  },
  line() {
    tone(1250, 0.03, { v: 0.035, type: 'square' });
  },
};
// Music: written chords and tunes on a soft electric piano, a warm pad and a round bass, all through a small room reverb.
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const SONGS = {
  hub: {
    bpm: 74,
    key: 349.2,
    chords: [
      [41, 57, 60, 64],
      [38, 57, 60, 65],
      [46, 57, 62, 65],
      [36, 55, 62, 64],
    ],
    tune: [72, 0, 0, 69, 0, 0, 67, 0, 65, 0, 69, 0, 0, 0, 0, 0, 70, 0, 0, 69, 0, 0, 65, 0, 67, 0, 0, 0, 64, 0, 0, 0],
    arp: [1, 0, 2, 0, 3, 0, 2, 0],
    beat: 0,
  },
  runoff: {
    bpm: 98,
    key: 392,
    chords: [
      [45, 55, 60, 64],
      [41, 57, 60, 64],
      [36, 55, 59, 64],
      [43, 55, 59, 62],
    ],
    tune: [69, 0, 72, 0, 71, 0, 0, 67, 69, 0, 0, 0, 65, 0, 0, 0, 67, 0, 72, 0, 71, 0, 0, 67, 71, 0, 0, 0, 67, 0, 0, 0],
    arp: [1, 0, 3, 2, 0, 3, 2, 0],
    beat: 2,
  },
  words: {
    bpm: 104,
    key: 392,
    chords: [
      [36, 60, 64, 67],
      [47, 59, 62, 67],
      [45, 60, 64, 67],
      [41, 57, 60, 65],
    ],
    tune: [76, 0, 79, 0, 76, 0, 74, 0, 74, 0, 0, 71, 0, 0, 67, 0, 72, 0, 76, 0, 72, 0, 71, 0, 69, 0, 0, 72, 0, 0, 0, 0],
    arp: [1, 0, 2, 3, 0, 2, 3, 0],
    beat: 1,
  },
  isles: {
    bpm: 84,
    key: 392,
    chords: [
      [43, 59, 62, 67],
      [40, 59, 62, 64],
      [36, 60, 64, 67],
      [38, 57, 62, 66],
    ],
    tune: [74, 0, 71, 0, 67, 0, 0, 0, 69, 0, 71, 0, 0, 0, 0, 0, 72, 0, 71, 0, 67, 0, 64, 0, 66, 0, 69, 0, 0, 0, 0, 0],
    arp: [1, 0, 2, 0, 3, 0, 2, 3],
    beat: 0,
  },
  deep: {
    bpm: 66,
    key: 349.2,
    chords: [
      [38, 57, 62, 65],
      [36, 55, 60, 64],
      [34, 53, 58, 62],
      [33, 57, 61, 64],
    ],
    tune: [69, 0, 0, 0, 0, 0, 65, 0, 0, 0, 0, 0, 67, 0, 0, 0, 65, 0, 0, 0, 0, 0, 62, 0, 64, 0, 0, 0, 0, 0, 0, 0],
    arp: [1, 0, 0, 0, 2, 0, 0, 0],
    beat: 0,
  },
  movies: {
    bpm: 80,
    key: 349.2,
    chords: [
      [38, 57, 60, 65],
      [46, 57, 62, 65],
      [43, 58, 62, 65],
      [45, 57, 62, 64],
    ],
    tune: [74, 0, 0, 0, 77, 0, 76, 0, 74, 0, 0, 0, 70, 0, 0, 0, 70, 0, 0, 0, 74, 0, 72, 0, 69, 0, 0, 0, 0, 0, 0, 0],
    arp: [1, 0, 0, 2, 0, 0, 3, 0],
    beat: 1,
  },
};
let song = 'hub',
  next = 0,
  beat = 0,
  bus,
  wet,
  musicOn = true;
export const setSong = s => {
  if (song !== s) {
    song = s;
    beat = 0;
  }
  base = SONGS[s].key;
};
export function toggleMusic(v) {
  musicOn = v ?? !musicOn;
  if (music) music.gain.setTargetAtTime(musicOn ? 0.3 : 0, now(), 0.2);
  return musicOn;
}
function room() {
  // a short generated reverb
  const n = ac.sampleRate * 2.4,
    b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let l = 0;
    for (let i = 0; i < n; i++) {
      l += (Math.random() * 2 - 1 - l) * 0.35;
      d[i] = l * (1 - i / n) ** 3;
    }
  }
  const v = ac.createConvolver();
  v.buffer = b;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3200;
  bus = ac.createGain();
  wet = ac.createGain();
  wet.gain.value = 0.5;
  bus.connect(lp);
  lp.connect(music);
  lp.connect(wet);
  wet.connect(v);
  v.connect(music);
}
function note(f, t, d, v, a, type = 'sine') {
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.setTargetAtTime(0, t + a, d / 3);
  o.connect(g);
  g.connect(bus);
  o.start(t);
  o.stop(t + a + d * 1.8);
}
const keys = (m, t, v) => {
  const f = mtof(m);
  note(f, t, 1.5, v, 0.008);
  note(f * 2, t, 0.5, v * 0.22, 0.005);
  note(f * 1.002, t, 1.2, v * 0.35, 0.01, 'triangle');
};
function tick() {
  if (!bus) {
    music.gain.value = musicOn ? 0.3 : 0;
    room();
  }
  if (ac.state === 'running' && !muted && musicOn) {
    if (next < now()) next = now() + 0.08;
    while (next < now() + 0.3) {
      const S = SONGS[song],
        st = 60 / S.bpm / 2,
        bar = Math.floor(beat / 8),
        ch = S.chords[bar % 4],
        b = beat % 8,
        t = next + (b % 2 ? st * 0.08 : 0); // a touch of swing
      if (b === 0) {
        for (const m of ch.slice(1)) {
          note(mtof(m), t, st * 9, 0.05, st * 1.6, 'triangle');
          note(mtof(m) * 1.004, t, st * 9, 0.035, st * 2);
        }
        note(mtof(ch[0]), t, st * 5, 0.24, 0.02);
      }
      if (b === 5) note(mtof(ch[0]), t, st * 2.4, 0.14, 0.02);
      if (S.arp[b]) keys(ch[S.arp[b]] + 12, t, 0.075);
      const m = S.tune[beat % 32];
      if (m && Math.floor(bar / 4) % 3 !== 0) keys(m, t, 0.15);
      if (S.beat && b % 2) noise(0.05, { v: 0.05, f: 6000, at: t - now(), dest: music, type: 'highpass' });
      if (S.beat > 1 && b % 4 === 0) {
        const o = ac.createOscillator(),
          g = ac.createGain();
        o.frequency.setValueAtTime(105, t);
        o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
        g.gain.setValueAtTime(0.32, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        o.connect(g);
        g.connect(music);
        o.start(t);
        o.stop(t + 0.26);
      }
      next += st;
      beat++;
    }
  }
  setTimeout(tick, 90);
}
