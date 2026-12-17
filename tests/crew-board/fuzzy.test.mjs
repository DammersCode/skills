import { describe, expect, it } from 'vitest';
import { fuzzy } from '../../skills/crew-board/board/fuzzy.mjs';

const task = { title: 'Fix token refresh loop', id: 'T2', tag: 'sidecar' };

describe('fuzzy', () => {
  it('matches everything for an empty query', () => {
    expect(fuzzy('', task)).toBeGreaterThan(0);
  });

  it.each(['refresh', 'fresh', 'sidecar', 't2'])('finds the substring "%s"', (q) => {
    expect(fuzzy(q, task)).toBeGreaterThan(0);
  });

  it('tolerates a typo', () => {
    expect(fuzzy('rfresh', task)).toBeGreaterThan(0);
  });

  it('tolerates a swapped pair of letters', () => {
    expect(fuzzy('toekn', task)).toBeGreaterThan(0);
  });

  it('finds letters in order across a word boundary', () => {
    expect(fuzzy('tokrf', task)).toBeGreaterThan(0);
  });

  it('rejects letters that are too scattered', () => {
    expect(fuzzy('ftl', task)).toBe(0);
  });

  it('rejects a clear miss', () => {
    expect(fuzzy('zebra', task)).toBe(0);
    expect(fuzzy('xqzv', task)).toBe(0);
  });

  it('ranks a substring from the start above a scattered match', () => {
    const exact = fuzzy('token', { title: 'Token', id: 'A', tag: '' });
    const loose = fuzzy('tkn', { title: 'Token refresh', id: 'B', tag: '' });
    expect(exact).toBeGreaterThan(loose);
  });

  it('is case insensitive', () => {
    expect(fuzzy('TOKEN', task)).toBeGreaterThan(0);
  });
});
