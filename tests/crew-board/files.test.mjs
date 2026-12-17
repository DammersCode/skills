import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readLines } from '../../skills/crew-board/board/files.mjs';

let root, outside;
const write = (rel, text) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
const status = (fn) => { try { fn(); } catch (e) { return e.status; } return 'no error'; };

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-files-'));
  outside = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-outside-'));
  write('src/a.ts', Array.from({ length: 50 }, (_, i) => `line ${i + 1}`).join('\n') + '\n');
  write('lib/deep/unique-name.ts', 'one\ntwo\nthree\n');
  write('a/dup.ts', 'a\n');
  write('b/dup.ts', 'b\n');
  write('node_modules/pkg/hidden.js', 'x\n');
  write('big.txt', Array.from({ length: 600 }, (_, i) => `row ${i + 1}`).join('\n'));
  write('.env', 'KEY=1\n');
  write('.env.local', 'KEY=1\n');
  write('keys/server.pem', 'x');
  write('config/credentials.json', '{}');
  write('config/secrets.yml', 'a: 1');
  write('.git/config', '[core]');
  write('bin/blob.dat', Buffer.from([1, 2, 0, 3]));
  write('huge.txt', 'x'.repeat(1_100_000));
  fs.writeFileSync(path.join(outside, 'private.txt'), 'private\n');
});
afterAll(() => {
  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(outside, { recursive: true, force: true });
});

describe('file preview', () => {
  it('returns the lines with five lines of context around them', () => {
    const r = readLines(root, 'src/a.ts', 20, 22);
    expect(r).toMatchObject({ path: 'src/a.ts', from: 20, to: 22, start: 15, end: 27, total: 50 });
    expect(r.lines[0]).toBe('line 15');
    expect(r.lines.at(-1)).toBe('line 27');
  });

  it('keeps the context inside the file', () => {
    expect(readLines(root, 'src/a.ts', 1, 2)).toMatchObject({ start: 1, end: 7 });
    expect(readLines(root, 'src/a.ts', 49, 50)).toMatchObject({ start: 44, end: 50 });
  });

  it('reads a single line and accepts a backslash path', () => {
    expect(readLines(root, 'src\\a.ts', 3).lines).toContain('line 3');
  });

  it('shows at most 300 lines', () => {
    const r = readLines(root, 'big.txt', 10, 500);
    expect(r.to).toBe(309);
    expect(r.lines.length).toBeLessThanOrEqual(310);
  });

  it.each(['../x.txt', 'src/../../x.txt', '/etc/passwd', 'C:/Windows/win.ini', 'src\\..\\..\\x'])('refuses the path %s', (rel) => {
    expect([400, 403]).toContain(status(() => readLines(root, rel, 1, 1)));
  });

  it.each(['.env', '.env.local', 'keys/server.pem', 'config/credentials.json', 'config/secrets.yml', '.git/config'])('refuses the secret file %s', (rel) => {
    expect(status(() => readLines(root, rel, 1, 1))).toBe(403);
  });

  it.each(['.GIT/config', '.SSH/id', '.Aws/credentials', 'src/a.ts:stream', 'src/a.ts::$DATA', 'src/a.ts.', 'src/a.ts '])('refuses %s', (rel) => {
    expect([400, 403]).toContain(status(() => readLines(root, rel, 1, 1)));
  });

  it('finds a file given by its name alone, when there is exactly one', () => {
    const r = readLines(root, 'unique-name.ts', 2, 2);
    expect(r).toMatchObject({ path: 'lib/deep/unique-name.ts', from: 2, lines: ['one', 'two', 'three'] });
  });

  it('says which files match when the name is not unique, and skips node_modules', () => {
    try { readLines(root, 'dup.ts', 1, 1); } catch (e) { expect(e.status).toBe(409); expect(e.message).toContain('a/dup.ts'); expect(e.message).toContain('b/dup.ts'); return; }
    throw new Error('no error');
  });

  it('does not look into node_modules, and still refuses a secret file found by its name', () => {
    expect(status(() => readLines(root, 'hidden.js', 1, 1))).toBe(404);
    expect(status(() => readLines(root, 'server.pem', 1, 1))).toBe(403);
    expect(status(() => readLines(root, 'nothing-like-this.ts', 1, 1))).toBe(404);
  });

  it('refuses a secret file in upper case', () => {
    expect(status(() => readLines(root, '.ENV', 1, 1))).toBe(403);
  });

  it('refuses a missing file, a folder, a binary file and a huge file', () => {
    expect(status(() => readLines(root, 'src/none.ts', 1, 1))).toBe(404);
    expect(status(() => readLines(root, 'src', 1, 1))).toBe(400);
    expect(status(() => readLines(root, 'bin/blob.dat', 1, 1))).toBe(415);
    expect(status(() => readLines(root, 'huge.txt', 1, 1))).toBe(413);
  });

  it('refuses a bad line range', () => {
    expect(status(() => readLines(root, 'src/a.ts', 0, 3))).toBe(400);
    expect(status(() => readLines(root, 'src/a.ts', 9, 3))).toBe(400);
    expect(status(() => readLines(root, 'src/a.ts', 99, 100))).toBe(416);
  });

  it('refuses a symlink that leaves the repo', (ctx) => {
    try { fs.symlinkSync(path.join(outside, 'private.txt'), path.join(root, 'link.txt')); } catch { return ctx.skip(); }
    expect(status(() => readLines(root, 'link.txt', 1, 1))).toBe(403);
  });

  it('refuses a folder symlink that leaves the repo', (ctx) => {
    try { fs.symlinkSync(outside, path.join(root, 'linkdir'), 'junction'); } catch { return ctx.skip(); }
    expect(status(() => readLines(root, 'linkdir/private.txt', 1, 1))).toBe(403);
  });
});
