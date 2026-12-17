// Background for the board: the PlayStation 3 XMB wave, particles and month gradients by Mart
// (MIT License, see xmb/LICENSE and xmb/README.md). This file only loads them and drives their
// clock, so time runs only while work is in progress.

const SCRIPTS = [
  'background-gradients-night.js', 'background-gradients-day.js', 'spline-settings.js',
  'particles-settings.js', 'spline-reverse.js', 'spline.js', 'particles.js',
].map((f) => '/xmb/' + f);

const loadScript = (src) => new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('cannot load ' + src));
  document.head.append(s);
});

// the scripts are classic scripts that share globals, so they load one after the other
export async function loadXmb() {
  for (const src of SCRIPTS) await loadScript(src);
  return window.BG_GRADIENT_PRESETS;
}

export const presetKey = (month, dark) => String(((month % 12) + 12) % 12 + 1).padStart(2, '0') + (dark ? '_night' : '_day');

// the preset angle points down the screen, CSS angles start at "up" and run clockwise
export function gradientCss(presets, key) {
  const p = presets?.[key];
  if (!p?.colorStart) return null;
  return `linear-gradient(${p.angleDeg + 90}deg, rgb(${p.colorStart.slice(0, 3)}), rgb(${p.colorEnd.slice(0, 3)}))`;
}

// Returns null when WebGL2 or a shader is unavailable; the page then keeps the CSS gradient.
// Time runs on elapsed seconds, so the speed is the same at 60 and 360 Hz; the draw rate is capped to save power.
const MAX_FPS = 120;
const FRAME_MS = 1000 / MAX_FPS;

export function createWave(canvas, reduceMotion) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  if (!gl) return null;
  gl.getExtension('OES_texture_float_linear');
  gl.getExtension('EXT_color_buffer_float');

  let layers;
  let splineTime = Math.random() * 600, particlesTime = Math.random() * 1000; // a new pose on every load
  let speed = 0, target = 0, raf = 0, last = 0;

  const build = () => { layers = { spline: window.createSplineLayer(gl, canvas), particles: window.createParticlesLayer(gl, canvas) }; };
  try { build(); } catch { return null; }

  function draw() {
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    layers.spline.render(splineTime);
    layers.particles.render(particlesTime);
  }

  function frame(ts) {
    if (ts - last < FRAME_MS - 1) { raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(ts - last, 250) / 1000; last = ts;
    speed = target + (speed - target) * Math.exp(-2 * dt);
    splineTime += dt * speed; particlesTime += dt * speed;
    draw();
    raf = target || speed > 0.01 ? requestAnimationFrame(frame) : 0;
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; });
  canvas.addEventListener('webglcontextrestored', () => {
    try { build(); draw(); if (target && !raf) raf = requestAnimationFrame(frame); } catch { /* keep the gradient */ }
  });

  return {
    draw,
    resize(w, h) {
      const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
      draw();
    },
    setPreset(key) { window.SPLINE_SETTINGS.gradientPreset = key; draw(); },
    setWorking(on) {
      target = on && !reduceMotion.matches ? 1 : 0;
      if (target && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    },
  };
}
