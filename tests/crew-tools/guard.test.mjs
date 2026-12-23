import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { allow, format, guard } from '../../skills/crew/tools/guard.mjs';

const CLI = fileURLToPath(new URL('../../skills/crew/tools/guard.mjs', import.meta.url));
let dir;
const git = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'pipe' });
const put = (name, text) => { fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true }); fs.writeFileSync(path.join(dir, name), text); };
const commit = () => { git('add', '-A'); git('commit', '-qm', 'x'); git('tag', '-f', 'base'); };
const open = () => guard({ cwd: dir, base: 'base' }).open.map((x) => `${x.rule} ${x.file}`);
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8' });

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-guard-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'a@b.c');
  git('config', 'user.name', 'tester');
  git('config', 'core.autocrlf', 'false');
  put('README.md', 'hello\n');
  commit();
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('guard finds weakened checks', () => {
  it.each([
    ['suppress', 'src/a.ts', '// @ts-ignore\n'],
    ['suppress', 'src/a.ts', '/* eslint-disable no-console */\n'],
    ['suppress', 'app/a.py', 'x = f()  # type: ignore[arg]\n'],
    ['suppress', 'src/A.cs', '#pragma warning disable CS8602\n'],
    ['suppress', 'src/A.java', '@SuppressWarnings("unchecked")\n'],
    ['suppress', 'a.go', 'x() //nolint:errcheck\n'],
    ['suppress', 'src/a.rs', '#[allow(dead_code)]\n'],
    ['skip-test', 'src/a.test.ts', 'it.skip("x", () => {});\n'],
    ['skip-test', 'src/a.test.ts', 'describe.only("x", () => {});\n'],
    ['skip-test', 'tests/test_a.py', '@pytest.mark.skip\n'],
    ['skip-test', 'tests/ATests.cs', '[Fact(Skip = "later")]\n'],
    ['skip-test', 'a_test.go', '\tt.Skip("later")\n'],
    ['empty-catch', 'src/a.ts', 'try { f(); } catch {}\n'],
    ['empty-catch', 'src/a.ts', 'try {\n  f();\n} catch (e) {\n}\n'],
    ['empty-catch', 'src/A.cs', 'try { F(); }\ncatch (Exception)\n{\n}\n'],
    ['empty-catch', 'app/a.py', 'try:\n    f()\nexcept Exception:\n    pass\n'],
    ['stub', 'src/a.ts', 'throw new Error("Not implemented");\n'],
    ['stub', 'src/A.cs', 'throw new NotImplementedException();\n'],
    ['config', 'tsconfig.json', '{ "compilerOptions": { "strict": false } }\n'],
    ['config', 'App.csproj', '<NoWarn>CS1591</NoWarn>\n'],
    ['config', '.github/workflows/ci.yml', '      - run: npm test || true\n'],
  ])('%s in %s', (rule, file, text) => {
    put(file, text);
    expect(open()).toEqual([`${rule} ${file}`]);
  });

  it.each([
    ['src/a.ts', 'try { f(); } catch { /* no file yet */ }\n'],
    ['src/a.ts', 'items.filter((x) => x.skip);\n'],
    ['src/types.test-d.ts', '// @ts-expect-error wrong type\n'],
    ['tsconfig.json', '{ "compilerOptions": { "strict": true, "noEmit": false } }\n'],
    ['docs/a.md', 'Never use `// @ts-ignore`.\n'],
    ['package-lock.json', '"// @ts-ignore"\n'],
  ])('stays silent for %s: %s', (file, text) => {
    put(file, text);
    expect(open()).toEqual([]);
  });

  it('ignores suppressions that were there before, and ones that only moved', () => {
    put('src/a.ts', '// @ts-ignore\nold();\n');
    commit();
    put('src/a.ts', '// @ts-ignore\nold();\nnext();\n');
    expect(open()).toEqual([]);
    put('src/a.ts', 'next();\n');
    put('src/b.ts', '// @ts-ignore\nold();\n');
    expect(open()).toEqual([]);
  });

  it('reports a removed test, not a renamed or a moved one', () => {
    put('a.test.ts', "it('one', () => {});\nit('two', () => {});\n");
    commit();
    put('a.test.ts', "it('one', () => {});\nit('two, renamed', () => {});\n");
    expect(open()).toEqual([]);
    put('a.test.ts', "it('one', () => {});\n");
    expect(open()).toEqual(['fewer-tests a.test.ts']);
    put('b.test.ts', "it('two', () => {});\n");
    expect(open()).toEqual([]);
  });

  it('reports a deleted C# test file, also when another file gets new tests', () => {
    put('OldTests.cs', '[Fact]\npublic void Old() { }\n');
    commit();
    fs.rmSync(path.join(dir, 'OldTests.cs'));
    put('NewTests.cs', '[Fact]\npublic void New() { }\n');
    expect(open()).toEqual(['fewer-tests OldTests.cs']);
  });

  it('reports a lower coverage limit, not a higher one', () => {
    put('vitest.config.ts', 'thresholds: {\n  lines: 80,\n}\n');
    commit();
    put('vitest.config.ts', 'thresholds: {\n  lines: 90,\n}\n');
    expect(open()).toEqual([]);
    put('vitest.config.ts', 'thresholds: {\n  lines: 60,\n}\n');
    expect(open()).toEqual(['config vitest.config.ts']);
  });

  it('reads removed lines that start with two dashes', () => {
    put('a.test.ts', "--x;\nit('one', () => {});\n");
    commit();
    put('a.test.ts', '');
    expect(open()).toEqual(['fewer-tests a.test.ts']);
  });
});

