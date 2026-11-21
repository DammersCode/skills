#!/usr/bin/env node
// Small commands for .crew/state.md, so the pilot sends about 40 tokens instead of rewriting the whole file.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KEYS = ['TASK', 'STATE', 'SIDE', 'SKILLS', 'PLAN', 'OPEN', 'DECISIONS', 'NEXT', 'ASK', 'VERIFY'];
const FILE = '.crew/state.md';
const MAX_LINES = 40;
const MAX_CONSULTS = 5;
const limitOf = (lines) => {
  const hit = lines.map((l) => /^STATE:.*\bconsult limit (\d|none)\b/.exec(l)).find(Boolean);
  if (hit?.[1] === 'none') return Infinity;
  return hit ? Math.min(Math.max(Number(hit[1]), 1), MAX_CONSULTS) : MAX_CONSULTS;
};
const CONSULT_LINE = /^OPEN: G[1-4] \d+\/(?:\d+|none):/;
const LIMIT_PARTS = [/(?:^|[-:,;] )mode [123]\b/, /\bconsult limit (?:\d+|none)\b/, /\bmax steps \d+\b/, /\bmax rounds \d+\b/];
const fail = (m) => { throw new Error(m); };

const read = () => {
  try { return fs.readFileSync(FILE, 'utf8').split('\n').filter((l) => l.trim()); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
};
const keyOf = (line) => KEYS.find((k) => line.startsWith(k + ':'));

function write(lines) {
  if (lines.length > MAX_LINES) fail(`state.md would have ${lines.length} lines (max ${MAX_LINES}): move detail to a file in .crew/ and leave a pointer`);
  const order = (l) => { const i = KEYS.indexOf(keyOf(l)); return i < 0 ? KEYS.length : i; };
  const sorted = lines.map((l, i) => [l, i]).sort((a, b) => order(a[0]) - order(b[0]) || a[1] - b[1]).map((x) => x[0]);
  fs.mkdirSync('.crew', { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, sorted.join('\n') + '\n');
  fs.renameSync(tmp, FILE);
}

function checkKey(key) {
  if (!KEYS.includes(key)) fail('key must be one of ' + KEYS.join(' '));
}
function checkText(text) {
  if (!text || !text.trim()) fail('text is empty');
  if (/[\r\n]/.test(text)) fail('one line per entry: put detail in a file in .crew/ and name it here');
}

export function run([cmd, a, ...rest]) {
  const b = rest.length ? rest.join(' ') : undefined;
  const lines = read();
  if (cmd === 'show') return (a ? (checkKey(a), lines.filter((l) => keyOf(l) === a)) : lines).join('\n');
  if (cmd === 'lines') return `${lines.length}/${MAX_LINES}`;
  if (cmd === 'set') {
    checkKey(a); checkText(b);
    let text = b;
    if (a === 'STATE') {
      const set = /\bconsult limit (\d+|none)/.exec(b);
      if (set && set[1] !== 'none' && (Number(set[1]) < 1 || Number(set[1]) > MAX_CONSULTS)) fail(`consult limit must be 1-${MAX_CONSULTS} or none`);
      const old = lines.filter((l) => keyOf(l) === 'STATE').join(' ');
      for (const re of LIMIT_PARTS) { const part = re.exec(old); if (part && !re.test(b)) text += `, ${part[0].replace(/^[-:,;] /, '')}`; }
    }
    write([...lines.filter((l) => keyOf(l) !== a || (a === 'OPEN' && CONSULT_LINE.test(l))), `${a}: ${text}`]);
    return `${a} set`;
  }
  if (cmd === 'add') {
    checkKey(a); checkText(b);
    write([...lines, `${a}: ${b}`]);
    return `${a} added`;
  }
  if (cmd === 'rm') {
    checkKey(a); checkText(b);
    if (a === 'STATE') fail('use set STATE to change the STATE line');
    const keep = lines.filter((l) => !(keyOf(l) === a && l.includes(b) && !(a === 'OPEN' && CONSULT_LINE.test(l))));
    if (keep.length === lines.length) fail(`no ${a} line contains "${b}"`);
    write(keep);
    return `${a}: removed ${lines.length - keep.length}`;
  }
  if (cmd === 'consult') {
    checkKey('OPEN'); checkText(b);
    if (!/^G[1-4]$/.test(a || '')) fail('gate must be G1, G2, G3 or G4');
    const n = lines.filter((l) => /^OPEN: G[1-4] \d+\/(?:\d+|none):/.test(l)).length;
    const limit = limitOf(lines), shown = limit === Infinity ? 'none' : limit;
    if (n >= limit) fail(`consult cap: ${limit} of ${limit} used, no further consult`);
    write([...lines, `OPEN: ${a} ${n + 1}/${shown}: ${b}`]);
    return `${a} ${n + 1}/${shown}`;
  }
  if (cmd === 'done') {
    if (!lines.length) fail('no state to archive');
    fs.mkdirSync('.crew/rounds', { recursive: true });
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
    const target = `.crew/rounds/state-${stamp}.md`;
    if (fs.existsSync(target)) fail(`archive exists: ${target}`);
    fs.renameSync(FILE, target);
    const skills = lines.filter((l) => keyOf(l) === 'SKILLS');
    if (skills.length) write(skills);
    return `archived to ${target}`;
  }
  return fail('usage: set|add|rm <KEY> <text>, consult <G1-G4> <answer>, show [KEY], lines, done');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try { console.log(run(process.argv.slice(2))); } catch (e) { console.error(e.message); process.exit(1); }
}
