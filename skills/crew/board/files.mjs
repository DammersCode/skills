import fs from 'node:fs';
import path from 'node:path';

const MAX_LINES = 300;
const MAX_BYTES = 1_000_000;
const CONTEXT = 5;
// secrets never enter the conversation, also not through the board
const DENY = [
  /(^|\/)\.env(\.|$)/i, /\.(pem|key|p12|pfx|crt|cer)$/i, /(^|\/)id_(rsa|dsa|ecdsa|ed25519)/i, /credential/i, /secret/i, /\.token$/i,
  /(^|\/)\.(npmrc|netrc|pypirc|git-credentials)$/i, /(^|\/)\.git(\/|$)/i, /(^|\/)\.ssh(\/|$)/i, /(^|\/)\.aws(\/|$)/i, /(^|\/)\.config\/gh(\/|$)/i,
];
const fail = (status, message) => Object.assign(new Error(message), { status });
const denied = (p) => DENY.some((re) => re.test(p.replace(/\\/g, '/')));

// the lines from..to of a text file inside root, with a few lines of context
export function readLines(root, rel, from = 1, to = from) {
  if (typeof rel !== 'string' || !rel || rel.includes('\0') || path.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel)) throw fail(400, 'bad path');
  if (rel.includes(':') || rel.split(/[\\/]/).some((p) => p !== '.' && p !== '..' && /[. ]$/.test(p))) throw fail(400, 'bad path'); // a stream name or a trailing dot or space reaches another file on Windows
  const norm = rel.replace(/\\/g, '/');
  if (norm.split('/').includes('..')) throw fail(403, 'outside the repo');
  if (denied(norm)) throw fail(403, 'not allowed');
  // the native form is the canonical one: real case, long names instead of 8.3 short names
  const rootReal = fs.realpathSync.native(root);
  let real;
  try { real = fs.realpathSync.native(path.join(rootReal, norm)); } catch { throw fail(404, 'no such file'); }
  const inside = path.relative(rootReal, real);
  if (inside.startsWith('..') || path.isAbsolute(inside)) throw fail(403, 'outside the repo');
  if (denied(inside)) throw fail(403, 'not allowed');
  const stat = fs.statSync(real);
  if (!stat.isFile()) throw fail(400, 'not a file');
  if (stat.size > MAX_BYTES) throw fail(413, 'file too large');
  const buf = fs.readFileSync(real);
  if (buf.subarray(0, 8000).includes(0)) throw fail(415, 'binary file');
  const lines = buf.toString('utf8').split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) throw fail(400, 'bad line range');
  if (from > lines.length) throw fail(416, `the file has ${lines.length} lines`);
  const last = Math.min(to, from + MAX_LINES - 1, lines.length);
  const start = Math.max(1, from - CONTEXT), end = Math.min(lines.length, last + CONTEXT);
  return { path: norm, from, to: last, start, end, total: lines.length, lines: lines.slice(start - 1, end) };
}