describe('no quiet way around the guard', () => {
  it('reports tests that leave the run through a rename', () => {
    put('a.test.ts', "it('one', () => {});\nit('two', () => {});\n");
    commit();
    git('mv', 'a.test.ts', 'a.ts');
    expect(open()).toEqual(['fewer-tests a.test.ts']);
    git('mv', 'a.ts', 'a.test.ts.bak');
    expect(open()).toEqual(['fewer-tests a.test.ts']);
    git('mv', 'a.test.ts.bak', 'b.test.ts');
    expect(open()).toEqual([]);
  });

  it('reports a rename inside tests/ that drops the test name, and a move to an ignored folder', () => {
    put('.crew/improve.json', '{ "ignore": ["^fixtures/"] }');
    put('tests/a.test.ts', "it('one', () => {});\n");
    put('fixtures/keep.md', 'x\n');
    commit();
    git('mv', 'tests/a.test.ts', 'tests/a.ts');
    expect(open()).toEqual(['fewer-tests tests/a.test.ts']);
    git('mv', 'tests/a.ts', 'fixtures/a.test.ts');
    expect(open()).toEqual(['fewer-tests tests/a.test.ts']);
  });

  it.each([
    ['test/a.js', 'src/a.js', true],
    ['foo_test.js', 'foo.js', true],
    ['src/a.js', 'test/a.js', false],
    ['tests/a.ts', 'tests/a.test.ts', false],
    ['test/a.js', 'test/sub/a.js', false],
  ])('move of a test from %s to %s is reported: %s', (from, to, reported) => {
    put(from, "it('one', () => {});\n");
    commit();
    put(to, "it('one', () => {});\n");
    fs.rmSync(path.join(dir, from));
    expect(open()).toEqual(reported ? [`fewer-tests ${from}`] : []);
  });

  it('shows findings in files that the repo ignores', () => {
    put('.crew/improve.json', '{ "ignore": ["^fixtures/"] }');
    put('fixtures/a.ts', '// @ts-ignore\n');
    expect(open()).toEqual([]);
    expect(format(guard({ cwd: dir, base: 'base' }))).toMatch(/IGNORED \w+ suppress fixtures\/a\.ts/);
  });

  it('does not reuse an approval for a later copy of the same line', () => {
    put('src/a.ts', '// @ts-ignore\na();\n');
    allow({ cwd: dir, base: 'base', id: guard({ cwd: dir, base: 'base' }).open[0].id, reason: 'known' });
    expect(open()).toEqual([]);
    commit();
    put('src/a.ts', '// @ts-ignore\na();\n// @ts-ignore\nb();\n');
    expect(open()).toEqual(['suppress src/a.ts']);
  });
});

describe('allow', () => {
  it('accepts one finding with a reason and still reports it', () => {
    put('src/a.ts', '// @ts-ignore\na();\n// @ts-ignore\nb();\n');
    const [first] = guard({ cwd: dir, base: 'base' }).open;
    expect(() => allow({ cwd: dir, base: 'base', id: first.id, reason: ' ' })).toThrow('reason');
    expect(() => allow({ cwd: dir, base: 'base', id: 'nope', reason: 'x' })).toThrow('no open finding');
    allow({ cwd: dir, base: 'base', id: first.id, reason: 'library types are wrong' });
    const r = guard({ cwd: dir, base: 'base' });
    expect(r.open).toHaveLength(1);
    expect(format(r)).toContain('library types are wrong');
  });

  it('exits 1 on an open finding, 0 after allow, and 2 on wrong use', () => {
    put('src/a.ts', '// @ts-ignore\n');
    const first = cli('--base', 'base');
    expect(first.status).toBe(1);
    const id = /OPEN (\w+)/.exec(first.stdout)[1];
    expect(cli('allow', id, 'known', 'issue', '--base', 'base').status).toBe(0);
    expect(cli('--base', 'base').status).toBe(0);
    expect(cli('--bas', 'base').status).toBe(2);
    expect(cli('--base', 'missing-ref').status).toBe(2);
  });
});
