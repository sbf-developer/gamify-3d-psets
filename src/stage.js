// THE EXAM HALL. Explain the code out loud. Every key idea is a crystal that guards the examiner.
import * as THREE from 'three';
import { G, V, cam, setSky, freshRoot, addBox, rand, pick, wait, tween, back, shake } from './engine.js';
import { Character, Scatter, glow } from './assets.js';
import { Player } from './player.js';
import { puff, debris, confetti, beam } from './fx.js';
import { stone, flame, motes } from './env.js';
import { hud } from './hud.js';
import { sfx, setSong } from './audio.js';
import { CODE, lines } from './code.js';
import { Voice, canListen, converse, review, cap } from './voice.js';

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
  {
    name: 'Ten-minute mock exam',
    blurb: 'All three programs against the clock. No help, and a review at the end.',
    mock: true,
    minutes: 10,
  },
  {
    name: 'Practise again',
    get blurb() {
      const n = G.save.again?.length || 0;
      return n
        ? `The ${n === 1 ? 'question' : n + ' questions'} you did not get on the first try.`
        : 'Questions you miss are collected here. For now: eight random ones.';
    },
    weak: true,
  },
];

// Wide questions that open each program in the mock exam.
const OPEN = [
  [
    'loop',
    I(
      'In about a minute: what does Runoff do, from the ballots to the winner?',
      'It reads ranked ballots, counts first choices, and if nobody has more than half it eliminates the lowest and counts again, until someone wins or all are tied.',
      /(vote|ballot|count).*(eliminat|lowest|last|majority|half)/,
    ),
  ],
  [
    'count',
    I(
      'In about a minute: how does Readability get from a text to a grade?',
      'It counts letters, words and sentences, turns them into averages per 100 words, puts those in the Coleman-Liau formula, and rounds to a grade.',
      /(letter|word|sentence).*(formula|index|average|hundred|100|grade)/,
    ),
  ],
  [
    'q9',
    I(
      'How are the tables in the movies database linked to each other?',
      'People and movies each have an id. The stars and directors tables hold pairs of person_id and movie_id, so they connect the two.',
      /\b(id|ids|stars|directors|person|link|connect)\b/,
    ),
  ],
];
const shuffle = a =>
  a
    .map(v => [Math.random(), v])
    .sort((x, y) => x[0] - y[0])
    .map(v => v[1]);
// Every question of the three programs, one per entry, in the order of the code.
const bank = () =>
  STAGE_LEVELS.flatMap((L, n) =>
    (L.chunks || []).flatMap(([key, ...ideas]) =>
      ideas.map((it, k) => ({ n, key, it: { ...it, look: LOOK[key]?.[k] || [] } })),
    ),
  );
function choose(L) {
  // neighbouring questions about the same code become one part
  let list;
  if (L.chunks) list = bank().filter(b => STAGE_LEVELS[b.n] === L);
  else if (L.mock) {
    list = [5, 3, 3].flatMap((many, n) => {
      const all = bank().filter(b => b.n === n),
        take = new Set(shuffle(all).slice(0, many));
      return [{ n, key: OPEN[n][0], it: { ...OPEN[n][1], look: [], open: true } }, ...all.filter(b => take.has(b))];
    });
  } else {
    const wide = OPEN.map(([key, it], n) => ({ n, key, it: { ...it, look: [] } }));
    list = [...wide, ...bank()].filter(b => G.save.again?.includes(b.it.q));
    if (!list.length) list = shuffle(bank()).slice(0, 8);
  }
  const parts = [];
  for (const { key, it } of list) {
    if (parts.at(-1)?.key !== key) parts.push({ key, ideas: [] });
    parts.at(-1).ideas.push({ ...it, tries: 0, said: [] });
  }
  return parts;
}

