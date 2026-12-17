import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createWave, gradientCss, presetKey } from '../../skills/crew-board/board/wave.mjs';

const lum = (c) => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

let presets;
beforeAll(async () => {
  globalThis.window = globalThis;
  await import('../../skills/crew-board/board/xmb/background-gradients-night.js');
  await import('../../skills/crew-board/board/xmb/background-gradients-day.js');
  presets = window.BG_GRADIENT_PRESETS;
});

describe('presets', () => {
  it('has all twelve months for day and night', () => {
    for (let m = 0; m < 12; m++) {
      expect(presets[presetKey(m, false)]).toBeTruthy();
      expect(presets[presetKey(m, true)]).toBeTruthy();
    }
  });

  it('builds the key from month and theme and wraps the month', () => {
    expect(presetKey(10, false)).toBe('11_day');
    expect(presetKey(0, true)).toBe('01_night');
    expect(presetKey(12, false)).toBe(presetKey(0, false));
    expect(presetKey(-1, true)).toBe('12_night');
  });

  it('turns the preset angle into a CSS angle', () => {
    expect(gradientCss(presets, '11_day')).toBe('linear-gradient(180deg, rgb(115,68,20), rgb(154,118,47))');
  });

  it('gives no gradient for an unknown preset', () => {
    expect(gradientCss(presets, 'default')).toBeNull();
    expect(gradientCss(null, '11_day')).toBeNull();
  });

  // the column panel is the card color at 85% over the gradient (index.html .col)
  it.each([
    ['day', false, [255, 255, 255], [9, 9, 11], [82, 82, 91]],
    ['night', true, [24, 24, 27], [250, 250, 250], [161, 161, 170]],
  ])('keeps text readable on the %s panel for every month', (_name, dark, card, fg, muted) => {
    for (let m = 0; m < 12; m++) {
      const p = presets[presetKey(m, dark)];
      for (const bg of [p.colorStart, p.colorEnd]) {
        const panel = card.map((v, i) => Math.round(v * 0.85 + bg[i] * 0.15));
        expect(ratio(fg, panel)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(muted, panel)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('In progress panel', () => {
  // accent 12% over the card, then 85% over the gradient (index.html .col[data-col=progress])
  it.each([
    ['day', false, [255, 255, 255], [79, 70, 229], [9, 9, 11]],
    ['night', true, [24, 24, 27], [165, 180, 252], [250, 250, 250]],
  ])('keeps the %s count readable for every month', (_name, dark, card, accent, fg) => {
    const base = card.map((v, i) => v * 0.88 + accent[i] * 0.12);
    for (let m = 0; m < 12; m++) {
      const p = presets[presetKey(m, dark)];
      for (const bg of [p.colorStart, p.colorEnd]) {
        const panel = base.map((v, i) => Math.round(v * 0.85 + bg[i] * 0.15));
        expect(ratio(fg, panel)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('wave clock', () => {
  // runs createWave on a fake display with a given refresh rate and returns the times it drew
  function simulate(hz, seconds, workFor = seconds, start = 0) {
    const random = vi.spyOn(Math, 'random').mockReturnValue(start);
    const queue = [];
    let now = 0;
    const times = { spline: [], frames: 0 };
    const realRaf = globalThis.requestAnimationFrame, realCaf = globalThis.cancelAnimationFrame, realNow = performance.now;
    globalThis.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
    globalThis.cancelAnimationFrame = () => { queue.length = 0; };
    performance.now = () => now;
    window.createSplineLayer = () => ({ render: (t) => { times.spline.push(t); times.frames++; } });
    window.createParticlesLayer = () => ({ render() {} });
    const gl = { getExtension() {}, isContextLost: () => false, viewport() {} };
    const wave = createWave({ getContext: () => gl, addEventListener() {}, width: 10, height: 10 }, { matches: false });
    wave.setWorking(true);
    try {
      for (let tick = 0; tick < seconds * hz; tick++) {
        now += 1000 / hz;
        if (now / 1000 >= workFor) wave.setWorking(false);
        const run = queue.splice(0);
        run.forEach((cb) => cb(now));
      }
    } finally {
      globalThis.requestAnimationFrame = realRaf; globalThis.cancelAnimationFrame = realCaf; performance.now = realNow; random.mockRestore();
    }
    return { last: times.spline.at(-1), frames: times.frames, pending: queue.length };
  }

  it('advances the same animation time at 60 and 360 Hz', () => {
    const slow = simulate(60, 3), fast = simulate(360, 3);
    expect(Math.abs(slow.last - fast.last)).toBeLessThan(0.03);
    expect(slow.last).toBeGreaterThan(2.3);
  });

  it('starts at a different pose on every load', () => {
    const a = simulate(60, 0.1, 0.1, 0.2).last;
    const b = simulate(60, 0.1, 0.1, 0.7).last;
    expect(a).not.toBe(b);
  });

  it('draws at most 120 frames per second on a 360 Hz display', () => {
    expect(simulate(360, 2).frames).toBeLessThanOrEqual(2 * 120 + 2);
  });

  it('stops asking for frames after the work ends', () => {
    const r = simulate(120, 8, 1);
    expect(r.pending).toBe(0);
  });
});

describe('createWave', () => {
  const still = { matches: false };

  it('returns null without a WebGL2 context', () => {
    expect(createWave({ getContext: () => null }, still)).toBeNull();
  });

  it('returns null when a layer cannot be built', () => {
    const gl = { getExtension() {} };
    window.createSplineLayer = () => { throw new Error('shader failed'); };
    window.createParticlesLayer = () => ({});
    expect(createWave({ getContext: () => gl }, still)).toBeNull();
  });
});
