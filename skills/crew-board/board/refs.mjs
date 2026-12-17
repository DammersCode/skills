// a reference looks like src/session.ts:203 or src/session.ts:203-208
const REF = /^([\w@.\-/]+\.\w+):(\d+)(?:-(\d+))?$/;
// inside a sentence a reference starts at a word boundary, so a URL such as https://x.com/a.js:4 is not one
const IN_TEXT = /(?<![\w@./:-])[\w@./-]+\.\w+:\d+(?:-\d+)?/g;

export function parseRef(text) {
  const m = REF.exec(String(text ?? '').trim());
  if (!m) return null;
  const from = Number(m[2]), to = m[3] ? Number(m[3]) : from;
  return from >= 1 && to >= from ? { path: m[1], from, to } : null;
}

export const refLabel = (r) => `${r.path}:${r.from}${r.to > r.from ? '-' + r.to : ''}`;

// the text in pieces: { text } for plain text, { text, ref } for a reference
export function splitRefs(text) {
  const s = String(text ?? ''), out = [];
  let last = 0;
  for (const m of s.matchAll(IN_TEXT)) {
    const ref = parseRef(m[0]);
    if (!ref) continue;
    if (m.index > last) out.push({ text: s.slice(last, m.index) });
    out.push({ text: m[0], ref });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out;
}

export function findRefs(text) {
  const seen = new Set(), out = [];
  for (const { ref } of splitRefs(text)) {
    if (ref && !seen.has(refLabel(ref))) { seen.add(refLabel(ref)); out.push(ref); }
  }
  return out;
}
