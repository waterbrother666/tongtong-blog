// 粒子流场形体:几万个点沿着流场运动,聚成会变形的立体形状。
// 位置全部在顶点着色器里按「种子 + 时间」算出来,不需要在 CPU 上逐点更新。

export const SHAPES = { sphere: 0, knot: 1, galaxy: 2, ribbon: 3, helix: 4, text: 5 } as const;
export type ShapeName = keyof typeof SHAPES;

export interface FieldState {
  /** 0 聚成形体,1 散成铺满屏幕的尘埃 */
  scatter: number;
  /** 形体中心在屏幕上的偏移,-1..1 */
  ox: number;
  oy: number;
  scale: number;
  alpha: number;
}
export interface FieldLook {
  color: [number, number, number];
  /** 叠加发光(深色底)或普通覆盖(浅色底) */
  additive: boolean;
}
export interface FieldOptions {
  count?: number;
  look?: FieldLook;
  shape?: ShapeName;
  seed?: number;
}
export interface Field {
  seed: number;
  count: number;
  /** 调整位置、大小、聚散;给 shape 就开始向那个形状变形 */
  to(next: Partial<FieldState> & { shape?: ShapeName }): void;
  /** 用一段文字作为「text」形状的目标 */
  setText(text: string, font: string): { x0: number; y0: number; x1: number; y1: number } | null;
  setLook(look: FieldLook): void;
  /** 立刻推进若干帧(不等屏幕刷新) */
  step(frames: number): void;
  /** release=false:保留画布的绘图上下文(上下文恢复后原地重建时用) */
  destroy(release?: boolean): void;
}

