// The microphone and the examiner's judgement.
// Inside Claude, `dictation` turns speech into text and `sample` lets Claude judge the answer. Elsewhere the browser's own
// speech recognition is used, and answers are checked by key words only.
export const cap = {};
export function findCapabilities() {
  if (!self.claude?.use) return;
  for (const n of ['dictation', 'sample'])
    self.claude.use(n).then(
      v => (cap[n] = v),
      () => {},
    );
}
const Rec = self.SpeechRecognition || self.webkitSpeechRecognition;
export const canListen = () => !!(cap.dictation || Rec);

export class Voice {
  // on.partial(text), on.final(text), on.state('listening' | 'paused' | 'blocked', reason)
  constructor(on) {
    this.on = on;
    this.active = false;
  }
  // Call straight from a click or key press. Resolves to true once the microphone is allowed.
  async start() {
    this.active = true;
    if (cap.dictation) {
      const d = cap.dictation;
      if (!this.wired) {
        this.wired = true;
        d.onPartial(({ text }) => this.active && this.on.partial(text));
        d.onFinal(({ text }) => this.active && this.on.final(text));
        d.onState(
          ({ state, reason }) => this.active && this.on.state(state === 'listening' ? 'listening' : 'paused', reason),
        );
      }
      try {
        await d.start();
        return true;
      } catch (e) {
        this.on.state('blocked', e?.code || 'unknown');
        return false;
      }
    }
    return this.browser();
  }
  browser() {
    return new Promise(done => {
      const r = (this.rec = new Rec());
      r.continuous = r.interimResults = true;
      r.lang = 'en-US';
      r.onstart = () => {
        this.on.state('listening');
        done(true);
      };
      r.onresult = e => {
        let live = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) this.on.final(t);
          else live += t;
        }
        if (live) this.on.partial(live);
      };
      r.onerror = e => {
        if (e.error === 'no-speech' || e.error === 'aborted') return;
        this.active = false;
        this.on.state('blocked', e.error);
        done(false);
      };
      r.onend = () => {
        if (!this.active) return;
        try {
          r.start();
        } catch {
          this.on.state('paused', 'ended');
        }
      };
      try {
        r.start();
      } catch (e) {
        this.on.state('blocked', e.name);
        done(false);
      }
    });
  }
  stop() {
    this.active = false;
    try {
      this.rec?.abort();
      cap.dictation?.stop()?.catch?.(() => {});
    } catch {
      /* it was not running */
    }
  }
}

// One turn of the conversation with the examiner. `said` is everything said about this question so far, the newest last.
// Resolves to { text, covered, next, lines }, or null when it was cancelled. onText(text, info) follows the answer as it is written.
export async function converse({ code, question, idea, match, said, signal, onText }) {
  const last = said.at(-1).text,
    lost = /not sure|n't know|no idea|explain|help|what does|what is|why|how\b|\?$/i.test(last),
    ok = match.test(last.toLowerCase()) && last.split(' ').length > 2 && !lost,
    plain = {
      covered: ok,
      text: ok
        ? `Yes. ${idea}`
        : lost
          ? `${idea} Look at the marked lines, then try to say it back in your own words.`
          : 'Not quite yet. Try to say it another way, or ask me to explain it.',
    };
  if (!cap.sample) return plain;
  const rules = `You are a warm, clear oral examiner in an introductory programming course, and also a good teacher. A student is practising for an oral exam by explaining their own code to you. You are talking about one question. Their words come from speech recognition, so forgive misheard words ("string comp" is strcmp, "int max" is INT_MAX, "for eye" is for i).

The code, with line numbers:
${code
  .split('\n')
  .map((l, i) => `${i + 1}: ${l}`)
  .join('\n')}

The question: ${question}
The idea you hope to hear: ${idea}

How to answer:
- They have shown the idea in their own words: say so warmly in one or two sentences, and give one sharper way to say it if that helps. Exact terms are not needed, but the meaning must be right. Do not ask a new question.
- They are partly right: say exactly what was right, then what is still missing, with one small hint. At most three sentences. If this is already their third try, explain it instead.
- They are unsure, say they do not know, or ask for an explanation: TEACH. Never answer that with only a question. Explain it the way you would to a friend: what these lines do in plain words, why the program needs them, and one tiny example with real values. Five to eight short sentences, in two or three short paragraphs. Then invite them, without pressure, to say it back or ask more.
- They ask something else about the code: answer it directly and clearly.
- They want to move on: say a short, kind sentence.

Write the first line exactly like this, and nothing else on it:
covered=no next=no lines=3-5
covered is yes only if the student has now shown the idea themselves, not if you explained it. next is yes only if they asked to move on. lines are the line numbers you are talking about, such as 3-5 or 2,7.
Then a new line, and your words to the student. Plain sentences, no lists, no headings, no greeting. You may use \`code\` for names in the code and *stars* for one important phrase. No long dashes.`;
  const msgs = [{ role: 'user', content: rules + '\n\nThe student says: ' + said[0].text }];
  for (const m of said.slice(1)) msgs.push({ role: m.who === 'me' ? 'user' : 'assistant', content: m.text });
  const read = t => {
    // the first line is for the game, the rest is for the student
    const cut = t.indexOf('\n'),
      top = cut < 0 ? t : t.slice(0, cut),
      info = { covered: /covered=yes/i.test(top), next: /next=yes/i.test(top), lines: [] },
      tagged = /covered=/i.test(top);
    for (const [, a, b] of (top.match(/lines=(.*)/i)?.[1] || '').matchAll(/(\d+)(?:\s*-\s*(\d+))?/g))
      for (let i = +a; i <= +(b || a) && info.lines.length < 60; i++) info.lines.push(i);
    info.text = tagged ? (cut < 0 ? '' : t.slice(cut).trim()) : /^c/i.test(t) && cut < 0 ? '' : t.trim();
    return info;
  };
  try {
    const { text } = await cap.sample(msgs, {
      signal,
      cache: false,
      onText: ({ text }) => {
        const r = read(text);
        if (r.text) onText(r.text, r);
      },
    });
    const r = read(text);
    return r.text ? r : plain;
  } catch (e) {
    if (signal.aborted) return null;
    if (e?.code === 'not_granted') cap.sample = null;
    if (e?.code === 'rate_limited')
      return {
        ...plain,
        text: 'Claude is busy or your usage limit is reached, so I can only check key words right now. ' + plain.text,
      };
    return plain;
  }
}
