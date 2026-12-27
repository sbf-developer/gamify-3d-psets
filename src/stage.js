// THE EXAM HALL. Explain the code out loud. Every key idea is a crystal that guards the examiner.
import * as THREE from 'three';
import { G, V, cam, setSky, freshRoot, addBox, rand, pick, clamp, wait, tween, back, shake, input } from './engine.js';
import { Character, Scatter, label, glow } from './assets.js';
import { Player } from './player.js';
import { puff, debris, confetti, beam } from './fx.js';
import { stone, flame, motes } from './env.js';
import { hud } from './hud.js';
import { sfx, setSong } from './audio.js';
import { CODE } from './code.js';
import { Voice, canListen, judge, cap } from './voice.js';

// q = the examiner's question, a = a short model answer, r = words that show the idea was said
const I = (q, a, r) => ({ q, a, r });
export const STAGE_LEVELS = [
  {
    name: 'Explain Runoff',
    blurb: 'Eight pieces of C, 18 key ideas.',
    chunks: [
      [
        'setup',
        I(
          'What is stored in `preferences[i][j]`?',
          'The index of the candidate that voter i ranked at position j.',
          /index|voter.*(rank|choice)|rank.*voter/,
        ),
        I(
          'What does the `candidate` struct hold?',
          'A name, a vote count, and a bool that says if they are eliminated.',
          /name.*(vote|eliminat)|vote.*eliminat|eliminat.*vote/,
        ),
      ],
      [
        'vote',
        I(
          'What does `strcmp` return when two names match?',
          'It returns 0 when the strings are the same.',
          /zero|\b0\b/,
        ),
        I(
          'What happens on a match?',
          'Save the candidate index i in `preferences[voter][rank]` and return true.',
          /(save|sav|stor|put|set|record|writ).*(index|preference|candidate)|index.*preference/,
        ),
        I(
          'When does `vote` return false?',
          'When the name is NULL or matches no candidate. Then main stops with an error.',
          /(no|not|n't|never|invalid|without).*(match|found|find|exist|candidate|valid)|null/,
        ),
      ],
      [
        'tabulate',
        I(
          'What do the two loops go through?',
          "The outer loop goes through every voter. The inner loop goes through that voter's ranks from first choice to last.",
          /(voter|ballot).*(rank|choice|preference)/,
        ),
        I(
          'Which candidate gets the vote?',
          'The highest ranked candidate who is not eliminated.',
          /(not|n't|still|remaining).*(eliminat|race|standing|\bin\b|\bout\b)/,
        ),
        I(
          'Why is there a `break`?',
          'So each ballot counts only once per round.',
          /once|one vote|only one|one time|single vote/,
        ),
      ],
      [
        'print_winner',
        I(
          'What does it take to win?',
          'More than half of the votes. Exactly half is not enough.',
          /more than (half|50|fifty)|majority|over half|above half/,
        ),
        I(
          'What is `5 / 2` in C?',
          '2. Integer division drops the fraction, and 3 votes is still more than 2.',
          /integer|drop|truncat|cut|round|whole number|decimal|fraction/,
        ),
      ],
      [
        'find_min',
        I(
          'Why does `min` start at `INT_MAX`?',
          'It is the largest int, so the first real vote count is smaller and replaces it.',
          /(large|big|high|max).*|(any|every|first).*(small|low|less)/,
        ),
        I(
          'What does it return?',
          'The lowest vote count among candidates still in the race.',
          /lowest|smallest|fewest|minimum|least/,
        ),
      ],
      [
        'is_tie',
        I('When is it a tie?', 'When every candidate still in has the same number of votes.', /same|equal/),
        I(
          'Why can it `return false` inside the loop?',
          'One candidate with a different count is enough to rule out a tie.',
          /(one|single|any|someone).*(different|enough|not|n't|more|other)/,
        ),
      ],
      [
        'eliminate',
        I(
          'Who gets eliminated?',
          'Every candidate still in whose votes equal `min`.',
          /equal|lowest|minimum|\bmin\b|fewest|least/,
        ),
        I(
          'Why is there no `break` here?',
          'Several candidates can share the minimum, and all of them must go.',
          /several|more than one|multiple|two|many|\ball\b|every|both/,
        ),
      ],
      [
        'loop',
        I(
          'Say the order of the steps in one round.',
          'Tabulate, check for a winner, find the minimum, check for a tie, eliminate, reset votes.',
          /(count|tabulat).*(win).*(min|low|tie).*(eliminat|remov)/,
        ),
        I(
          'Why set the votes back to 0?',
          'The same ballots are counted again next round, so old totals must not carry over.',
          /again|next round|start over|double|scratch|carry|old|new round/,
        ),
      ],
    ],
  },
  {
    name: 'Explain Readability',
    blurb: 'Three pieces of Python, 9 key ideas.',
    chunks: [
      [
        'count',
        I(
          'How are the words counted?',
          '`split()` cuts the text at whitespace, and `len()` counts the pieces.',
          /split|white ?space|spaces?/,
        ),
        I(
          'How can `sum(... in ...)` count letters?',
          'Each check is True or False. True counts as 1, so the sum is the number of letters.',
          /true|boolean|false/,
        ),
        I('Why check `words == 0`?', 'To avoid dividing by zero later.', /divi/),
        I(
          'What counts as the end of a sentence?',
          'A full stop, an exclamation mark or a question mark.',
          /period|full stop|\bdots?\b|exclamation|question mark|punctuation/,
        ),
      ],
      [
        'formula',
        I(
          'What does "per 100 words" mean here?',
          'Divide the count by the number of words and multiply by 100.',
          /divi|average|times|multipl/,
        ),
        I(
          'What raises the grade and what lowers it?',
          'More letters per word raise it. More sentences per 100 words lower it, because the sentences are shorter.',
          /(letter|long|sentence|short).*(up|rais|high|increas|hard|low|down|decreas|eas|reduc)|(up|rais|high|increas|low|down).*(letter|long|sentence|short)/,
        ),
        I('What is this formula called?', 'The Coleman-Liau index.', /cole|liau|leo|lao|lyau/),
      ],
      [
        'grade',
        I(
          'Why add 0.5 before `floor`?',
          '`floor` only rounds down. Adding a half first rounds to the nearest whole number.',
          /nearest|round|closest/,
        ),
        I(
          'What are the three possible outputs?',
          '"Before Grade 1" below 1, "Grade 16+" from 16 up, and otherwise the grade number.',
          /before.*(16|sixteen)|(16|sixteen).*before/,
        ),
      ],
    ],
  },
  {
    name: 'Explain Movies',
    blurb: 'Eight SQL queries, 15 key ideas.',
    chunks: [
      [
        'q3',
        I('Why `>=` and not `>`?', 'So 2018 itself is included.', /includ|itself|also|equal/),
        I(
          'What does `ORDER BY title` do?',
          'Sorts the result alphabetically. Ascending is the default.',
          /alphabet|sort|ascend|a to z/,
        ),
      ],
      [
        'q5',
        I(
          'What does the `%` mean?',
          'Any text, so the title only has to start with Harry Potter.',
          /any|wild ?card|whatever|start|begin/,
        ),
      ],
      [
        'q6',
        I(
          'Why is a `JOIN` needed?',
          'The year is in movies and the score is in ratings. The JOIN pairs them by movie id.',
          /year|two tables|both tables|different tables|separate/,
        ),
        I(
          'What does `AVG` return?',
          'One number, the average of all the rows that are left.',
          /one|single|average|mean/,
        ),
      ],
      [
        'q8',
        I(
          'What is the `stars` table for?',
          'It links people to movies. Each row is one person in one movie.',
          /link|connect|bridge|between|many|relation|pair/,
        ),
        I(
          'Which columns are matched?',
          '`people.id` with `stars.person_id`, and `stars.movie_id` with `movies.id`.',
          /person.*id|movie.*id/,
        ),
      ],
      [
        'q9',
        I(
          'What does the inner query return?',
          'A list of person ids: everyone who starred in a 2004 movie.',
          /\bids?\b|list|2004/,
        ),
        I(
          'Why use `IN` here?',
          'Someone in two 2004 movies is still listed only once.',
          /once|duplicate|twice|repeat|one time/,
        ),
      ],
      [
        'q11',
        I('What does `DESC` do?', 'Sorts from highest to lowest.', /highest|descend|largest|best|top/),
        I('When is `LIMIT 5` applied?', 'After the sorting, so it keeps the top five.', /after|last|end|sort/),
      ],
      [
        'q12',
        I(
          'Why are there two inner queries?',
          'One credit row has one person, so no row can be both. You need two lists and a movie that is in both.',
          /both|one person|single|each/,
        ),
      ],
      [
        'q13',
        I(
          'What does `WITH` do?',
          'Gives a small result a name, so it can be used more than once.',
          /temporar|name|reus|twice|save|again|more than once/,
        ),
        I(
          'Why check the birth year?',
          'There is more than one Kevin Bacon in the database.',
          /two|another|other|same name|more than one|several/,
        ),
        I(
          'Why `NOT IN` at the end?',
          'He starred in his own movies, so he has to be taken out.',
          /himself|him\b|exclud|remov|leave|take/,
        ),
      ],
    ],
  },
];

const twoLines = t => {
  if (t.length < 34) return [{ t, size: 0.5 }];
  const m = t.indexOf(' ', t.length / 2 - 4);
  return [t.slice(0, m), t.slice(m + 1)].map(l => ({ t: l, size: 0.8 }));
};

export class Stage {
  constructor(level, finish) {
    this.fullCode = true;
    this.noLock = true; // the cursor stays free: the browser may ask about the microphone at any time
    this.level = level;
    this.L = STAGE_LEVELS[level];
    this.finish = finish;
  }
  async enter() {
    freshRoot();
    setSong('hub');
    hud.reset();
    this.t0 = G.t;
    this.ci = -1;
    this.total = this.L.chunks.reduce((n, c) => n + c.length - 1, 0);
    this.first = 0;
    this.done = 0;
    this.crystals = [];
    this.phase = 'intro';
    setSky({
      top: '#0d2f3a',
      mid: '#1f6a63',
      bot: '#12343a',
      sun: [16, 34, 26],
      sunCol: '#ffe6bd',
      sunI: 2.6,
      hemiTop: '#9fd8c8',
      hemiBot: '#5a4a4a',
      hemiI: 1.6,
      fog: '#174c4c',
      near: 30,
      far: 110,
      stars: 0.7,
    });
    this.build();
    const p = (this.p = G.player = new Player());
    p.place(0, 1, 5.5, Math.PI);
    cam.pitch = 0.2;
    cam.dist = 11;
    hud.show(true);
    hud.code(this.L.chunks[0][0]);
    this.voice = new Voice({
      partial: t => this.hear(t, false),
      final: t => this.hear(t, true),
      state: (st, why) => this.micState(st, why),
    });
    this.onKey = e => {
      if (e.code === 'KeyT' && !e.repeat && this.useMic && !G.paused) this.voice.start();
    };
    addEventListener('keydown', this.onKey);
    this.ask();
  }
  exit() {
    clearTimeout(this.quiet);
    this.voice?.stop();
    removeEventListener('keydown', this.onKey);
    document.getElementById('micbar')?.remove();
  }
  build() {
    const s = new Scatter();
    for (let x = -5; x <= 5; x++)
      for (let z = -5; z <= 4; z++)
        s.put(
          Math.abs(x) <= 2 ? 'floor_wood_large_dark' : 'floor_tile_large',
          x * 4,
          Math.abs(x) <= 2 ? 0 : -1,
          z * 4,
          0,
          1,
        );
    addBox(0, -1, -2, 20, 1, 40, { floor: true });
    const b = new THREE.Mesh(new THREE.BoxGeometry(20, 1, 40), stone(0x6b5560));
    b.position.set(0, -0.55, -2);
    b.userData.own = true;
    G.root.add(b);
    for (let i = -5; i <= 5; i++) {
      s.put(i % 2 ? 'wall_archedwindow_gated' : 'wall_shelves', i * 4, -1, -22, 0, [1, 1.7, 1]);
      if (Math.abs(i) === 3) s.put('banner_triple_blue', i * 4, 0.8, -21.9, 0, 1.4);
    }
    for (const e of [-1, 1])
      for (let z = -5; z <= 4; z++) {
        s.put(
          ['wall', 'wall_arched', 'wall_pillar'][Math.abs(z) % 3],
          e * 22,
          -1,
          z * 4,
          (-e * Math.PI) / 2,
          [1, 1.7, 1],
        );
        if (z % 3 === 0) {
          s.put('pillar_decorated', e * 9.4, 0, z * 4, -e * 1.57, 0.8);
          s.put('torch_lit', e * 9.4, 3.7, z * 4, 0, 1.3);
          flame(e * 9.4, 4.7, z * 4, 1.1, z === -3 || z === 3);
        }
      }
    this.fans = [];
    for (const e of [-1, 1])
      for (let r = 0; r < 2; r++)
        for (let k = 0; k < 5; k++) {
          const x = e * (12.5 + r * 3.6),
            z = -12 + k * 4.2 + r;
          s.put('chair', x, -1 + r * 0.6, z, (-e * Math.PI) / 2, 1.15);
          if (r) s.put('box_large', x, -1.9, z, 0, [1.2, 1, 1.2]);
          const c = new Character(pick(['skeleton', 'skeleton', 'skeleton_warrior']), { shadow: false });
          c.obj.position.set(x, -1 + r * 0.6 + 0.12, z);
          c.obj.rotation.y = (-e * Math.PI) / 2;
          c.play('Sit_Chair_Idle', { speed: rand(0.7, 1.2) });
          c.mixer.setTime(rand(2));
          this.fans.push(c);
        }
    s.put('table_long_decorated_A', 0, 0, -11, Math.PI / 2, 1.5);
    addBox(0, 0, -11, 6, 1.6, 3);
    s.put('barrel_large', -7.5, 0, -16, 0);
    s.put('crates_stacked', 7.5, 0, -16, 0.4);
    s.build();
    motes(0x9fffd8, 18, 14, 6);
    this.boss = new Character('skeleton_mage', { scale: 2.5 });
    this.boss.obj.position.set(0, 0, -14.5);
    this.boss.play('Idle_B');
    this.shield = new THREE.Mesh(
      new THREE.SphereGeometry(4.6, 24, 16),
      new THREE.MeshBasicMaterial({
        color: 0x35c99a,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.shield.position.set(0, 3.6, -14.5);
    this.shield.userData.own = true;
    G.root.add(this.shield);
    this.bubble = label([''], {
      size: 2.5,
      w: 1024,
      h: 250,
      bg: '#fff3da',
      color: '#2a1a2e',
      border: '#35c99a',
      pad: 26,
      radius: 40,
      top: true,
    });
    this.bubble.position.set(0, 9.3, -13);
    this.bubble.visible = false;
  }
  ask(problem = '') {
    // choose how to answer; browsers only allow the microphone after a click
    const can = canListen();
    G.pauseFor(
      `<h2>${hud.esc(this.L.name)}</h2>${problem ? `<p class="problem">${hud.esc(problem)}</p>` : ''}<p>The examiner asks, you answer <strong>out loud</strong>, in your own words. Every key idea you explain breaks a crystal.</p><p>${
        can
          ? `With the microphone on, ${cap.sample ? 'Claude listens to each answer and replies. That counts towards your Claude usage.' : 'the game listens for the key ideas.'} Or check yourself: say it, reveal the model answer, and be honest.`
          : 'There is no speech recognition here, so you check yourself: say it, reveal the model answer, and be honest.'
      }</p><div class="row">${can ? '<button data-main data-m>Use my microphone</button><button class="alt" data-n>I check myself</button>' : '<button data-main data-n>Start</button>'}<button class="alt" data-h>Back to the island</button></div>`,
      {
        '[data-n]': () => {
          this.useMic = false;
          this.begin();
        },
        '[data-h]': () => G.toHub(),
      },
    );
    const b = document.querySelector('[data-m]');
    if (b)
      b.onclick = async () => {
        b.textContent = 'Waiting for the microphone';
        b.disabled = true;
        this.useMic = true;
        if (!(await this.voice.start())) return; // micState has shown why
        hud.closePanel();
        G.resume();
        this.begin();
      };
  }
  begin() {
    this.t0 = G.t;
    hud.big(this.L.name, this.L.blurb, 2);
    if (this.useMic) this.bar('Listening');
    wait(1.6).then(() => this.nextChunk());
  }
  bar(text, cls = '') {
    let d = document.getElementById('micbar');
    if (!d) {
      d = document.createElement('div');
      d.id = 'micbar';
      document.getElementById('hud').append(d);
    }
    d.className = cls;
    d.textContent = text;
  }
  micState(state, why) {
    if (state === 'listening') {
      if (this.phase !== 'intro') this.bar('Listening');
      clearTimeout(this.silent);
      this.silent = setTimeout(() => {
        if (this.useMic && !this.answer)
          this.bar('Listening, but I hear nothing. Is the right microphone chosen?', 'off');
      }, 9000);
    } else if (state === 'paused') {
      if (this.phase !== 'intro' && this.phase !== 'end') this.bar('Microphone paused. Press T to talk again.', 'off');
    } else {
      this.useMic = false;
      this.voice.stop();
      document.getElementById('micbar')?.remove();
      const reason =
        {
          not_granted: 'The microphone was not allowed.',
          'not-allowed': 'The microphone was not allowed.',
          dismissed: 'The microphone question was closed.',
          network: 'The speech service of this browser did not answer.',
          'audio-capture': 'No microphone was found.',
        }[why] || `The microphone did not start (${why}).`;
      if (this.phase === 'intro') this.ask(reason + ' You can try again or check yourself.');
      else hud.toast(reason + ' Say it out loud and check yourself instead.', 'info', 7);
    }
  }
  nextChunk() {
    this.ci++;
    const c = this.L.chunks[this.ci];
    if (!c) {
      this.win();
      return;
    }
    this.queue = c.slice(1).map(i => ({ ...i, tries: 0 }));
    hud.code(c[0]);
    hud.flushHl();
    this.phase = 'ask';
    this.boss.shot('Taunt');
    sfx.rise();
    hud.objective(
      `Part ${this.ci + 1} of ${this.L.chunks.length}`,
      `Say what this code does. *${this.queue.length} key idea${this.queue.length > 1 ? 's' : ''}* to hit.`,
    );
    this.crystals = this.queue.map((it, k) => {
      const g = new THREE.Group(),
        m = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.95),
          new THREE.MeshStandardMaterial({
            color: 0x35c99a,
            emissive: 0x35c99a,
            emissiveIntensity: 0.55,
            roughness: 0.2,
            flatShading: true,
          }),
        );
      m.scale.y = 1.5;
      m.castShadow = true;
      m.userData.own = true;
      g.add(m);
      glow(0x5affc8, 4, 0.5, g);
      G.root.add(g);
      g.scale.setScalar(0.01);
      tween(0.5, q => g.scale.setScalar(Math.max(0.01, q)), back);
      it.g = g;
      it.slot = k;
      return it;
    });
    this.n0 = this.queue.length;
    this.showQ();
    this.stat();
  }
  stat() {
    hud.stat(`Ideas *${this.done} / ${this.total}*`);
  }
  showQ() {
    const q = this.queue?.[0];
    if (!q) return;
    this.open = false;
    this.bubble.visible = true;
    this.bubble.userData.set(twoLines(q.q.replace(/`/g, '')));
    hud.card(null);
    this.q = q;
    this.answer = '';
    clearTimeout(this.quiet);
    if (this.useMic) this.bar('Listening');
  }
  hear(text, final) {
    if (this.phase !== 'ask' || G.paused || !this.q || this.q.dead) return;
    const said = ((this.answer || '') + ' ' + text).trim();
    this.bar(said.slice(-80));
    clearTimeout(this.quiet);
    if (final) this.answer = said;
    if (this.q.r.test(said.toLowerCase()) && said.split(' ').length > 2) {
      this.hit(this.q); // the key words are there: no need to ask anyone
      return;
    }
    this.quiet = setTimeout(() => this.reply(said), 2300); // a pause means the answer is finished
  }
  async reply(said) {
    const q = this.q;
    if (this.phase !== 'ask' || !q || q.dead || this.thinking || said.split(' ').length < 3) return;
    this.thinking = true;
    this.bar('The examiner is thinking', 'think');
    const v = await judge({ code: CODE[this.L.chunks[this.ci][0]].text, question: q.q, idea: q.a, said });
    this.thinking = false;
    if (G.mode !== this || this.q !== q || q.dead) return;
    this.bar('Listening');
    this.answer = '';
    if (v.covered) {
      this.hit(q, v.reply);
      return;
    }
    q.talked = true;
    sfx.ui();
    this.boss.shot('Interact');
    hud.card('The examiner says', v.reply);
  }
  hit(q, reply) {
    // the idea landed: shoot its crystal
    if (q.dead) return;
    q.dead = true;
    this.queue = this.queue.filter(x => x !== q);
    this.done++;
    if (!q.tries && !q.talked && !(this.open && this.useMic)) this.first++;
    const to = q.g.position.clone();
    this.p.heading = Math.atan2(to.x - this.p.pos.x, to.z - this.p.pos.z);
    this.p.ch.shot('Spellcast_Shoot', { speed: 1.6 });
    sfx.throw();
    beam(this.p.pos.clone().setY(this.p.pos.y + 1.6), to, 0xffd98a, 0.5, 0.16);
    wait(0.12).then(() => {
      q.g.removeFromParent();
      sfx.smash();
      sfx.good(this.done % 8);
      shake(0.6);
      G.hitstop = 0.07;
      debris(to, { n: 26, color: [0x35c99a, 0xb8ffe6], size: 0.45, up: 7 });
      puff(to, { n: 30, color: [0x5affc8, 0xffffff], speed: 8 });
      this.boss.shot('Hit_A');
    });
    for (const f of this.fans) if (Math.random() < 0.6) f.shot('Cheer', { speed: rand(0.9, 1.3) });
    hud.card(null);
    hud.clearToasts();
    if (reply || !this.open) hud.toast(reply || q.a, 'good', reply ? 7 : 5); // already read if it was opened
    this.stat();
    this.open = false;
    if (this.queue.length) wait(1).then(() => this.showQ());
    else {
      this.phase = 'wait';
      this.bubble.visible = false;
      this.boss.shot('2H_Melee_Attack_Spin');
      wait(2.4).then(() => this.nextChunk());
    }
  }
  reveal() {
    const q = this.q;
    if (!q || q.dead || this.open) return;
    this.open = true;
    sfx.ui();
    hud.clearToasts();
    hud.card('Model answer', q.a);
  }
  miss() {
    const q = this.q;
    if (!q || q.dead) return;
    q.tries++;
    this.open = false;
    sfx.bad();
    this.queue.push(this.queue.shift());
    this.boss.shot('Taunt');
    hud.toast('It comes back later in this part.', 'info', 2);
    this.showQ();
  }
  onAttackPress() {
    if (this.phase === 'ask' && !this.open) this.reveal();
    return true;
  }
  constrain(p) {
    p.x = clamp(p.x, -8.4, 8.4);
    p.z = clamp(p.z, -7.5, 11);
  }
  update(dt) {
    this.boss.update(dt);
    this.boss.loop('Idle_B');
    for (const f of this.fans) {
      f.update(dt);
      if (f.once <= 0) f.loop('Sit_Chair_Idle');
    }
    this.shield.material.opacity =
      0.05 + ((this.queue?.length || 0) / (this.n0 || 1)) * 0.1 + Math.sin(G.t * 3) * 0.015;
    for (const c of this.crystals)
      if (!c.dead) {
        const a = -1.57 + (c.slot - (this.n0 - 1) / 2) * 0.62,
          on = c === this.q;
        c.g.position.set(
          Math.cos(a) * 6.4,
          4.6 + Math.sin(G.t * 2 + c.slot) * 0.25 + (on ? 0.5 : 0),
          -14.5 + Math.abs(Math.sin(a)) * 5,
        );
        c.g.rotation.y += dt * (on ? 2.4 : 0.8);
      }
    if (this.phase === 'ask') {
      if (this.open) {
        hud.prompt('E', 'I had it', 'Q', 'not yet');
        if (input.hit('use')) this.hit(this.q);
        else if (input.hit('camL')) this.miss();
      } else hud.prompt('Click', this.useMic ? 'stuck? show the answer' : 'after you said it, show the answer');
    } else hud.prompt(null);
  }
  async win() {
    this.phase = 'end';
    this.voice.stop();
    clearTimeout(this.silent);
    document.getElementById('micbar')?.remove();
    this.p.locked = true;
    const time = Math.round(G.t - this.t0);
    this.shield.visible = false;
    this.boss.shot('Death_C_Skeletons', { hold: true });
    sfx.smash();
    shake(1);
    debris(V(0, 3, -14), { n: 60, color: [0xf0e4d0, 0x35c99a], size: 0.7 });
    hud.big('Passed', `${this.first} of ${this.total} ideas on the first try`, 3);
    await wait(0.8);
    sfx.win();
    this.p.ch.shot('Cheer');
    for (const f of this.fans) f.shot('Cheer');
    for (let i = 0; i < 3; i++) {
      confetti(V(rand(-6, 6), 8, rand(-8, 2)));
      await wait(0.8);
    }
    const k = this.first / this.total;
    this.finish({
      title: this.L.name,
      stars: k > 0.85 ? 3 : k > 0.55 ? 2 : 1,
      time,
      mist: this.total - this.first,
      recap: [
        [
          'Your time',
          `${Math.floor(time / 60)} min ${time % 60} s for the whole explanation. A real exam answer also needs time for follow-up questions.`,
        ],
        ['First try', `${this.first} of ${this.total} key ideas.`],
        [
          'Next time',
          k > 0.85
            ? 'Press C to hide the code, and do it again from memory.'
            : 'Play the matching world again, then come back here.',
        ],
      ],
    });
  }
}