// The lines each question is about, so that nobody has to search for them.
const LOOK = {
  setup: [['int preferences'], ['string name', 'int votes', 'bool eliminated']],
  vote: [['strcmp'], ['[rank] = i', 'return true'], ['return false', 'name == NULL']],
  tabulate: [['for ('], ['if (!candidates'], ['break;']],
  print_winner: [['votes > half'], ['voter_count / 2']],
  find_min: [['INT_MAX'], ['return min']],
  is_tie: [['votes != min', 'return true'], ['return false']],
  eliminate: [['votes == min', 'eliminated = true'], ['for (']],
  loop: [
    ['tabulate();', 'print_winner();', 'find_min();', 'is_tie(min);', 'eliminate(min);', 'votes = 0'],
    ['votes = 0'],
  ],
  count: [['text.split'], ['sum('], ['words == 0'], ['".!?"']],
  formula: [['words * 100'], ['0.0588', '0.296'], ['index = (', '0.0588', '0.296', '15.8']],
  grade: [['floor('], ['print(']],
  q3: [['>='], ['ORDER BY']],
  q5: [['LIKE']],
  q6: [['JOIN'], ['AVG']],
  q8: [['stars'], ['JOIN']],
  q9: [['SELECT stars', 'FROM stars', 'JOIN movies', 'WHERE movies'], ['IN (']],
  q11: [['DESC'], ['LIMIT']],
  q12: [['id IN (']],
  q13: [['WITH'], ['birth = 1958'], ['NOT IN']],
};

