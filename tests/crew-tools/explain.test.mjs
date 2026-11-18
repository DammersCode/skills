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
  ])('says why and what to do instead for %s', (command) => {
    const reason = reasonFor(command);
    expect(reason).toBeTruthy();
    expect(explain(reason)).toMatch(/Why: .+\n {2}Instead: .+/);
  });

  it.each(['git push origin main', 'git tag v1', 'gh pr create --base main --title x', 'npm publish', 'gh api repos/o/r/git/refs -f ref=x'])('says that a person must do %s', (command) => {
    expect(explain(reasonFor(command))).toContain('a person must do this');
  });

  it('keeps a reason it has no advice for', () => {
    expect(explain('something new')).toBe('something new');
  });
});
