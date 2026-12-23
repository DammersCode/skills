#!/usr/bin/env node
// Finds changes that make the repo's own checks weaker: suppressions, skipped or removed tests, empty catch blocks, stubs, looser config.
// shortcut: reads diff lines with patterns, not syntax trees, so it misses a catch block that was only emptied; use the repo's linter for that.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { baseOf, changedFiles, loadConfig } from './improve-select.mjs';

const ALLOW_FILE = '.crew/guard-allow.json';
const JS = /\.([mc]?[jt]sx?|vue|svelte|astro)$/;
const PY = /\.pyi?$/;
const CS = /\.(cs|razor|cshtml)$/;
const JVM = /\.(java|kts?|scala|groovy)$/;
const GO = /\.go$/;
const RS = /\.rs$/;
const RB = /\.rb$/;
const PHP = /\.php$/;
const SWIFT = /\.swift$/;
const TEST_FILE = /\.(test|spec|test-d)\.|_test\.|(^|\/)(tests?|specs?|__tests__)\/|(^|\/)test_[^/]*\.py$|Tests?\.(cs|java|kt|php|swift)$/;
const CI_FILE = /(^|\/)\.(github|gitea|forgejo)\/workflows\/|(^|\/)(\.gitlab-ci|azure-pipelines|bitbucket-pipelines)\.ya?ml$/;
const COVERAGE_FILE = /(^|\/)(package\.json|pyproject\.toml|setup\.cfg|tox\.ini|\.coveragerc|\.nycrc[^/]*|\.simplecov|(vitest|vite|jest)[^/]*\.config\.[^/]+|[^/]+\.(csproj|runsettings)|Directory\.Build\.props)$/;