const VERT = `
precision highp float;
attribute vec4 a_seed;
attribute vec2 a_txt;
uniform float u_time, u_mix, u_aspect, u_scale, u_px, u_scatter, u_force, u_a, u_b, u_flat;
uniform vec2 u_mouse, u_off, u_pq, u_rot;
uniform vec3 u_rnd;
varying float v_a;
varying float v_hot;
const float TAU = 6.28318530718;

vec3 dir(float a, float c) { float s = sqrt(max(0., 1. - c * c)); return vec3(s * cos(a), c, s * sin(a)); }

vec3 shape(float id, vec4 s) {
  float t = u_time;
  if (id < .5) {
    float c = s.x * 2. - 1.;
    float a = s.y * TAU + t * .06 * (.4 + s.z);
    return dir(a, c) * (.9 + .1 * s.w * s.w);
  }
  if (id < 1.5) {
    float k = s.x * TAU + t * .05 * (.5 + s.z);
    float r = .68 + .27 * cos(u_pq.y * k);
    vec3 c = vec3(r * cos(u_pq.x * k), .36 * sin(u_pq.y * k), r * sin(u_pq.x * k));
    return c + dir(s.y * TAU, s.w * 2. - 1.) * (.015 + .2 * s.z * s.z * s.z);
  }
  if (id < 2.5) {
    float r = pow(s.x, .62) * 1.3;
    float a = floor(s.z * 3.) / 3. * TAU + r * 3. + (s.y - .5) * 1.5 * (1. - r * .45) - t * .07 / (.3 + r);
    return vec3(r * cos(a), (s.w - .5) * .3 * exp(-r * 1.8), r * sin(a));
  }
  if (id < 3.5) {
    float x = (s.x * 2. - 1.) * 1.4;
    float z = (s.y * 2. - 1.) * .6;
    float y = sin(x * 2.4 + t * .5 + z * 1.5) * .32 + sin(x * 5.1 - t * .3 + z * 3.) * .07;
    return vec3(x, y + (s.w - .5) * .025, z);
  }
  if (id > 4.5) return vec3(a_txt, (s.w - .5) * .05) / max(u_scale, .001);
  float h = s.x * 2. - 1.;
  float a = h * 5. + step(.5, s.y) * 3.14159 + t * .25;
  return vec3(cos(a) * .46, h * 1.25, sin(a) * .46) + dir(s.z * TAU, s.w * 2. - 1.) * .09 * s.z * s.z;
}

void main() {
  vec4 s = a_seed;
  float k = clamp(u_mix * 1.7 - s.w * .7, 0., 1.);
  k = k * k * (3. - 2. * k);
  vec3 p = mix(shape(u_a, s), shape(u_b, s), k);

  float tt = u_time * .22;
  vec3 q = p * 1.8 + u_rnd * 9.;
  vec3 w = vec3(
    sin(q.y + tt) + sin(q.z * 1.3 - tt * .7),
    sin(q.z + tt * .8) + sin(q.x * 1.4 + tt * .5),
    sin(q.x - tt * .6) + sin(q.y * 1.2 + tt * .9));
  float wisp = smoothstep(.9, 1., fract(s.z * 13.7 + s.x));
  p += w * mix(1., .16, u_flat) * (.03 + .05 * s.y + wisp * .2) + w * sin(k * 3.14159) * .13;

  vec3 dust = (fract(s.yzw * 7.13 + s.x) * 2. - 1.) * vec3(3.2 * max(u_aspect, 1.), 2.6, 2.2);
  float sc = clamp(u_scatter * 1.5 - s.x * .5, 0., 1.);
  sc = sc * sc * (3. - 2. * sc);
  p = mix(p * u_scale, dust + w * .06, sc);

  float cy = cos(u_rot.x * (1. - u_flat)), sy = sin(u_rot.x * (1. - u_flat));
  p.xz = mat2(cy, -sy, sy, cy) * p.xz;
  float cx = cos(u_rot.y * (1. - u_flat)), sx = sin(u_rot.y * (1. - u_flat));
  p.yz = mat2(cx, -sx, sx, cx) * p.yz;

  float z = p.z + 3.2;
  vec2 ndc = p.xy * 2.1 / z;
  ndc.x /= u_aspect;
  ndc += u_off * (1. - sc);

  vec2 d = (ndc - u_mouse) * vec2(u_aspect, 1.);
  float l = length(d) + 1e-4;
  float g = exp(-l * l / .05) * u_force;
  ndc += ((d / l) * g * .24 + vec2(-d.y, d.x) / l * g * .1) / vec2(u_aspect, 1.);

  gl_Position = vec4(ndc, 0., 1.);
  float near = clamp(1. - (z - 2.) / 2.4, 0., 1.);
  gl_PointSize = u_px * (.55 + s.y * 1.1 + wisp * .8) * (.45 + near * 1.25);
  v_a = (.22 + .78 * near) * mix(1., .4, sc);
  v_hot = step(.93, s.w) * near;
}`;

const FRAG = `
precision mediump float;
uniform vec3 u_color;
uniform float u_alpha;
varying float v_a;
varying float v_hot;
void main() {
  vec2 c = gl_PointCoord - .5;
  float a = max(0., 1. - dot(c, c) * 4.);
  a *= a;
  float al = a * v_a * u_alpha;
  gl_FragColor = vec4(mix(u_color, vec3(1.), v_hot * .85) * al, al);
}`;

const KNOTS: [number, number][] = [[2, 3], [3, 2], [2, 5], [3, 4], [3, 5], [4, 3]];

