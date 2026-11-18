import { describe, expect, it } from 'vitest';
import { PALETTES, createWave, gradientCss } from '../../skills/crew/board/wave.mjs';

const lum = (c) => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

describe('palettes', () => {
  it('has twelve months for day and night', () => {
    expect(PALETTES.day).toHaveLength(12);
    expect(PALETTES.night).toHaveLength(12);
  });

  it('turns the preset angle into a CSS angle', () => {
    expect(gradientCss(10, false)).toBe('linear-gradient(180deg, rgb(115,68,20), rgb(154,118,47))');
    expect(gradientCss(10, true)).toBe('linear-gradient(180deg, rgb(131,86,32), rgb(18,20,17))');
  });

  it('wraps a month outside 0-11', () => {
    expect(gradientCss(12, false)).toBe(gradientCss(0, false));
    expect(gradientCss(-1, true)).toBe(gradientCss(11, true));
  });

  // the column panel is the card color at 85% over the gradient (index.html .col)
  it.each([
    ['day', [255, 255, 255], [9, 9, 11], [82, 82, 91]],
    ['night', [24, 24, 27], [250, 250, 250], [161, 161, 170]],
  ])('keeps text readable on the %s panel for every month', (set, card, fg, muted) => {
    for (const [, from, to] of PALETTES[set]) {
      for (const bg of [from, to]) {
        const panel = card.map((v, i) => Math.round(v * 0.85 + bg[i] * 0.15));
        expect(ratio(fg, panel)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(muted, panel)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('createWave', () => {
  const still = { matches: false };

  it('returns null without a WebGL2 context', () => {
    expect(createWave({ getContext: () => null }, still)).toBeNull();
  });

  it('returns null when a shader does not compile', () => {
    const gl = {
      createProgram: () => ({}), createShader: () => ({}), shaderSource() {}, compileShader() {},
      getShaderParameter: () => false, getShaderInfoLog: () => 'syntax error',
    };
    expect(createWave({ getContext: () => gl }, still)).toBeNull();
  });
});
