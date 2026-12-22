#!/usr/bin/env node
// Picks the improvement groups a change needs from the git diff, .crew/track.md and an optional .crew/improve.json.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const TRACK_KINDS = ['flake', 'unverified', 'owed', 'deferred', 'feature', 'edge-case'];
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const tryGit = (args, cwd) => { try { return git(args, cwd).trim(); } catch { return ''; } };

export function baseOf(cwd, given) {
  if (given) return given;
  const head = tryGit(['rev-parse', 'HEAD'], cwd);
  for (const main of ['main', 'master', 'origin/main', 'origin/master']) {
    const mb = tryGit(['merge-base', 'HEAD', main], cwd);
    if (mb && mb !== head) return mb;
  }
  return 'HEAD';
}

export function parseDiff(text, ignore) {
  const files = [];
  let file = null;
  let hunk = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('diff --git ')) {
      const name = line.slice(line.lastIndexOf(' b/') + 3);
      file = ignore.some((re) => re.test(name)) ? null : { name, added: [], removed: [], hunks: [] };
      hunk = null;
      if (file) files.push(file);
    } else if (!file) continue;
    else if (line.startsWith('@@')) file.hunks.push((hunk = { added: [], removed: [] }));
    else if (hunk && line.startsWith('+')) { file.added.push(line.slice(1)); hunk.added.push(line.slice(1)); }
    else if (hunk && line.startsWith('-')) { file.removed.push(line.slice(1)); hunk.removed.push(line.slice(1)); }
  }
  return files;
}

export function readTrack(cwd) {
  try {
    return fs.readFileSync(path.join(cwd, '.crew/track.md'), 'utf8').split('\n').filter((l) => l.trim()).map((l) => {
      const i = l.indexOf(':');
      return { kind: l.slice(0, i).trim(), text: l.slice(i + 1).trim() };
    });
  } catch { return []; }
}

const re = (s) => new RegExp(s, 'i');
const merge = (base, over) => {
  const out = { ...base, ...over, ignore: [...base.ignore, ...(over.ignore ?? [])], groups: base.groups.map((g) => ({ ...g })) };
  for (const [id, extra] of Object.entries(over.groups ?? {})) {
    let g = out.groups.find((x) => x.id === id);
    if (!g) out.groups.push((g = { id, title: extra.title ?? id }));
    for (const k of ['paths', 'added', 'tracks', 'unverified']) if (extra[k]) g[k] = [...(g[k] ?? []), ...extra[k]];
    for (const k of ['minCode', 'tests', 'title']) if (extra[k] !== undefined) g[k] = extra[k];
  }
  return out;
};

// Without cwd: the shipped config, with no repo overrides.
export function loadConfig(cwd) {
  const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'improve/groups.json'), 'utf8'));
  if (!cwd) return cfg;
  try { return merge(cfg, JSON.parse(fs.readFileSync(path.join(cwd, '.crew/improve.json'), 'utf8'))); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  return cfg;
}

// The diff of the working tree against ref, with the untracked files as added lines.
export function changedFiles(cwd, ref, cfg, diffArgs = []) {
  const files = parseDiff(git(['-c', 'core.quotepath=false', 'diff', '--unified=0', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/', ...diffArgs, ref], cwd), cfg.ignore.map(re));
  const known = new Set(files.map((f) => f.name));
  for (const name of tryGit(['-c', 'core.quotepath=false', 'ls-files', '--others', '--exclude-standard'], cwd).split('\n').filter(Boolean)) {
    if (known.has(name) || cfg.ignore.some((x) => re(x).test(name))) continue;
    try {
      const full = path.join(cwd, name);
      if (fs.statSync(full).size < 1 << 20) {
        const added = fs.readFileSync(full, 'utf8').split('\n');
        files.push({ name, added, removed: [], hunks: [{ added, removed: [] }] });
      }
    } catch { /* unreadable file: skip */ }
  }
  return files;
}

export function select({ cwd = process.cwd(), base, force = [] } = {}) {
  const cfg = loadConfig(cwd);
  const ref = baseOf(cwd, base);
  const files = changedFiles(cwd, ref, cfg);
  const isTest = (f) => re(cfg.test).test(f.name);
  const isCode = (f) => re(cfg.code).test(f.name) && !isTest(f);
  const codeLines = files.filter(isCode).reduce((n, f) => n + f.added.length, 0);
  const track = readTrack(cwd);
  const bad = track.find((t) => !TRACK_KINDS.includes(t.kind));
  if (bad) throw new Error(`track.md: unknown kind "${bad.kind}" (use ${TRACK_KINDS.join(', ')})`);
  const selected = [];
  const skipped = [];
  for (const g of cfg.groups) {
    const evidence = [];
    for (const p of g.paths ?? []) for (const f of files) {
      if (g.tests ? !isTest(f) : isTest(f)) continue;
      if (/\.mdx?$/.test(f.name) && !/md/.test(p)) continue;
      if (re(p).test(f.name)) evidence.push(`path ${f.name}`);
    }
    for (const a of g.added ?? []) for (const f of files) {
      if (g.tests ? !isTest(f) : isTest(f)) continue;
      f.added.forEach((l, i) => { if (re(a).test(l)) evidence.push(`${f.name}+${i + 1} ${l.trim().slice(0, 60)}`); });
    }
    if (g.minCode && codeLines >= g.minCode) evidence.push(`${codeLines} code lines added`);
    for (const t of track) {
      if ((g.tracks ?? []).includes(t.kind)) evidence.push(`track ${t.kind}: ${t.text.slice(0, 50)}`);
      if (t.kind === 'unverified' && (g.unverified ?? []).some((u) => re(u).test(t.text))) evidence.push(`track unverified: ${t.text.slice(0, 50)}`);
    }
    const forced = force.includes(g.id);
    if (forced && !evidence.length) evidence.push('forced');
    if (!evidence.length) { skipped.push(g.id); continue; }
    const full = forced || evidence.length >= cfg.fullAt || (codeLines >= cfg.bigDiff && evidence.length > 0);
    selected.push({ id: g.id, title: g.title, level: full ? 'full' : 'check', hits: evidence.length, evidence: evidence.slice(0, 3), rubric: path.join(HERE, 'improve/rubrics', `${g.id}.md`) });
  }
  const carry = track.filter((t) => ['owed', 'deferred', 'unverified'].includes(t.kind));
  return { base: ref, files: files.length, codeLines, selected, skipped, carry };
}

export function format(r) {
  const out = [`BASE ${r.base}: ${r.files} files, ${r.codeLines} code lines added`];
  for (const s of r.selected) out.push(`SELECT ${s.id} ${s.level} hits=${s.hits} | ${s.evidence.join(' | ')} | ${s.rubric}`);
  if (r.skipped.length) out.push(`SKIP ${r.skipped.join(' ')} (no trigger)`);
  for (const c of r.carry) out.push(`CARRY ${c.kind}: ${c.text}`);
  return out.join('\n');
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const val = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
  try {
    const r = select({ base: val('--base'), force: (val('--force') ?? '').split(',').filter(Boolean) });
    console.log(args.includes('--json') ? JSON.stringify(r) : format(r));
  } catch (e) { console.error(e.message); process.exit(1); }
}
