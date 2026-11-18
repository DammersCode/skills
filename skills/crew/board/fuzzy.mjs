// optimal string alignment: Levenshtein where one adjacent swap costs 1
const osa = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
};

// letters in order, bonus for runs and word starts, rejected when scattered
const inOrder = (q, s) => {
  let i = -1, first = -1, prev = -2, score = 0;
  for (const ch of q) {
    i = s.indexOf(ch, i + 1);
    if (i < 0) return 0;
    if (first < 0) first = i;
    score += (i === prev + 1 ? 3 : 1) + (i === 0 || s[i - 1] === ' ' ? 2 : 0);
    prev = i;
  }
  return i - first + 1 <= q.length * 2 + 2 ? score : 0;
};

const allowedTypos = (n) => (n <= 3 ? 0 : n <= 6 ? 1 : 2);

export function fuzzy(query, task) {
  const q = query.toLowerCase().trim();
  if (!q) return 1;
  const text = `${task.title} ${task.id} ${task.tag || ''}`.toLowerCase();
  if (text.includes(q)) return 20 + (text.startsWith(q) ? 5 : 0);
  if (q.length > 1) {
    const s = inOrder(q, text);
    if (s) return 10 + s;
  }
  const words = text.split(/\s+/);
  let total = 0;
  for (const qw of q.split(/\s+/)) {
    const best = Math.min(...words.map((w) => Math.min(osa(qw, w), osa(qw, w.slice(0, qw.length)))));
    if (best > allowedTypos(qw.length)) return 0;
    total += 3 - best;
  }
  return total;
}
