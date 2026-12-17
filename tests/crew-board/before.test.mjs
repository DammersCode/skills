import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readLines } from '../../skills/crew-board/board/files.mjs';

let root;
const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: root, stdio: 'ignore' });
const status = (fn) => { try { fn(); } catch (e) { return e.status; } return 'no error'; };

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-before-'));
  fs.mkdirSync(path.join(root, 'src'));
  fs.writeFileSync(path.join(root, 'src/a.ts'), 'old 1\nold 2\nold 3\n');
  fs.writeFileSync(path.join(root, '.env'), 'KEY=1\n');
  git('init', '-q');
  git('add', '-A');
  git('commit', '-q', '-m', 'first');
  fs.writeFileSync(path.join(root, 'src/a.ts'), 'new 1\nnew 2\nnew 3\nnew 4\n');
  fs.writeFileSync(path.join(root, 'src/fresh.ts'), 'brand new\n');
});
afterAll(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 }));

describe('before and now', () => {
  it('shows the committed version for before, and the file as it is for now', () => {
    const before = readLines(root, 'src/a.ts', 2, 2, 'before');
    expect(before).toMatchObject({ source: 'before', ref: 'HEAD', total: 3 });
    expect(before.lines).toEqual(['old 1', 'old 2', 'old 3']);
    const now = readLines(root, 'src/a.ts', 2, 2, 'now');
    expect(now).toMatchObject({ source: 'now', total: 4 });
    expect(now.ref).toBeUndefined();
    expect(now.lines[1]).toBe('new 2');
  });

  it('says that a new file has no earlier version', () => {
    expect(status(() => readLines(root, 'src/fresh.ts', 1, 1, 'before'))).toBe(404);
    expect(readLines(root, 'src/fresh.ts', 1, 1, 'now').lines).toEqual(['brand new']);
  });

  it('finds a file by its name alone in the committed version too', () => {
    expect(readLines(root, 'a.ts', 1, 1, 'before').lines[0]).toBe('old 1');
  });

  it('never shows a secret file, also not from git', () => {
    expect(status(() => readLines(root, '.env', 1, 1, 'before'))).toBe(403);
    expect(status(() => readLines(root, '.env', 1, 1, 'now'))).toBe(403);
  });

  it('takes another ref and refuses one that could be an option or a range', () => {
    expect(readLines(root, 'src/a.ts', 1, 1, 'before', 'HEAD').lines[0]).toBe('old 1');
    for (const ref of ['--help', '-p', 'HEAD..main', 'a b', '']) expect(status(() => readLines(root, 'src/a.ts', 1, 1, 'before', ref))).toBe(400);
    expect(status(() => readLines(root, 'src/a.ts', 1, 1, 'before', 'no-such-branch'))).toBe(404);
  });

  it('does not run a git program that lies in the repo', () => {
    const planted = path.join(root, process.platform === 'win32' ? 'git.cmd' : 'git');
    fs.writeFileSync(planted, process.platform === 'win32' ? '@echo planted> planted.txt\r\n' : '#!/bin/sh\necho planted > planted.txt\n', { mode: 0o755 });
    try {
      expect(readLines(root, 'src/a.ts', 1, 1, 'before').lines[0]).toBe('old 1');
      expect(fs.existsSync(path.join(root, 'planted.txt'))).toBe(false);
    } finally { fs.rmSync(planted, { force: true }); }
  });

  it('says so when the folder is not a git repository', () => {
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-plain-'));
    try {
      fs.writeFileSync(path.join(plain, 'x.txt'), 'x\n');
      expect(status(() => readLines(plain, 'x.txt', 1, 1, 'before'))).toBe(404);
    } finally { fs.rmSync(plain, { recursive: true, force: true }); }
  });
});
