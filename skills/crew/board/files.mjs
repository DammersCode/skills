import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MAX_LINES = 300;
const MAX_BYTES = 1_000_000;
const CONTEXT = 5;
// secrets never enter the conversation, also not through the board
const DENY = [
  /(^|\/)\.env(\.|$)/i, /\.(pem|key|p12|pfx|crt|cer)$/i, /(^|\/)id_(rsa|dsa|ecdsa|ed25519)/i, /credential/i, /secret/i, /\.token$/i,
  /(^|\/)\.(npmrc|netrc|pypirc|git-credentials)$/i, /(^|\/)\.git(\/|$)/i, /(^|\/)\.ssh(\/|$)/i, /(^|\/)\.aws(\/|$)/i, /(^|\/)\.config\/gh(\/|$)/i,
];
const SKIP_DIRS = new Set(['.git', 'node_modules', '.crew']);
const MAX_SCAN = 20000;

// a reference without a folder (session.test.ts:44) names a file somewhere in the repo: look for it, symlinked folders are not followed
function findByName(rootReal, name) {
  const found = [], todo = [''];
  let seen = 0;
  while (todo.length && seen < MAX_SCAN && found.length < 6) {
    const rel = todo.shift();
    let entries;
    try { entries = fs.readdirSync(path.join(rootReal, rel), { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      seen++;
      const child = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory() && !SKIP_DIRS.has(e.name)) todo.push(child);
      else if (e.isFile() && e.name === name) found.push(child);
    }
  }
  return found;
}

// the file as git has it in ref (the state before the work that is not committed); no shell, the ref cannot start with a dash
function gitShow(cwd, rel, ref) {
  if (!/^\w[\w./~^-]*$/.test(ref) || ref.includes('..')) throw fail(400, 'bad base');
  try {
    // git runs from outside the repo (Windows looks for a program in the working folder first, and a repo may hold a git.exe); -C points it at the repo
    return execFileSync('git', ['-C', cwd, 'show', `${ref}:./${rel.replace(/\\/g, '/')}`], { cwd: os.tmpdir(), maxBuffer: MAX_BYTES + 1, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (e) {
    if (e.code === 'ENOBUFS' || /maxBuffer/.test(String(e.message))) throw fail(413, 'file too large');
    throw fail(404, `no earlier version in ${ref} (a new file, or no git history)`);
  }
}

const fail = (status, message) => Object.assign(new Error(message), { status });
const denied = (p) => DENY.some((re) => re.test(p.replace(/\\/g, '/')));

// the lines from..to of a text file inside root, with a few lines of context
export function readLines(root, rel, from = 1, to = from, source = 'now', ref = 'HEAD') {
  if (typeof rel !== 'string' || !rel || rel.includes('\0') || path.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel)) throw fail(400, 'bad path');
  if (rel.includes(':') || rel.split(/[\\/]/).some((p) => p !== '.' && p !== '..' && /[. ]$/.test(p))) throw fail(400, 'bad path'); // a stream name or a trailing dot or space reaches another file on Windows
  const norm = rel.replace(/\\/g, '/');
  if (norm.split('/').includes('..')) throw fail(403, 'outside the repo');
  if (denied(norm)) throw fail(403, 'not allowed');
  // the native form is the canonical one: real case, long names instead of 8.3 short names
  const rootReal = fs.realpathSync.native(root);
  let real;
  try { real = fs.realpathSync.native(path.join(rootReal, norm)); } catch {
    if (norm.includes('/')) throw fail(404, 'no such file');
    const found = findByName(rootReal, norm);
    if (found.length === 1) return readLines(root, found[0], from, to, source, ref);
    if (found.length > 1) throw fail(409, `several files named ${norm}: ${found.slice(0, 5).join(', ')}`);
    throw fail(404, 'no such file');
  }
  const inside = path.relative(rootReal, real);
  if (inside.startsWith('..') || path.isAbsolute(inside)) throw fail(403, 'outside the repo');
  if (denied(inside)) throw fail(403, 'not allowed');
  const stat = fs.statSync(real);
  if (!stat.isFile()) throw fail(400, 'not a file');
  if (stat.size > MAX_BYTES) throw fail(413, 'file too large');
  const buf = source === 'before' ? gitShow(rootReal, inside, ref) : fs.readFileSync(real);
  if (buf.subarray(0, 8000).includes(0)) throw fail(415, 'binary file');
  const lines = buf.toString('utf8').split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) throw fail(400, 'bad line range');
  if (from > lines.length) throw fail(416, source === 'before' ? `these lines are new: the earlier version has only ${lines.length} lines` : `the file has ${lines.length} lines`);
  const last = Math.min(to, from + MAX_LINES - 1, lines.length);
  const start = Math.max(1, from - CONTEXT), end = Math.min(lines.length, last + CONTEXT);
  return { path: norm, from, to: last, start, end, total: lines.length, lines: lines.slice(start - 1, end), source, ...(source === 'before' ? { ref } : {}) };
}
