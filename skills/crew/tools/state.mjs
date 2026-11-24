#!/usr/bin/env node
// Small commands for .crew/state.md, so the pilot sends about 40 tokens instead of rewriting the whole file.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRACK_KINDS } from './improve-select.mjs';

export const KEYS = ['TASK', 'STATE', 'SIDE', 'SKILLS', 'PLAN', 'OPEN', 'DECISIONS', 'NEXT', 'ASK', 'VERIFY'];
const FILE = '.crew/state.md';
const MAX_LINES = 40;
const TRACK_FILE = '.crew/track.md';
const TRACK_MAX = 60;
const CONSULT_LINE = /^OPEN: G[1-4] \d+(?:\/(?:\d+|none))?:/;
const LIMIT_PARTS = [/(?:^|[-:,;] )mode [123]\b/, /\bmax steps \d+\b/, /\bmax rounds \d+\b/];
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

function track(sub, rest) {
  let lines = [];
  try { lines = fs.readFileSync(TRACK_FILE, 'utf8').split('\n').filter((l) => l.trim()); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (sub === 'show') return lines.join('\n');
  const [kind, ...words] = rest;
  const text = words.join(' ');
  if (sub === 'add') {
    if (!TRACK_KINDS.includes(kind)) fail('track kind must be one of ' + TRACK_KINDS.join(' '));
    checkText(text);
    if (lines.length >= TRACK_MAX) fail(`track.md has ${TRACK_MAX} lines: settle or remove old entries`);
    lines.push(`${kind}: ${text}`);
  } else if (sub === 'rm') {
    checkText(kind);
    lines = lines.filter((l) => !l.includes([kind, ...words].join(' ')));
  } else fail('track: use add <kind> <text>, rm <text> or show');
  fs.mkdirSync('.crew', { recursive: true });
  fs.writeFileSync(TRACK_FILE, lines.join('\n') + (lines.length ? '\n' : ''));
  return `track ${lines.length} lines`;
}

export function run([cmd, a, ...rest]) {
  if (cmd === 'track') return track(a, rest);
  const b = rest.length ? rest.join(' ') : undefined;
  const lines = read();
  if (cmd === 'show') return (a ? (checkKey(a), lines.filter((l) => keyOf(l) === a)) : lines).join('\n');
  if (cmd === 'lines') return `${lines.length}/${MAX_LINES}`;
  if (cmd === 'set') {
    checkKey(a); checkText(b);
    let text = b;
    if (a === 'STATE') {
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
    const n = lines.filter((l) => CONSULT_LINE.test(l)).length;
    write([...lines, `OPEN: ${a} ${n + 1}: ${b}`]);
    return `${a} ${n + 1}`;
  }
  if (cmd === 'done') {
    if (!lines.length) fail('no state to archive');
    fs.mkdirSync('.crew/rounds', { recursive: true });
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
    const target = `.crew/rounds/state-${stamp}.md`;
    if (fs.existsSync(target)) fail(`archive exists: ${target}`);
    fs.renameSync(FILE, target);
    if (fs.existsSync(TRACK_FILE)) fs.renameSync(TRACK_FILE, target.replace('state-', 'track-'));
    const skills = lines.filter((l) => keyOf(l) === 'SKILLS');
    if (skills.length) write(skills);
    return `archived to ${target}`;
  }
  return fail('usage: set|add|rm <KEY> <text>, consult <G1-G4> <answer>, show [KEY], lines, done, track add <kind> <text>|rm <text>|show');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try { console.log(run(process.argv.slice(2))); } catch (e) { console.error(e.message); process.exit(1); }
}
