import { describe, expect, it } from 'vitest';
import { findRefs, parseRef, refLabel, splitRefs } from '../../skills/crew-board/board/refs.mjs';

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

  it('finds a file name without a folder, at the end of a sentence', () => {
    const text = 'The test passes here but fails on CI at session.test.ts:44. Cause not found yet.';
    expect(findRefs(text).map(refLabel)).toEqual(['session.test.ts:44']);
  });

  it('does not take the end of a URL for a reference', () => {
    expect(findRefs('See https://example.com/a.js:4 and a.js:4')).toEqual([{ path: 'a.js', from: 4, to: 4 }]);
  });

  it('splits a text into plain pieces and references, without losing a character', () => {
    const text = 'Look at src/a.ts:10-12, then at b.ts:3.';
    const parts = splitRefs(text);
    expect(parts.map((p) => p.text).join('')).toBe(text);
    expect(parts.filter((p) => p.ref).map((p) => refLabel(p.ref))).toEqual(['src/a.ts:10-12', 'b.ts:3']);
    expect(splitRefs('no refs here')).toEqual([{ text: 'no refs here' }]);
    expect(splitRefs('')).toEqual([]);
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
