import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { check, explain } from '../../skills/crew/tools/guard.mjs';

const run = () => 'work';
const reasonFor = (command) => check({ tool_name: 'Bash', tool_input: { command }, cwd: process.cwd() }, { run });

describe('block explanations', () => {
  it.each([
    'GIT_DIR=x git status',
    'cat .env',
    'cat .en*',
    'echo "abc',
    'bash <<< "ls"',
    'eval "$X"',
    '$G push origin work',
    "echo $'\\x00'",
    'git push origin $B',
    'git -c alias.x=y status',
    'git rebase --exec ls',
    'git lfs pull',
    'git filter-branch --all',
    'git config user.name x',
    "gh api graphql -f query='mutation{mergePullRequest(input:{a:1}){b}}'",
    'git config core.hooksPath x',
    'git clone --template=x https://e.com/r.git',
    'gh pr $X 3',
  ])('says why and what to do instead for %s', (command) => {
    const reason = reasonFor(command);
    expect(reason).toBeTruthy();
    expect(explain(reason)).toMatch(/Why: .+\n {2}Instead: .+/);
  });

  it.each(['git push origin main', 'git tag v1', 'gh pr create --base main --title x', 'npm publish'])('says that a person must do %s', (command) => {
    expect(explain(reasonFor(command))).toContain('a person must do this');
  });

  it('explains a push whose branch cannot be read', () => {
    const reason = check({ tool_name: 'Bash', tool_input: { command: 'git push' }, cwd: process.cwd() }, { run: () => '' });
    expect(explain(reason)).toMatch(/Why: .+\n {2}Instead: .+/);
  });

  it('explains a push that a remote setting redirects', () => {
    const run = (dir, ...a) => (a.includes('--get-regexp') ? 'remote.origin.push refs/heads/x' : 'work');
    const reason = check({ tool_name: 'Bash', tool_input: { command: 'git push' }, cwd: process.cwd() }, { run });
    expect(explain(reason)).toContain('Instead:');
  });

  it('gives a clone template its own advice', () => {
    expect(explain(reasonFor('git clone --template=x https://e.com/r.git'))).toContain('starts a program');
  });

  it('does not tell the pilot to hide commands in a script', () => {
    expect(explain(reasonFor('bash <<< "ls"'))).not.toMatch(/script/);
  });

  it('exits with code 2 and prints the explanation', () => {
    const file = fileURLToPath(new URL('../../skills/crew/tools/guard.mjs', import.meta.url));
    const input = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'cat .env' }, cwd: process.cwd() });
    const r = spawnSync('node', [file], { input, encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/Why: .+\n {2}Instead: .+/);
  });

  it('gives a gh api write its own advice', () => {
    expect(explain(reasonFor('gh api repos/o/r/git/refs -f ref=x'))).toContain('Instead: ask the user');
  });

  it('gives a graphql mutation graphql advice, not the config advice', () => {
    const text = explain(reasonFor("gh api graphql -f query='mutation{mergePullRequest(input:{a:1}){b}}'"));
    expect(text).toContain('ask the user for any other change');
    expect(text).not.toContain('-c setting');
  });

  it('tells a graphql query from a file to write it inline', () => {
    expect(explain(reasonFor('gh api graphql -f query=@q.graphql'))).toContain('write the query inline');
  });

  it('keeps a reason it has no advice for', () => {
    expect(explain('something new')).toBe('something new');
  });
});
