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

// Ask Claude whether the answer has the idea. Always resolves to { covered, reply }, whatever goes wrong.
export async function judge({ code, question, idea, said }) {
  const plain = {
    covered: false,
    reply: `I heard: "${said.trim()}". That is not quite it yet. Say it another way, or click to see the answer.`,
  };
  if (!cap.sample) return plain;
  const prompt = `You are a friendly oral examiner in an introductory programming course. A student is explaining their own code out loud. The text below comes from speech recognition, so forgive misheard words (for example "string comp" means strcmp, "int max" means INT_MAX).

Code:
${code}

Question: ${question}
Key idea you want to hear: ${idea}
The student said: ${JSON.stringify(said)}

Has the student shown the key idea in their own words? Be fair: exact terms are not needed, but the meaning must be right.
Answer only with JSON: {"covered": true or false, "reply": "..."}. The reply speaks to the student in at most 30 simple words. If it is covered, confirm it and add one sharper way to say it if that helps. If not, say what was right, then ask a short question that points to what is missing, without giving the answer away.`;
  const stop = new AbortController(),
    timer = setTimeout(() => stop.abort(), 25000);
  try {
    const v = await cap.sample.json(prompt, { signal: stop.signal });
    if (typeof v?.reply === 'string') return { covered: v.covered === true, reply: v.reply };
  } catch (e) {
    if (e?.code === 'not_granted') cap.sample = null;
  } finally {
    clearTimeout(timer);
  }
  return plain;
}
