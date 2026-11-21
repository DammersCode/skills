// a reference looks like src/session.ts:203 or src/session.ts:203-208
const REF = /^([\w@.\-/]+\.\w+):(\d+)(?:-(\d+))?$/;

export function parseRef(text) {
  const m = REF.exec(String(text ?? '').trim());
  if (!m) return null;
  const from = Number(m[2]), to = m[3] ? Number(m[3]) : from;
  return from >= 1 && to >= from ? { path: m[1], from, to } : null;
}

export function findRefs(text) {
  const seen = new Set(), out = [];
  for (const word of String(text ?? '').split(/[\s,;()[\]"'`]+/)) {
    const r = parseRef(word.replace(/[.:]+$/, ''));
    const key = r && `${r.path}:${r.from}-${r.to}`;
    if (r && !seen.has(key)) { seen.add(key); out.push(r); }
  }
  return out;
}

export const refLabel = (r) => `${r.path}:${r.from}${r.to > r.from ? '-' + r.to : ''}`;