export class Stage {
  constructor(level, finish) {
    this.ownUi = true;
    this.noLock = true; // the cursor stays free for the conversation
    this.shift = 0.32; // the examiner stands left of the conversation
    this.level = level;
    this.L = STAGE_LEVELS[level];
    this.finish = finish;
  }
  async enter() {
    freshRoot();
    setSong('hub');
    hud.reset();
    this.parts = choose(this.L);
    this.all = this.parts.flatMap(p => p.ideas);
    this.crystals = [];
    this.phase = 'intro';
    this.text = '';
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
    p.place(0, 1, -1.5, Math.PI);
    p.locked = true;
    cam.pitch = 0.16;
    cam.dist = 10.5;
    hud.show(true);
    this.voice = new Voice({
      partial: t => this.hear(t, false),
      final: t => this.hear(t, true),
      state: (st, why) => this.micState(st, why),
    });
    this.ask();
  }
  exit() {
    this.remember();
    this.stopTalk?.abort();
    this.voice?.stop();
    this.el?.remove();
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
  }
  ask(problem = '') {
    // choose how to answer; browsers only allow the microphone after a click
    const can = canListen();
    G.pauseFor(
      `<h2>${hud.esc(this.L.name)}</h2>${problem ? `<p class="problem">${hud.esc(problem)}</p>` : ''}<p>The examiner asks about your code and you explain it <strong>in your own words</strong>. Take your time. He waits until you send your answer.</p><p>${this.L.mock ? `You have ${this.L.minutes} minutes for all three programs. He does not explain anything and moves on by himself, like in a real exam. Afterwards you get a review.` : 'Not sure about something? Say so, and he explains it.'} ${cap.sample ? 'Claude plays the examiner, which counts towards your Claude usage.' : ''}</p><div class="row">${can ? '<button data-main data-m>Use my microphone</button><button class="alt" data-n>I will type</button>' : '<button data-main data-n>Start</button>'}<button class="alt" data-h>Back to the island</button></div>`,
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
  // ---------- the page beside the examiner: one conversation, one piece of code ----------
  begin() {
    this.t0 = G.t;
    this.phase = 'ask';
    const d = (this.el = document.createElement('div'));
    d.id = 'hall';
    d.innerHTML = `<section class="chat"><div class="log" aria-live="polite"></div><form><textarea rows="1" aria-label="Your answer"></textarea><div class="acts"><button type="button" class="mic"></button><button type="button" class="how">Explain it to me</button><button type="button" class="next">Next question</button><button class="send">Send</button></div></form></section><section class="src"><div class="code"></div><footer><span class="where"></span><span class="clock"></span><nav></nav></footer></section>`;
    document.getElementById('hud').append(d);
    const $ = q => d.querySelector(q);
    this.log = $('.log');
    this.box = $('textarea');
    this.mic = $('.mic');
    this.nextB = $('.next');
    this.howB = $('.how');
    this.sendB = $('.send');
    $('form').onsubmit = e => {
      e.preventDefault();
      this.send();
    };
    this.box.oninput = () => {
      this.text = this.box.value; // typed corrections are kept when more speech arrives
      this.fit();
    };
    this.box.onkeydown = e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!this.box.value.trim() && this.q?.done) this.next();
        else this.send();
      }
    };
    this.howB.onclick = () => this.send("I'm not sure about this one. Can you explain it to me?");
    this.nextB.onclick = () => this.next();
    this.mic.onclick = async () => {
      if (this.listening) {
        this.useMic = false;
        this.voice.stop();
        this.micState('paused');
      } else {
        this.useMic = true;
        await this.voice.start();
      }
      this.box.focus();
    };
    this.mic.hidden = !canListen();
    this.micState(this.useMic ? 'listening' : 'paused');
    $('nav').append(
      ...this.parts.map((p, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.title = `Part ${i + 1}: ${CODE[p.key].file}, ${p.ideas.length} questions`;
        b.onclick = () => this.goTo(p.ideas.find(q => !q.done && !q.left) || p.ideas[0]);
        return b;
      }),
    );
    this.goTo(this.all[0]);
  }
  micState(state, why) {
    this.listening = state === 'listening';
    if (state === 'blocked') {
      this.useMic = false;
      this.voice.stop();
      const reason =
        {
          not_granted: 'The microphone was not allowed.',
          'not-allowed': 'The microphone was not allowed.',
          dismissed: 'The microphone question was closed.',
          network: 'The speech service of this browser did not answer.',
          'audio-capture': 'No microphone was found.',
        }[why] || `The microphone did not start (${why}).`;
      if (this.phase === 'intro') return this.ask(reason + ' You can try again, or type your answers.');
      this.note(reason + ' You can type instead.');
    }
    if (!this.mic) return;
    this.mic.textContent = this.listening ? 'Microphone on' : 'Microphone off';
    this.mic.classList.toggle('on', this.listening);
    this.box.placeholder = this.listening
      ? 'I am listening. Press Enter when you are done.'
      : 'Type your answer. Enter sends it.';
  }
  hear(text, final) {
    // your words land in the box and stay there until you send them
    if (this.late > G.t) {
      if (final) this.late = 0; // the end of a sentence that was already sent
      return;
    }
    if (this.phase !== 'ask' || G.paused || this.busy) return;
    const all = (this.text + ' ' + text).trim();
    if (final) this.text = all;
    this.box.value = all;
    this.fit();
  }
  fit() {
    const b = this.box;
    b.style.height = 'auto';
    b.style.height = Math.min(b.scrollHeight, innerHeight * 0.36) + 'px';
    b.scrollTop = b.scrollHeight;
    this.log.scrollTop = this.log.scrollHeight;
  }
  put(cls, html) {
    const d = document.createElement('div');
    d.className = cls;
    d.innerHTML = html;
    this.log.append(d);
    this.log.scrollTop = this.log.scrollHeight;
    return d;
  }
  note(t) {
    this.put('note', hud.esc(t));
  }
  goTo(q) {
    if (!q) return this.win();
    this.stopTalk?.abort();
    const part = this.parts.find(p => p.ideas.includes(q)),
      fresh = part !== this.part;
    this.part = part;
    this.q = q;
    if (fresh) {
      this.el.querySelector('.code').innerHTML = lines(part.key);
      this.raise(part);
    }
    this.light(this.L.mock ? [] : q.look); // no hints in an exam
    this.log.replaceChildren(); // one question, one conversation
    this.put('ask', hud.rich(q.q));
    for (const m of q.said) this.put(m.who, m.who === 'me' ? hud.esc(m.text) : hud.rich(m.text));
    this.text = this.box.value = '';
    this.fit();
    this.buttons();
    this.box.focus();
    this.boss.shot('Taunt');
    sfx.ui();
  }
  // What was missed is asked again under "Practise again", until it goes right on the first try.
  remember() {
    const miss = new Set(G.save.again || []);
    for (const q of this.all || []) {
      if (!q.said.length && !q.left) continue;
      if (q.first) miss.delete(q.q);
      else miss.add(q.q);
    }
    G.save.again = [...miss];
    G.persist?.();
  }
  buttons() {
    const i = this.parts.indexOf(this.part),
      k = this.part.ideas.indexOf(this.q);
    this.el.querySelector('.where').textContent =
      `${CODE[this.part.key].file}   part ${i + 1} of ${this.parts.length}, question ${k + 1} of ${this.part.ideas.length}`;
    [...this.el.querySelectorAll('nav button')].forEach((b, n) => {
      b.className = `${n === i ? 'now' : ''} ${this.parts[n].ideas.every(q => q.done) ? 'done' : ''}`;
    });
    this.nextB.textContent = this.q.done ? 'Next question' : 'Skip';
    this.nextB.classList.toggle('main', !!this.q.done);
    this.sendB.classList.toggle('main', !this.q.done);
    this.howB.hidden = !!this.q.done || !!this.L.mock;
    this.sendB.disabled = this.howB.disabled = !!this.busy;
  }
  light(find, nums) {
    const L = [...this.el.querySelectorAll('.code .ln')],
      src = CODE[this.part.key].text.split('\n');
    L.forEach((l, i) => l.classList.toggle('on', nums ? nums.includes(i + 1) : find.some(f => src[i].includes(f))));
    L.find(l => l.classList.contains('on'))?.scrollIntoView({ block: 'nearest' });
  }
  async send(given) {
    const q = this.q,
      said = (given || this.box.value).trim();
    if (this.busy || this.phase !== 'ask' || !q) return;
    if (!said) {
      this.box.focus();
      return;
    }
    this.late = !given && this.box.value.trim() !== this.text.trim() ? G.t + 4 : 0;
    this.text = this.box.value = '';
    q.said.push({ who: 'me', text: said });
    this.put('me', hud.esc(said));
    this.busy = true;
    this.buttons();
    this.fit();
    const d = this.put('him wait', 'Thinking');
    this.stopTalk = new AbortController();
    const r = await converse({
      code: CODE[this.part.key].text,
      question: q.q,
      idea: q.a,
      match: q.r,
      said: q.said,
      exam: !!this.L.mock,
      signal: this.stopTalk.signal,
      onText: (t, info) => {
        if (this.q !== q || G.mode !== this) return;
        d.className = 'him';
        d.innerHTML = hud.rich(t);
        if (info.lines?.length && !this.L.mock) this.light([], info.lines);
        this.log.scrollTop = this.log.scrollHeight;
      },
    });
    this.busy = false;
    if (G.mode !== this) return;
    if (!r) {
      if (this.q === q) d.remove();
      this.buttons();
      return;
    }
    q.said.push({ who: 'him', text: r.text });
    if (this.q !== q) return this.buttons();
    d.className = 'him';
    d.innerHTML = hud.rich(r.text);
    this.log.scrollTop = this.log.scrollHeight;
    if (r.covered && !q.done) this.hit(q);
    else if (!r.covered) {
      q.tries++;
      this.boss.shot('Interact');
      sfx.ui();
    }
    this.buttons();
    this.box.focus();
    if (this.L.mock && this.over) return this.win();
    if (r.next || (this.L.mock && (q.done || q.tries > 1)))
      wait(this.L.mock ? 2.4 : 1.6).then(() => this.q === q && G.mode === this && this.next());
  }
  next() {
    const q = this.q;
    if (this.phase !== 'ask') return;
    if (!q.done) q.left = true;
    const i = this.all.indexOf(q),
      order = [...this.all.slice(i + 1), ...this.all.slice(0, i)];
    this.goTo(order.find(x => !x.done && !x.left));
  }
  // ---------- the hall answers in 3D ----------
  raise(part) {
    for (const c of this.crystals) c.g.removeFromParent();
    this.crystals = part.ideas
      .filter(q => !q.done)
      .map((q, k) => {
        const g = new THREE.Group(),
          m = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.8),
            new THREE.MeshStandardMaterial({
              color: 0x35c99a,
              emissive: 0x35c99a,
              emissiveIntensity: 0.55,
              roughness: 0.2,
              flatShading: true,
            }),
          );
        m.scale.y = 1.5;
        m.userData.own = true;
        g.add(m);
        glow(0x5affc8, 3.4, 0.45, g);
        G.root.add(g);
        g.scale.setScalar(0.01);
        tween(0.5, v => g.scale.setScalar(Math.max(0.01, v)), back);
        return { q, g, slot: k };
      });
    this.n0 = this.crystals.length;
  }
  hit(q) {
    // the idea landed: its crystal breaks
    q.done = true;
    q.first = !q.tries;
    q.left = false;
    const c = this.crystals.find(c => c.q === q);
    sfx.good(this.all.filter(q => q.done).length % 8);
    if (c) {
      const to = c.g.position.clone();
      this.p.ch.shot('Spellcast_Shoot', { speed: 1.6 });
      beam(this.p.pos.clone().setY(this.p.pos.y + 1.6), to, 0xffd98a, 0.5, 0.16);
      wait(0.12).then(() => {
        c.g.removeFromParent();
        this.crystals = this.crystals.filter(x => x !== c);
        sfx.smash();
        shake(0.4);
        debris(to, { n: 26, color: [0x35c99a, 0xb8ffe6], size: 0.45, up: 7 });
        puff(to, { n: 30, color: [0x5affc8, 0xffffff], speed: 8 });
        this.boss.shot('Hit_A');
      });
    }
    for (const f of this.fans) if (Math.random() < 0.6) f.shot('Cheer', { speed: rand(0.9, 1.3) });
  }
  onAttackPress() {
    return true;
  }
  update(dt) {
    this.boss.update(dt);
    this.boss.loop('Idle_B');
    for (const f of this.fans) {
      f.update(dt);
      if (f.once <= 0) f.loop('Sit_Chair_Idle');
    }
    if (this.L.mock && this.phase === 'ask' && this.el) {
      const left = Math.max(0, this.L.minutes * 60 - (G.t - this.t0)),
        t = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} left`;
      if (this.clock !== t) {
        this.clock = t;
        const c = this.el.querySelector('.clock');
        c.textContent = t;
        c.classList.toggle('soon', left < 60);
      }
      if (!left && !this.over) {
        this.over = true;
        if (!this.busy) this.win(); // otherwise his last answer comes first
      }
    }
    this.shield.material.opacity = 0.05 + (this.crystals.length / (this.n0 || 1)) * 0.1 + Math.sin(G.t * 3) * 0.015;
    for (const c of this.crystals) {
      const a = -1.57 + (c.slot - (this.n0 - 1) / 2) * 0.6,
        on = c.q === this.q;
      c.g.position.set(
        Math.cos(a) * 5.4,
        8 + Math.sin(a) * -0.6 + Math.sin(G.t * 2 + c.slot) * 0.2 + (on ? 0.5 : 0),
        -13.5,
      );
      c.g.rotation.y += dt * (on ? 2.4 : 0.8);
    }
  }
  async win() {
    if (this.phase === 'end') return;
    this.phase = 'end';
    this.remember();
    this.voice.stop();
    this.el.remove();
    this.shift = 0;
    const time = Math.round(G.t - this.t0),
      done = this.all.filter(q => q.done).length,
      first = this.all.filter(q => q.first).length,
      reached = this.all.filter(q => q.said.length || q.left),
      again = (this.L.mock ? reached : this.all).filter(q => !q.first);
    const notes = this.L.mock ? review(this.all.filter(q => q.said.length)) : null;
    this.shield.visible = false;
    if (done) {
      this.boss.shot('Death_C_Skeletons', { hold: true });
      sfx.smash();
      shake(1);
      debris(V(0, 3, -14), { n: 60, color: [0xf0e4d0, 0x35c99a], size: 0.7 });
      hud.big(this.over ? 'Time is up' : 'That was all of it', `${done} of ${this.all.length} ideas explained`, 3);
      await wait(0.8);
      sfx.win();
      this.p.ch.shot('Cheer');
      for (const f of this.fans) f.shot('Cheer');
      for (let i = 0; i < 3; i++) {
        confetti(V(rand(-6, 6), 8, rand(-8, 2)));
        await wait(0.8);
      }
    }
    if (notes) hud.toast('The examiner is writing his review.', 'info', 6);
    const note = notes && (await notes);
    if (G.mode !== this) return;
    const k = (this.L.mock ? done : first) / this.all.length;
    this.finish({
      note,
      title: this.L.name,
      stars: k > 0.85 ? 3 : k > 0.55 ? 2 : 1,
      time,
      mist: again.length,
      recap: [
        ['First try', `${first} of ${this.L.mock ? reached.length : this.all.length} key ideas.`],
        ...(this.L.mock && reached.length < this.all.length
          ? [['Not reached', `${this.all.length - reached.length} questions. Shorter answers leave room for more.`]]
          : []),
        ...again.slice(0, 5).map(q => ['Practise', `${q.q} *${q.a}*`]),
        ...(again.length > 5 ? [['And', `${again.length - 5} more.`]] : []),
      ],
    });
  }
}
