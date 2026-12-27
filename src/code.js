// Loads the submitted solutions from /code and cuts them into named chunks for the code panel.
export const CODE = {};
export async function loadCode() {
  const [c, py, sql] = await Promise.all(
    ['runoff.c', 'readability.py', 'movies.sql'].map(f => fetch('code/' + f).then(r => r.text())),
  );
  const cut = (src, from, to) => {
    const a = src.indexOf(from);
    if (a < 0) throw new Error('chunk not found: ' + from);
    const b = to ? src.indexOf(to, a) + to.length : src.length;
    return src.slice(a, b).replace(/\s+$/, '');
  };
  const fn = (name, sig) => {
    CODE[name] = { lang: 'C', file: 'runoff.c', text: cut(c, sig + '\n{', '\n}') };
  };
  fn('vote', 'bool vote(int voter, int rank, string name)');
  fn('tabulate', 'void tabulate(void)');
  fn('print_winner', 'bool print_winner(void)');
  fn('find_min', 'int find_min(void)');
  fn('is_tie', 'bool is_tie(int min)');
  fn('eliminate', 'void eliminate(int min)');
  CODE.loop = { lang: 'C', file: 'runoff.c · main()', text: dedent(cut(c, '    while (true)', '\n    }\n')) };
  CODE.setup = {
    lang: 'C',
    file: 'runoff.c · top of file',
    text: cut(c, '#define MAX_VOTERS', 'candidate candidates[MAX_CANDIDATES];'),
  };
  CODE.count = {
    lang: 'Python',
    file: 'readability.py',
    text: dedent(cut(py, '    words = len', 'in text)\n    letters_per')).replace(/\n\s*letters_per$/, ''),
  };
  CODE.formula = {
    lang: 'Python',
    file: 'readability.py',
    text: dedent(cut(py, '    letters_per_100_words', '15.8\n    )')),
  };
  CODE.grade = {
    lang: 'Python',
    file: 'readability.py',
    text: dedent(cut(py, '    grade = floor', 'print(f"Grade {grade}")')),
  };
  CODE.input = {
    lang: 'Python',
    file: 'readability.py',
    text: dedent(cut(py, '    text = get_string', '        return\n\n    letters')).replace(/\n+letters$/, ''),
  };
  sql
    .split(/;\s*\n/)
    .map(q => q.trim())
    .filter(Boolean)
    .forEach((q, i) => {
      CODE['q' + (i + 1)] = { lang: 'SQL', file: `movies.sql · query ${i + 1}`, text: q + ';' };
    });
}
const dedent = s => {
  const n = s.match(/^ */)[0].length;
  return s
    .split('\n')
    .map(l => (l.slice(0, n).trim() ? l : l.slice(n)))
    .join('\n');
};
const KW = {
  C: /\b(int|bool|void|string|for|if|while|return|true|false|break|typedef|struct|else)\b/g,
  Python: /\b(def|for|in|if|elif|else|return|import|from|is|None|print|sum|len|floor)\b/g,
  SQL: /\b(SELECT|FROM|WHERE|JOIN|ON|ORDER BY|LIMIT|DESC|LIKE|IN|AND|NOT|AS|WITH|COUNT|AVG)\b/g,
};
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function paint(line, lang) {
  return esc(line)
    .split(/('(?:[^'])*'|"(?:[^"])*")/)
    .map((p, i) => (i % 2 ? `<i class="s">${p}</i>` : p.replace(KW[lang], '<b>$1</b>')))
    .join('');
}
// A chunk as numbered lines of markup.
export const lines = key =>
  CODE[key].text
    .split('\n')
    .map((l, i) => {
      const ind = l.match(/^ */)[0].length;
      return `<div class="ln" data-i="${i}" style="padding-left:${ind * 0.6 + 4.2}ch;text-indent:-4.2ch"><u>${i + 1}</u>${paint(l.trimStart(), CODE[key].lang) || ' '}</div>`;
    })
    .join('');
