import { describe, expect, it } from 'vitest';
import { findRefs, parseRef, refLabel } from '../../skills/crew/board/refs.mjs';

describe('references', () => {
  it('parses a line and a range', () => {
    expect(parseRef('packages/core/src/session.ts:203')).toEqual({ path: 'packages/core/src/session.ts', from: 203, to: 203 });
    expect(parseRef('packages/core/src/session.ts:203-208')).toEqual({ path: 'packages/core/src/session.ts', from: 203, to: 208 });
  });

  it.each(['session.ts', 'session.ts:0', 'session.ts:9-3', 'session:12', ':12', 'a b.ts:3', 'http://x.com/a.js:4', '', null])('rejects %s', (text) => {
    expect(parseRef(text)).toBeNull();
  });

  it('finds the references in a sentence, once each', () => {
    const text = 'The bug is in src/a.ts:10-12 (see also lib/b.mjs:7, and src/a.ts:10-12 again). No ref here: 12.';
    expect(findRefs(text).map(refLabel)).toEqual(['src/a.ts:10-12', 'lib/b.mjs:7']);
  });

  it('finds nothing in empty text', () => {
    expect(findRefs(undefined)).toEqual([]);
    expect(findRefs('')).toEqual([]);
  });

  it('prints a label', () => {
    expect(refLabel({ path: 'a.ts', from: 4, to: 4 })).toBe('a.ts:4');
    expect(refLabel({ path: 'a.ts', from: 4, to: 9 })).toBe('a.ts:4-9');
  });
});