// one line of added code each: rule, files, pattern, and optionally files to leave out
const LINE_RULES = [
  ['suppress', JS, /@ts-(ignore|nocheck)\b|(eslint|oxlint|biome|tslint)[-:](disable|ignore)|\b(istanbul|c8|v8) ignore\b/],
  ['suppress', JS, /@ts-expect-error\b/, TEST_FILE],
  ['suppress', PY, /#\s*(noqa|type:\s*ignore|pyright:\s*ignore|mypy:\s*ignore|pylint:\s*disable|pragma:\s*no cover)/],
  ['suppress', CS, /#pragma warning disable|\bSuppressMessage\(|#nullable disable|\[ExcludeFromCodeCoverage/],
  ['suppress', JVM, /@Suppress(Warnings|Lint)?\(/],
  ['suppress', GO, /\/\/\s*nolint/],
  ['suppress', RS, /#!?\[allow\(/],
  ['suppress', RB, /rubocop:\s*disable/],
  ['suppress', PHP, /@phpstan-ignore|@psalm-suppress|phpcs:(ignore|disable)/],
  ['suppress', SWIFT, /swiftlint:disable/],
  ['skip-test', JS, /\b(describe|it|test|suite|bench)(\.\w+)*\.(skip|only|todo|fixme|fails)\b|^\s*(xit|xtest|xdescribe|fit|fdescribe)\(/],
  ['skip-test', PY, /@(pytest\.mark|unittest)\.(skip|xfail|expectedFailure)|\bpytest\.(skip|xfail)\(/],
  ['skip-test', CS, /\bSkip\s*=\s*"|\[Ignore\b|\bAssert\.(Ignore|Inconclusive)\(/],
  ['skip-test', JVM, /@(Disabled|Ignore)\b/],
  ['skip-test', GO, /\bt\.Skip/],
  ['skip-test', RS, /#\[ignore/],
  ['skip-test', RB, /^\s*(xit|xdescribe|xcontext|skip|pending)\b/],
  ['skip-test', PHP, /markTest(Skipped|Incomplete)\(/],
  ['skip-test', SWIFT, /\bXCTSkip\b/],
  ['stub', JS, /throw new Error\(\s*['"`][^'"`]*not (yet )?implemented/i],
  ['stub', PY, /raise NotImplementedError/],
  ['stub', CS, /new NotImplementedException\(/],
  ['stub', JVM, /\bTODO\(|UnsupportedOperationException\(\s*"[^"]*not (yet )?implemented/i],
  ['stub', RS, /\b(todo|unimplemented)!\(/],
  ['config', /(^|\/)[tj]sconfig[^/]*\.json$/, /"(strict\w*|no(?!Emit)[A-Z]\w+|useUnknownInCatchVariables|exactOptionalPropertyTypes)"\s*:\s*false|"skipLibCheck"\s*:\s*true/],
  ['config', /(^|\/)(\.?eslint|\.oxlintrc|biome)[^/]*$/, /['"][\w@/.-]+['"]\s*:\s*\[?\s*(['"]off['"]|0\b)/],
  ['config', /\.(csproj|props|targets)$/, /<NoWarn>|<TreatWarningsAsErrors>\s*false|<Nullable>\s*disable/i],
  ['config', /(^|\/)(\.editorconfig|[^/]*\.globalconfig)$/, /severity\s*=\s*(none|silent)/],
  ['config', CI_FILE, /continue-on-error:\s*true|allow_failure:\s*true|\|\|\s*(true|:|exit 0)\s*$/],
];
const EMPTY_CATCH = [
  [JS, /\bcatch\s*(\([^)]*\))?\s*\{\s*\}/g],
  [/\.(cs|razor|java|kts?|scala|groovy|php|swift)$/, /\bcatch\s*(\([^)]*\))?\s*(when\s*\([^)]*\)\s*)?\{\s*\}/g],
  [PY, /^[ \t]*except[^\n]*:\s*(pass|\.\.\.)[ \t]*$/gm],
];
const TEST_CASES = [
  [JS, /^\s*(it|test)(\.\w+)*\s*[(`]/],
  [PY, /^\s*(async\s+)?def test_/],
  [CS, /^\s*\[(Fact|Theory|Test|TestMethod|TestCase|DataTestMethod)\b/],
  [JVM, /^\s*@(Test|ParameterizedTest|RepeatedTest)\b/],
  [GO, /^func (Test|Fuzz)\w*\(/],
  [RS, /^\s*#\[(\w+::)*test\]/],
  [RB, /^\s*(it|specify|test)\b.*\bdo\b|^\s*def test_/],
  [PHP, /^\s*(public\s+)?function test|^\s*#\[Test\]/],
  [SWIFT, /^\s*func test\w*\(|^\s*@Test\b/],
];
const THRESHOLD = /\b(lines|branches|functions|statements|fail[-_]under|minimum_coverage|Threshold)\b["']?\s*[:=>\s]\s*["']?(\d+(?:\.\d+)?)/;
const HINT = {
  suppress: 'fix the cause and delete the suppression',
  'skip-test': 'make the test run again',
  'empty-catch': 'handle the error, or say in the block why it is safe to ignore',
  stub: 'implement it, or remove it',
  config: 'restore the stricter setting',
  'fewer-tests': 'restore the tests',
};

// In these languages the test runner finds a test by its file name, so a renamed file can drop out of the run.
const NAMED_TESTS = [JS, PY, GO];
const RUNNER_NAME = /\.(test|spec|test-d)\.[^/]+$|(^|\/)__tests__\/|(^|\/)test_[^/]*\.py$|_test\.(py|go|[mc]?[jt]sx?)$/;
// 2: the runner finds the file by name, 1: only its folder says test, 0: neither
const testRank = (name) => !NAMED_TESTS.some((l) => l.test(name)) || RUNNER_NAME.test(name) ? 2 : TEST_FILE.test(name) ? 1 : 0;

const count = (list) => list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());

// Text that a move took out in one place and put back in another does not count.
function withoutMoves(files) {
  const added = count(files.flatMap((f) => f.added.map((l) => l.trim())));
  const removed = count(files.flatMap((f) => f.removed.map((l) => l.trim())));
  const keep = (lines, other) => lines.filter((l) => { const t = l.trim(); const n = other.get(t) ?? 0; if (n) other.set(t, n - 1); return !n; });
  return files.map((f) => ({ ...f, added: keep(f.added, removed), removed: keep(f.removed, added) }));
}

const ATTRIBUTE = /^\s*(@|\[|#\[)/;
// Test cases by name; an attribute such as [Fact] takes the name from the next code line.
function testCases(f) {
  const isCase = TEST_CASES.find(([where]) => where.test(f.name))?.[1];
  const of = (side) => !isCase ? [] : f.hunks.flatMap((h) => h[side].flatMap((l, i) => {
    if (!isCase.test(l)) return [];
    return [(ATTRIBUTE.test(l) ? `${l.trim()} ${h[side].slice(i + 1).find((x) => x.trim() && !ATTRIBUTE.test(x))?.trim() ?? ''}` : l).trim()];
  }));
  return { name: f.name, added: of('added'), removed: of('removed') };
}

// A moved test counts as kept only if the new file is at least as sure to run as the old one.
function withoutMovedTests(files) {
  const added = files.flatMap((f) => f.added.map((text) => ({ text, rank: testRank(f.name), file: f, used: false })));
  const left = files.map((f) => ({ ...f, removed: f.removed.filter((text) => {
    const match = added.find((a) => !a.used && a.text === text && a.rank >= testRank(f.name));
    if (match) match.used = true;
    return !match;
  }) }));
  return left.map((f, i) => ({ ...f, added: added.filter((a) => a.file === files[i] && !a.used) }));
}

// baseText(file) is the old content: an approval must not cover a second, later copy of the same line.
export function findWeakened(files, baseText = () => '') {
  const flat = (t) => t.trim().replace(/\s+/g, ' ');
  const found = [];
  const hit = (rule, file, text) => found.push({ rule, file, text: flat(text) });
  for (const f of withoutMoves(files)) {
    for (const [rule, where, what, except] of LINE_RULES) {
      if (where.test(f.name) && !except?.test(f.name)) for (const l of f.added) if (what.test(l)) hit(rule, f.name, l);
    }
    for (const [where, what] of EMPTY_CATCH) {
      if (!where.test(f.name)) continue;
      const before = count(f.hunks.flatMap((h) => h.removed.join('\n').match(what) ?? []));
      for (const m of f.hunks.flatMap((h) => h.added.join('\n').match(what) ?? [])) {
        const n = before.get(m) ?? 0;
        if (n) before.set(m, n - 1); else hit('empty-catch', f.name, m);
      }
    }
    if (COVERAGE_FILE.test(f.name)) {
      const old = new Map(f.removed.flatMap((l) => { const m = THRESHOLD.exec(l); return m ? [[m[1], Number(m[2])]] : []; }));
      for (const l of f.added) { const m = THRESHOLD.exec(l); if (m && old.get(m[1]) > Number(m[2])) hit('config', f.name, `${m[1]} ${old.get(m[1])} -> ${m[2]}`); }
    }
  }
  for (const f of withoutMovedTests(files.map(testCases))) {
    const fewer = f.removed.length - f.added.length;
    if (fewer > 0) hit('fewer-tests', f.name, `${fewer} fewer: ${f.removed.join(' ; ')}`);
  }
  const seen = new Map();
  return found.map((x) => {
    const key = `${x.rule}|${x.file}|${x.text}`;
    const n = (seen.get(key) ?? flat(baseText(x.file)).split(x.text).length - 1) + 1;
    seen.set(key, n);
    return { id: crypto.createHash('sha256').update(`${key}|${n}`).digest('hex').slice(0, 8), ...x, text: x.text.slice(0, 160) };
  });
}

const readAllowed = (cwd) => {
  try { return JSON.parse(fs.readFileSync(path.join(cwd, ALLOW_FILE), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw new Error(`${ALLOW_FILE}: ${e.message}`); }
};

export function guard({ cwd = process.cwd(), base } = {}) {
  const ref = baseOf(cwd, base);
  const allowed = readAllowed(cwd);
  const baseText = (file) => { try { return execFileSync('git', ['show', `${ref}:${file}`], { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
  const repoIgnore = loadConfig(cwd).ignore.map((p) => new RegExp(p, 'i'));
  const files = changedFiles(cwd, ref, loadConfig(), ['--no-renames']);
  const isIgnored = (f) => repoIgnore.some((p) => p.test(f.name));
  const ignored = findWeakened(files.filter(isIgnored), baseText);
  const all = findWeakened(files.filter((f) => !isIgnored(f)), baseText);
  return {
    base: ref,
    ignored,
    open: all.filter((x) => !Object.hasOwn(allowed, x.id)),
    allowed: all.filter((x) => Object.hasOwn(allowed, x.id)).map((x) => ({ ...x, reason: allowed[x.id].reason })),
  };
}

export function allow({ cwd = process.cwd(), base, id, reason }) {
  if (!reason?.trim()) throw new Error('allow needs a reason: allow <id> "<reason>"');
  const item = guard({ cwd, base }).open.find((x) => x.id === id);
  if (!item) throw new Error(`no open finding with id ${id}`);
  const all = { ...readAllowed(cwd), [id]: { rule: item.rule, file: item.file, text: item.text, reason: reason.trim() } };
  fs.mkdirSync(path.join(cwd, '.crew'), { recursive: true });
  fs.writeFileSync(path.join(cwd, ALLOW_FILE), JSON.stringify(all, null, 2) + '\n');
  return `allowed ${id} ${item.rule} ${item.file}`;
}

export function format(r) {
  return [
    `GUARD base ${r.base}: ${r.open.length} open, ${r.allowed.length} allowed, ${r.ignored.length} ignored`,
    ...r.open.map((x) => `OPEN ${x.id} ${x.rule} ${x.file} | ${x.text} | ${HINT[x.rule]}`),
    ...r.allowed.map((x) => `ALLOWED ${x.id} ${x.rule} ${x.file} | ${x.reason}`),
    ...r.ignored.map((x) => `IGNORED ${x.id} ${x.rule} ${x.file} | by ignore in .crew/improve.json`),
  ].join('\n');
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const i = args.indexOf('--base');
  const base = i >= 0 ? args.splice(i, 2)[1] : undefined;
  try {
    if (args[0] === 'allow') console.log(allow({ base, id: args[1], reason: args.slice(2).join(' ') }));
    else if (args.length) throw new Error('usage: guard.mjs [--base <ref>] | allow <id> "<reason>" [--base <ref>]');
    else {
      const r = guard({ base });
      console.log(format(r));
      process.exitCode = r.open.length ? 1 : 0;
    }
  } catch (e) { console.error(e.message); process.exitCode = 2; }
}
