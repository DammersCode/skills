// Background for the board: a month color gradient and an XMB-style silk wave.
// The wave idea (a tilted mesh whose rims glow, flowing slowly) and the 24 month
// gradients are from PlayStation-3-XMB by Mart, MIT License, Copyright (c) 2025 Mart,
// https://github.com/linkev/PlayStation-3-XMB. The shader code is written from scratch.

// [angle in degrees, start rgb, end rgb] per month, January first
export const PALETTES = {
  day: [
    [90.25, [197, 197, 197], [201, 201, 201]], [67, [203, 158, 13], [219, 214, 41]], [106, [142, 190, 40], [104, 168, 22]],
    [136.75, [216, 182, 182], [231, 66, 117]], [1.5, [19, 108, 19], [24, 156, 24]], [148.75, [198, 120, 238], [103, 77, 161]],
    [26.5, [0, 167, 146], [10, 240, 239]], [62.5, [0, 0, 95], [33, 217, 255]], [148.5, [146, 44, 155], [217, 98, 236]],
    [128.5, [227, 151, 15], [224, 187, 2]], [90, [115, 68, 20], [154, 118, 47]], [170.5, [236, 68, 45], [214, 63, 43]],
  ],
  night: [
    [89.75, [181, 181, 181], [0, 0, 0]], [93.75, [198, 188, 128], [0, 0, 0]], [90.25, [152, 170, 113], [0, 0, 0]],
    [90.25, [212, 174, 182], [10, 8, 8]], [116, [48, 118, 48], [11, 3, 11]], [91, [209, 163, 225], [0, 0, 0]],
    [109.75, [16, 129, 124], [17, 0, 0]], [69.5, [20, 159, 176], [0, 0, 31]], [51, [116, 0, 153], [12, 0, 11]],
    [89.75, [216, 142, 0], [0, 0, 0]], [90, [131, 86, 32], [18, 20, 17]], [118.25, [157, 59, 44], [0, 0, 3]],
  ],
};

// the preset angle points down the screen, CSS angles start at "up" and run clockwise
export function gradientCss(month, dark) {
  const [angle, from, to] = PALETTES[dark ? 'night' : 'day'][((month % 12) + 12) % 12];
  return `linear-gradient(${angle + 90}deg, rgb(${from}), rgb(${to}))`;
}

const VERTEX = `#version 300 es
in vec2 aPos;
uniform float uTime;
out vec3 vPos;
void main() {
  float x = aPos.x, z = aPos.y, t = uTime;
  float swell = sin(x * 1.6 + t * 0.45) * 0.10 + sin(x * 3.3 - t * 0.30) * 0.045;
  float twist = sin(x * 2.4 + t * 0.35 + z * 2.0) * 0.5 + 0.5;
  float width = 0.05 + 0.11 * twist;
  float fold = sin(x * 5.0 - t * 0.5 + z * 4.2) * 0.03 * (0.4 + 0.6 * twist);
  float y = swell + z * width + fold - 0.05;
  float ripple = sin(z * 28.0 + x * 3.0 + t * 0.5);
  float depth = z * 0.5 + sin(x * 2.0 + t * 0.3) * 0.25 + ripple * 0.06;
  y += ripple * 0.002;
  gl_Position = vec4(x, y, depth, 1.0);
  vPos = vec3(x, y, depth);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPos;
out vec4 oColor;
uniform float uPower, uScale, uAlpha;
void main() {
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  float rim = pow(clamp(1.0 - abs(n.z), 0.0, 1.0), uPower) * uScale;
  float edge = smoothstep(1.0, 0.65, abs(vPos.x));
  float a = clamp((rim + 0.05) * uAlpha * edge, 0.0, 1.0);
  oColor = vec4(vec3(a), a);
}`;

const GRID = 140;

// Returns null when WebGL2 or the shaders are unavailable; the page then keeps the plain gradient.
export function createWave(canvas, reduceMotion) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  const params = { power: 7.0, scale: 2.2, alpha: 0.6 };
  let program, vao, indexCount, uniforms;
  let phase = 0, speed = 0, target = 0, raf = 0, last = 0;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };

  function init() {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    uniforms = { time: gl.getUniformLocation(program, 'uTime'), power: gl.getUniformLocation(program, 'uPower'), scale: gl.getUniformLocation(program, 'uScale'), alpha: gl.getUniformLocation(program, 'uAlpha') };

    const verts = new Float32Array(GRID * GRID * 2);
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) { verts[(j * GRID + i) * 2] = (i / (GRID - 1)) * 2 - 1; verts[(j * GRID + i) * 2 + 1] = (j / (GRID - 1)) * 2 - 1; }
    }
    const idx = [];
    for (let j = 0; j < GRID - 1; j++) {
      if (j > 0) idx.push(j * GRID + GRID - 1, j * GRID);
      for (let i = 0; i < GRID; i++) idx.push(j * GRID + i, (j + 1) * GRID + i);
    }
    indexCount = idx.length;
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  function draw() {
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program); gl.bindVertexArray(vao);
    gl.uniform1f(uniforms.time, phase);
    gl.uniform1f(uniforms.power, params.power); gl.uniform1f(uniforms.scale, params.scale); gl.uniform1f(uniforms.alpha, params.alpha);
    gl.drawElements(gl.TRIANGLE_STRIP, indexCount, gl.UNSIGNED_SHORT, 0);
  }

  function frame(ts) {
    const dt = Math.min(ts - last, 50); last = ts;
    speed += (target - speed) * Math.min(1, dt * 0.002);
    phase += dt * 0.001 * speed * 0.6;
    draw();
    raf = target || speed > 0.01 ? requestAnimationFrame(frame) : 0;
  }

  try { init(); } catch { return null; }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; });
  canvas.addEventListener('webglcontextrestored', () => { try { init(); draw(); if (target) raf = requestAnimationFrame(frame); } catch { /* keep the gradient */ } });

  return {
    params,
    draw,
    resize(w, h) {
      const scale = Math.min(globalThis.devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(w * scale); canvas.height = Math.ceil(h * scale); draw();
    },
    setWorking(on) {
      target = on && !reduceMotion.matches ? 1 : 0;
      if (target && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    },
  };
}