export function mountField(canvas: HTMLCanvasElement, opts: FieldOptions = {}): Field | null {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const small = Math.min(innerWidth, innerHeight) < 640;
  const count = opts.count ?? (small ? 26000 : 64000);
  const seed = opts.seed ?? Math.floor(Math.random() * 0xffff);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let look: FieldLook = opts.look ?? { color: [0.68, 1, 0], additive: true };

  // 同一个种子得到同一件「作品」
  let r = seed || 1;
  const rand = () => ((r = (r * 16807) % 2147483647) & 0xffffff) / 0x1000000;
  const rnd = [rand(), rand(), rand()];
  const pq = KNOTS[Math.floor(rand() * KNOTS.length)];

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
    return sh;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const attr = (name: string, size: number, data: Float32Array, usage: number) => {
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const loc = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    return buf;
  };
  const seeds = new Float32Array(count * 4);
  // 每个粒子的位置也由种子决定,同一个种子在同一台设备上得到同一件作品
  let ps = (seed ^ 0x9e3779b9) >>> 0;
  const prand = () => {
    ps = (ps + 0x6d2b79f5) >>> 0;
    let t = Math.imul(ps ^ (ps >>> 15), 1 | ps);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < seeds.length; i++) seeds[i] = prand();
  attr('a_seed', 4, seeds, gl.STATIC_DRAW);
  const txt = new Float32Array(count * 2);
  const txtBuf = attr('a_txt', 2, txt, gl.DYNAMIC_DRAW);

  const U = (n: string) => gl.getUniformLocation(prog, `u_${n}`);
  const u = { time: U('time'), mix: U('mix'), aspect: U('aspect'), scale: U('scale'), px: U('px'), scatter: U('scatter'), force: U('force'), a: U('a'), b: U('b'), flat: U('flat'), mouse: U('mouse'), off: U('off'), pq: U('pq'), rot: U('rot'), rnd: U('rnd'), color: U('color'), alpha: U('alpha') };
  gl.uniform3f(u.rnd, rnd[0], rnd[1], rnd[2]);
  gl.uniform2f(u.pq, pq[0], pq[1]);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);
  const applyLook = () => {
    gl.uniform3f(u.color, look.color[0], look.color[1], look.color[2]);
    gl.blendFunc(gl.ONE, look.additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
  };
  applyLook();

  const cur: FieldState = { scatter: 1, ox: 0, oy: 0, scale: 1, alpha: 0 };
  const tgt: FieldState = { ...cur };
  // 变形:from → to,mix 从 0 走到 1;中途又换目标时,以当前更接近的那个形状为起点
  const morph = { from: SHAPES[opts.shape ?? 'knot'] as number, to: SHAPES[opts.shape ?? 'knot'] as number, mix: 1, flat: 0 };
  const mouse = { x: 9, y: 9, tx: 9, ty: 9, force: 0, rx: 0, ry: 0 };

  let dpr = 1;
  const aspect = () => canvas.width / Math.max(1, canvas.height);
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    if (calm) draw();
  };
  const onMove = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * 2 - 1, y = 1 - ((e.clientY - b.top) / b.height) * 2;
    mouse.force = Math.min(1, mouse.force + Math.hypot(x - mouse.tx, y - mouse.ty) * 2.2);
    mouse.tx = x; mouse.ty = y;
  };

  let raf = 0, last = performance.now(), time = rand() * 100, alive = true;
  const advance = (dt: number) => {
    time += dt;
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);
    for (const key of Object.keys(cur) as (keyof FieldState)[]) cur[key] += (tgt[key] - cur[key]) * ease(key === 'scatter' || key === 'alpha' ? 1.8 : 2.6);
    morph.mix = Math.min(1, morph.mix + dt / 1.7);
    const flatTo = morph.to === SHAPES.text ? 1 : 0;
    morph.flat += (flatTo - morph.flat) * ease(flatTo ? 6 : 1.6);
    if (mouse.x > 8) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
    mouse.x += (mouse.tx - mouse.x) * ease(9);
    mouse.y += (mouse.ty - mouse.y) * ease(9);
    mouse.force += (0.22 - mouse.force) * ease(1.4);
    const inside = Math.abs(mouse.tx) <= 1 && Math.abs(mouse.ty) <= 1;
    mouse.rx += ((inside ? mouse.tx : 0) * 0.5 - mouse.rx) * ease(2);
    mouse.ry += ((inside ? mouse.ty : 0) * 0.3 - mouse.ry) * ease(2);
  };
  function draw() {
    const m = morph.mix;
    gl.uniform1f(u.a, morph.from);
    gl.uniform1f(u.b, morph.to);
    gl.uniform1f(u.mix, m * m * (3 - 2 * m));
    gl.uniform1f(u.flat, morph.flat);
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.aspect, aspect());
    gl.uniform1f(u.scale, cur.scale * Math.min(1, aspect() * 1.15));
    gl.uniform1f(u.px, 2.3 * dpr * (canvas.height / dpr > 900 ? 1.15 : 1));
    gl.uniform1f(u.scatter, cur.scatter);
    gl.uniform1f(u.alpha, cur.alpha * (look.additive ? 0.5 : 0.8) * (1 + morph.flat * 0.9));
    gl.uniform1f(u.force, mouse.force * (0.4 + 0.6 * morph.flat + 0.6 * (1 - cur.scatter)) * 0.8);
    gl.uniform2f(u.mouse, mouse.x, mouse.y);
    gl.uniform2f(u.off, cur.ox, cur.oy);
    gl.uniform2f(u.rot, time * 0.11 + mouse.rx, 0.38 - mouse.ry);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  }
  const frame = (now: number) => {
    if (!alive) return;
    advance(Math.min(0.05, (now - last) / 1000));
    last = now;
    draw();
    raf = requestAnimationFrame(frame);
  };
  const settle = () => { Object.assign(cur, tgt); morph.mix = 1; morph.flat = morph.to === SHAPES.text ? 1 : 0; draw(); };
  const onVis = () => {
    cancelAnimationFrame(raf);
    if (!document.hidden && !calm) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('visibilitychange', onVis);
  resize();
  if (!calm) raf = requestAnimationFrame(frame);

  return {
    seed,
    count,
    to(next) {
      const { shape, ...rest } = next;
      Object.assign(tgt, rest);
      if (shape && SHAPES[shape] !== morph.to) {
        if (morph.mix < 0.5) morph.to = morph.from;
        morph.from = morph.to;
        morph.to = SHAPES[shape];
        morph.mix = 0;
      }
      if (calm) settle();
    },
    setText(text, font) {
      const W = 1200, H = 400;
      const off = document.createElement('canvas');
      off.width = W; off.height = H;
      const o = off.getContext('2d', { willReadFrequently: true });
      if (!o) return null;
      o.font = font;
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      const m = o.measureText(text);
      const fit = Math.min(1, (W * 0.96) / m.width);
      o.setTransform(fit, 0, 0, fit, W / 2, H / 2);
      o.fillText(text, 0, 0);
      const data = o.getImageData(0, 0, W, H).data;
      const pts: number[] = [];
      let x0 = W, x1 = 0, y0 = H, y1 = 0;
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 128) { pts.push(x, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (!pts.length) return null;
      // 名字占屏幕宽度的 84%(窄屏)到 70%(宽屏)
      const a = aspect();
      const span = (a < 1 ? 0.84 : 0.7) * 2 * a * (3.2 / 2.1);
      const k = span / (x1 - x0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      for (let i = 0; i < count; i++) {
        const j = Math.floor(Math.random() * (pts.length / 2)) * 2;
        txt[i * 2] = (pts[j] + Math.random() * 2 - cx) * k;
        txt[i * 2 + 1] = -(pts[j + 1] + Math.random() * 2 - cy) * k;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, txtBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, txt);
      // 名字在屏幕上的范围(占画布宽高的比例,左上为原点)
      const wFrac = (a < 1 ? 0.84 : 0.7), hFrac = (((y1 - y0) * k * 2.1) / 3.2) / 2;
      return { x0: 0.5 - wFrac / 2, x1: 0.5 + wFrac / 2, y0: 0.5 - hFrac / 2, y1: 0.5 + hFrac / 2 };
    },
    setLook(next) { look = next; applyLook(); if (calm) draw(); },
    step(frames) { for (let i = 0; i < frames; i++) advance(1 / 60); draw(); },
    destroy(release = true) {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
      if (release) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
