// 全站交互。用事件委托和 astro:page-load,页面转场后依然有效。
import Lenis from 'lenis';
import { mountField, type Field, type FieldLook, type ShapeName } from './field';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const root = document.documentElement;

// ───────── 顺滑滚动 ─────────
// 目录侧栏内容超出时,滚轮留给它自己滚
const lenis = calm ? null : new Lenis({ lerp: 0.11, anchors: { offset: -90 }, prevent: (el) => el.classList.contains('side') && el.scrollHeight > el.clientHeight });
if (lenis) {
  const raf = (t: number) => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}

// ───────── 背景粒子:每个页面有自己的形状和姿态,换页时从一个形状变成另一个 ─────────
let field: Field | null = null;
let introOn = false;
let enterIntro: (() => void) | null = null;
let lastSeed: number | undefined;
const look = (): FieldLook => (root.classList.contains('dark') ? { color: [0.68, 1, 0], additive: true } : { color: [0.05, 0.05, 0.04], additive: false });
function initField() {
  const cv = document.querySelector<HTMLCanvasElement>('#field');
  if (!cv) return;
  if (!cv.dataset.bound) {
    cv.dataset.bound = '1';
    // 显卡资源被系统收回(手机切后台常见)时粒子会消失:入场页不能把人关在外面,恢复后重建
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); enterIntro?.(); });
    cv.addEventListener('webglcontextrestored', () => { field?.destroy(false); field = null; initField(); poseUpdate(); });
  }
  if (!field) {
    const q = new URLSearchParams(location.search).get('seed');
    try { field = mountField(cv, { look: look(), seed: q ? parseInt(q, 16) || lastSeed : lastSeed, shape: (document.body.dataset.shape as ShapeName) || 'knot' }); } catch { field = null; }
    lastSeed = field?.seed ?? lastSeed;
    if (import.meta.env.DEV) (window as any).__field = field;
  }
  if (field) document.querySelectorAll('[data-seed]').forEach((el) => (el.textContent = field!.seed.toString(16).toUpperCase().padStart(4, '0')));
}
addEventListener('themechange', () => field?.setLook(look()));

function poseUpdate() {
  if (!field || introOn) return;
  const { pose, shape } = document.body.dataset as { pose?: string; shape?: ShapeName };
  const wide = innerWidth > 820;
  const p = scrollY / Math.max(1, innerHeight), k = clamp(p);
  if (pose === 'hero') {
    // 首页:往下滚,形体依次变形,并退到右侧给文字让位
    const s: ShapeName = p < 0.5 ? 'knot' : p < 1.9 ? 'galaxy' : p < 3.3 ? 'helix' : 'ribbon';
    // 窄屏没有地方让形体退到一边,滚过首屏就散成尘埃
    field.to({ shape: s, scatter: wide ? 0 : 0.95 * k, oy: 0.2 * (1 - k), ox: wide ? 0.5 * k : 0, scale: 1.12 - 0.35 * k, alpha: 1 - (wide ? 0.74 : 0.55) * k });
  } else if (pose === 'dust') {
    field.to({ shape, scatter: 0.95, ox: 0, oy: 0, scale: 1, alpha: 0.45 });
  } else {
    field.to({ shape, scatter: 0, ox: wide ? 0.5 : 0.25, oy: (wide ? 0.34 : 0.5) - 0.3 * k, scale: wide ? 0.7 : 0.62, alpha: 0.9 - 0.78 * clamp(p * 2.6) });
  }
}

// ───────── 入场:粒子拼成名字,点击名字后变成首屏的形体 ─────────
function initIntro() {
  const el = document.getElementById('intro');
  if (!el) return;
  if (!root.classList.contains('intro-on') || !field) { root.classList.remove('intro-on'); el.remove(); return; }
  if (el.dataset.on) return;
  el.dataset.on = '1';
  introOn = true;
  lenis?.stop();
  const f = field;
  const font = '900 220px "Big Shoulders Display Variable", "Arial Narrow", sans-serif';
  let box: ReturnType<Field['setText']> = null;
  const build = () => { if (introOn) box = f.setText(el.dataset.name || 'TONGTONG', font); };
  build();
  document.fonts?.load(font).then(build);
  f.to({ shape: 'text', scatter: 0, ox: 0, oy: 0, scale: 1, alpha: 1 });

  const onName = (x: number, y: number) => !!box && x > (box.x0 - 0.04) * innerWidth && x < (box.x1 + 0.04) * innerWidth && y > (box.y0 - 0.06) * innerHeight && y < (box.y1 + 0.06) * innerHeight;
  const enter = () => {
    if (!introOn) return;
    introOn = false;
    try { sessionStorage.setItem('intro', '1'); } catch {}
    root.classList.remove('intro-on');
    removeEventListener('keydown', key);
    removeEventListener('resize', build);
    el.remove();
    enterIntro = null;
    lenis?.start();
    poseUpdate();
  };
  enterIntro = enter;
  const key = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); enter(); } };
  let down = { x: 0, y: 0 };
  el.addEventListener('pointermove', (e) => { el.style.cursor = onName(e.clientX, e.clientY) ? 'pointer' : 'default'; el.dataset.hot = onName(e.clientX, e.clientY) ? '1' : ''; });
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  // 只有点在名字上才进入;滑动吹粒子后松手不算点击
  el.addEventListener('pointerup', (e) => { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && onName(e.clientX, e.clientY)) enter(); });
  addEventListener('keydown', key);
  addEventListener('resize', build);
}

// ───────── 鼠标指针 + 磁吸 ─────────
if (fine) {
  let x = -100, y = -100, tx = -100, ty = -100;
  const cur = () => document.querySelector<HTMLElement>('.cursor');
  addEventListener('pointermove', (e) => {
    tx = e.clientX; ty = e.clientY;
    const t = e.target as Element;
    const c = cur();
    c?.classList.remove('off');
    c?.classList.toggle('big', !!t.closest?.('a, button, .dcard, .hm-cell[data-tip], .prose img, .story-frame img, [data-step], #intro[data-hot="1"]'));
  }, { passive: true });
  addEventListener('pointerdown', () => cur()?.classList.add('down'));
  addEventListener('pointerup', () => cur()?.classList.remove('down'));
  root.addEventListener('pointerleave', () => cur()?.classList.add('off'));
  const tick = () => {
    x += (tx - x) * (calm ? 1 : 0.24); y += (ty - y) * (calm ? 1 : 0.24);
    const c = cur();
    if (c) c.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  if (!calm) {
    document.addEventListener('pointermove', (e) => {
      const el = (e.target as Element).closest?.('.mag') as HTMLElement | null;
      if (!el) return;
      const b = el.getBoundingClientRect();
      el.style.transform = `translate(${((e.clientX - b.left - b.width / 2) * 0.3).toFixed(1)}px,${((e.clientY - b.top - b.height / 2) * 0.4).toFixed(1)}px)`;
    });
    document.addEventListener('pointerout', (e) => {
      const el = (e.target as Element).closest?.('.mag') as HTMLElement | null;
      if (el && !el.contains(e.relatedTarget as Node)) el.style.transform = '';
    });
  }

  // 列表悬浮:封面跟着鼠标
  let px = 0, py = 0, peekOn = false;
  const peek = () => document.querySelector<HTMLElement>('.peek');
  document.addEventListener('pointerover', (e) => {
    const row = (e.target as Element).closest?.('[data-peek]') as HTMLElement | null;
    const p = peek();
    if (!p) return;
    if (!row) { p.classList.remove('on'); peekOn = false; return; }
    const img = p.querySelector('img')!;
    if (img.getAttribute('src') !== row.dataset.peek) img.src = row.dataset.peek!;
    if (!peekOn) { px = tx; py = ty; }
    p.classList.add('on'); peekOn = true;
  });
  const follow = () => {
    const p = peek();
    if (p && peekOn) {
      px += (tx - px) * 0.14; py += (ty - py) * 0.14;
      const w = p.offsetWidth, h = p.offsetHeight;
      p.style.transform = `translate3d(${clamp(px + 28, 8, innerWidth - w - 8).toFixed(1)}px,${clamp(py - h / 2, 8, innerHeight - h - 8).toFixed(1)}px,0) rotate(${clamp((tx - px) * 0.04, -6, 6).toFixed(2)}deg)`;
    }
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);
}

// ───────── 换页:亮色幕布从下方升起盖住屏幕,写着要去的栏目,再向上揭开 ─────────
const curtain = () => document.getElementById('curtain');
function wordFor(path: string) {
  const words = JSON.parse(curtain()?.dataset.words || '{}') as Record<string, string>;
  const hit = Object.keys(words).filter((h) => (h === '/' ? path === '/' : path.startsWith(h))).sort((a, b) => b.length - a.length)[0];
  return hit ? words[hit] : '';
}
if (!calm) {
  document.addEventListener('astro:before-preparation', (e: any) => {
    const c = curtain();
    if (!c) return;
    c.querySelector('span')!.textContent = wordFor(new URL(e.to).pathname);
    c.classList.remove('out');
    c.classList.add('in');
    const load = e.loader;
    e.loader = async () => { await Promise.all([load(), new Promise((r) => setTimeout(r, 560))]); };
    // 这次换页中途被取消(比如还没换完就按了后退)时不会有 page-load,幕布要自己收起
    e.signal?.addEventListener('abort', lift);
  });
  const lift = () => {
    const c = curtain();
    if (!c?.classList.contains('in')) return;
    c.classList.replace('in', 'out');
    setTimeout(() => c.classList.remove('out'), 700);
  };
  document.addEventListener('astro:page-load', lift);
  addEventListener('pageshow', (e) => { if (e.persisted) curtain()?.classList.remove('in', 'out'); });
}
document.addEventListener('astro:after-swap', () => {
  document.querySelector('.peek')?.classList.remove('on');
  // 换页后的滚动位置由 Astro 决定(新页面回到顶部,后退时回到原来的位置),这里只让顺滑滚动跟上它
  lenis?.resize();
  lenis?.scrollTo(scrollY, { immediate: true, force: true });
});

// ───────── 深浅色切换:新主题从按钮处圆形铺开 ─────────
document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest?.('#theme-toggle') as HTMLElement | null;
  if (!btn) return;
  const apply = () => {
    const dark = root.classList.toggle('dark');
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
    dispatchEvent(new Event('themechange'));
  };
  const doc = document as any;
  if (!doc.startViewTransition || calm) { apply(); return; }
  const r = btn.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add('theme-anim');
  const vt = doc.startViewTransition(apply);
  vt.ready.then(() => {
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] }, { duration: 700, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => {});
  vt.finished.finally(() => root.classList.remove('theme-anim'));
});

// ───────── 滚动渐显 ─────────
function initReveal() {
  const els = document.querySelectorAll<HTMLElement>('.reveal:not(.in)');
  if (!('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('in'));
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.02 });
  els.forEach((e) => io.observe(e));
}

// ───────── 目录高亮 + 滑动标记 ─────────
let tocUpdate: (() => void) | null = null;
function initToc() {
  tocUpdate = null;
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.toc-link')];
  if (!links.length) return;
  const list = links[0].closest('ul') as HTMLElement;
  let marker = list.querySelector<HTMLElement>('.toc-marker');
  if (!marker) { marker = document.createElement('span'); marker.className = 'toc-marker'; list.append(marker); }
  const pairs = links.map((l) => [l, document.getElementById(l.dataset.slug!)] as const).filter(([, h]) => h);
  let current: HTMLAnchorElement | null = null;
  // 当前章节 = 最后一个已经滚过导航栏下沿的小标题
  tocUpdate = () => {
    let l = pairs[0]?.[0] ?? null;
    for (const [link, h] of pairs) if (h!.getBoundingClientRect().top < 140) l = link;
    if (!l || l === current) return;
    current = l;
    links.forEach((x) => x.classList.toggle('active', x === l));
    marker!.style.opacity = '1';
    marker!.style.transform = `translateY(${l.offsetTop}px)`;
    marker!.style.height = `${l.offsetHeight}px`;
  };
}

// ───────── 滚动联动:导航收起、阅读进度、回到顶部、大字漂移、粒子姿态 ─────────
let lastY = 0;
function onScroll() {
  const y = scrollY;
  const max = root.scrollHeight - innerHeight;
  // 往下滚时导航让开,往上滚一点就回来
  const nav = document.querySelector('.nav');
  if (nav) { if (y < 80 || y < lastY - 4) nav.classList.remove('hide'); else if (y > lastY + 4) nav.classList.add('hide'); }
  lastY = y;

  const bar = document.getElementById('read-progress');
  const art = document.querySelector<HTMLElement>('article');
  if (bar) {
    if (art?.querySelector('.prose')) {
      const r = art.getBoundingClientRect();
      bar.style.opacity = '1';
      bar.style.transform = `scaleX(${clamp((120 - r.top) / Math.max(1, r.height - innerHeight + 120))})`;
    } else bar.style.opacity = '0';
  }
  const top = document.getElementById('to-top');
  if (top) {
    top.classList.toggle('show', y > 480);
    top.style.setProperty('--p', String(max > 0 ? clamp(y / max) : 0));
  }
  if (!calm) {
    // 大字随滚动横向漂移;首页名字下沉得比页面慢
    document.querySelectorAll<HTMLElement>('[data-drift]').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      el.style.transform = `translate3d(${(((r.top + r.height / 2) / innerHeight - 0.5) * Number(el.dataset.drift)).toFixed(1)}px,0,0)`;
    });
    const name = document.querySelector<HTMLElement>('.hero-name');
    if (name && y < innerHeight * 1.2) name.style.transform = `translate3d(0,${(y * 0.32).toFixed(1)}px,0)`;
  }
  tocUpdate?.();
  storyUpdate?.();
  flowUpdate();
  poseUpdate();
}
let scrollRaf = 0;
const queueScroll = () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; onScroll(); }); };
addEventListener('scroll', queueScroll, { passive: true });
addEventListener('resize', queueScroll);
if (import.meta.env.DEV) (window as any).__fx = { onScroll };

// ───────── 小标题锚点 ─────────
function initAnchors() {
  document.querySelectorAll<HTMLElement>('.prose :is(h2, h3)[id]').forEach((h) => {
    if (h.querySelector('.h-anchor')) return;
    const a = document.createElement('a');
    a.className = 'h-anchor';
    a.href = '#' + h.id;
    a.textContent = '#';
    a.setAttribute('aria-label', '复制本节链接');
    h.append(a);
  });
}
function toast(text: string) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.classList.add('out'), 1400);
  setTimeout(() => t.remove(), 1800);
}

// ───────── 图片点击放大 ─────────
let zoom: { img: HTMLImageElement; clone: HTMLImageElement; shade: HTMLElement } | null = null;
function openZoom(img: HTMLImageElement) {
  const r = img.getBoundingClientRect();
  const shade = document.createElement('div');
  shade.className = 'zoom-shade';
  const clone = img.cloneNode() as HTMLImageElement;
  clone.removeAttribute('loading');
  clone.className = 'zoom-img';
  Object.assign(clone.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  document.body.append(shade, clone);
  img.style.visibility = 'hidden';
  zoom = { img, clone, shade };
  const pad = innerWidth < 640 ? 12 : 40;
  const s = Math.min((innerWidth - pad * 2) / r.width, (innerHeight - pad * 2) / r.height, 4);
  const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
  requestAnimationFrame(() => {
    shade.classList.add('on');
    clone.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
  });
}
function closeZoom() {
  if (!zoom) return;
  const { img, clone, shade } = zoom;
  zoom = null;
  // 页面可能滚动过,收回到图片现在的位置
  const r = img.getBoundingClientRect();
  Object.assign(clone.style, { left: r.left + 'px', top: r.top + 'px', transform: '' });
  shade.classList.remove('on');
  const done = () => { img.style.visibility = ''; clone.remove(); shade.remove(); };
  clone.addEventListener('transitionend', done, { once: true });
  setTimeout(done, 500);
}
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeZoom(); });
addEventListener('wheel', () => closeZoom(), { passive: true });
addEventListener('touchmove', () => closeZoom(), { passive: true });

document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (zoom) { e.preventDefault(); closeZoom(); return; }
  const img = t.closest?.('.prose img, .story-frame img') as HTMLImageElement | null;
  if (img && !img.closest('a')) { openZoom(img); return; }
  const flow = t.closest?.('.flow-svg') as SVGSVGElement | null;
  if (flow) { pickStep(flow, t.closest('[data-step]')); return; }
  const anchor = t.closest?.('.h-anchor') as HTMLAnchorElement | null;
  if (anchor) { navigator.clipboard?.writeText(anchor.href).then(() => toast('本节链接已复制'), () => {}); return; }
  if (t.closest?.('#to-top')) { if (lenis) lenis.scrollTo(0, { duration: 1.2 }); else scrollTo({ top: 0 }); }
});

// ───────── 归档热力图提示 ─────────
document.addEventListener('pointerover', (e) => {
  const cell = (e.target as HTMLElement).closest?.('.hm-cell[data-tip]') as HTMLElement | null;
  let tip = document.querySelector<HTMLElement>('.hm-tip');
  if (!cell) { tip?.classList.remove('on'); return; }
  if (!tip) { tip = document.createElement('div'); tip.className = 'hm-tip'; document.body.append(tip); }
  tip.replaceChildren();
  const d = document.createElement('b'); d.textContent = cell.dataset.date ?? '';
  tip.append(d);
  for (const line of (cell.dataset.tip ?? '').split('\n')) { const s = document.createElement('span'); s.textContent = line; tip.append(s); }
  const r = cell.getBoundingClientRect();
  tip.classList.add('on');
  const w = tip.offsetWidth;
  tip.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px';
  tip.style.top = r.top + scrollY - tip.offsetHeight - 10 + 'px';
});

// ───────── 项目详情滚动叙事:左边舞台固定,文字滚到哪张图,舞台就换哪张 ─────────
let storyUpdate: (() => void) | null = null;
function initStory() {
  storyUpdate = null;
  const el = document.querySelector<HTMLElement>('[data-story]');
  if (!el) return;
  const frames = el.querySelector<HTMLElement>('.story-frames')!;
  if (!el.dataset.built) {
    const imgs = [...el.querySelectorAll<HTMLImageElement>('article .prose img')];
    if (imgs.length < 2) return;
    el.dataset.built = '1';
    imgs.forEach((img, i) => {
      const fig = document.createElement('figure');
      fig.className = 'story-frame';
      const clone = img.cloneNode() as HTMLImageElement;
      clone.removeAttribute('loading');
      const cap = document.createElement('figcaption');
      cap.textContent = img.alt;
      fig.append(clone, cap);
      frames.append(fig);
      const mark = document.createElement('div');
      mark.className = 'story-mark';
      const b = document.createElement('b'); b.textContent = `图 ${i + 1}`;
      const t = document.createElement('span'); t.textContent = img.alt;
      mark.append(b, t);
      const src = (img.closest('p') ?? img) as HTMLElement;
      src.classList.add('story-src');
      src.before(mark);
    });
    el.classList.add('story-ready');
  }
  const figs = [...frames.children] as HTMLElement[];
  const marks = [...el.querySelectorAll<HTMLElement>('.story-mark')];
  const num = el.querySelector<HTMLElement>('.story-num')!;
  const bar = el.querySelector<HTMLElement>('.story-bar')!;
  let cur = -1;
  storyUpdate = () => {
    let idx = 0;
    marks.forEach((m, i) => { if (m.getBoundingClientRect().top < innerHeight * 0.55) idx = i; });
    if (idx === cur) return;
    cur = idx;
    figs.forEach((f, i) => { f.classList.toggle('on', i === idx); f.classList.toggle('past', i < idx); });
    marks.forEach((m, i) => m.classList.toggle('on', i === idx));
    num.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(figs.length).padStart(2, '0')}`;
    bar.style.setProperty('--sp', String((idx + 1) / figs.length));
  };
}

// ───────── 流程图逐步点亮:把带 data-step 的 SVG 内联进来,随滚动一步步亮起 ─────────
const FLOW_HINT = '往下滚动,流程会一步步亮起;点任意一步可以单独看。';
async function initFlow() {
  if (calm) return;
  const imgs = document.querySelectorAll<HTMLImageElement>('article .prose img[src$=".svg"], .story-frame img[src$=".svg"]');
  for (const img of imgs) {
    try {
      const text = await (await fetch(img.src)).text();
      if (!text.includes('data-step') || !img.isConnected) continue;
      const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement as unknown as SVGSVGElement;
      if (svg.nodeName !== 'svg') continue;
      svg.classList.add('flow-svg');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', img.alt);
      svg.querySelectorAll('[data-arrow]').forEach((a) => a.setAttribute('pathLength', '100'));
      const cap = document.createElement('p');
      cap.className = 'flow-cap';
      cap.textContent = FLOW_HINT;
      const inStage = img.closest('.story-frame');
      if (inStage) inStage.querySelector('figcaption')?.replaceWith(cap);
      img.replaceWith(svg);
      if (!inStage) svg.after(cap);
    } catch { /* 取不到就保留原图 */ }
  }
  flowUpdate();
}
function flowUpdate() {
  document.querySelectorAll<SVGSVGElement>('.flow-svg').forEach((svg) => {
    const steps = svg.querySelectorAll('[data-step]');
    let p: number;
    const frame = svg.closest('.story-frame');
    if (frame) {
      // 舞台里的流程图:按读者在这一段文字里滚了多远来点亮
      const marks = [...document.querySelectorAll<HTMLElement>('.story-mark')];
      const i = [...frame.parentElement!.children].indexOf(frame);
      const top = marks[i]?.getBoundingClientRect().top ?? 0;
      const next = marks[i + 1]?.getBoundingClientRect().top ?? top + innerHeight;
      p = clamp(((innerHeight * 0.55 - top) / Math.max(1, next - top)) * 1.5);
    } else {
      const r = svg.getBoundingClientRect();
      p = clamp((innerHeight * 0.92 - r.top) / (innerHeight * 0.7));
    }
    if (root.scrollHeight - innerHeight - scrollY < 4) p = 1;
    const n = Math.round(p * steps.length);
    steps.forEach((s) => s.classList.toggle('lit', Number((s as HTMLElement).dataset.step) <= n));
    svg.querySelectorAll<HTMLElement>('[data-arrow]').forEach((a) => a.classList.toggle('lit', Number(a.dataset.arrow) + 1 <= n));
  });
}
function pickStep(svg: SVGSVGElement, step: Element | null) {
  const cap = (svg.closest('.story-frame')?.querySelector('.flow-cap') ?? svg.nextElementSibling) as HTMLElement | null;
  const same = step?.classList.contains('pick');
  svg.querySelectorAll('.pick').forEach((s) => s.classList.remove('pick'));
  if (!step || same || !step.classList.contains('lit')) {
    svg.classList.remove('focus');
    if (cap?.classList.contains('flow-cap')) cap.textContent = FLOW_HINT;
    return;
  }
  step.classList.add('pick');
  svg.classList.add('focus');
  if (!cap?.classList.contains('flow-cap')) return;
  const texts = [...step.querySelectorAll('text')];
  const title = texts[0]?.textContent ?? '';
  const chip = texts.find((t) => t.getAttribute('text-anchor') === 'middle');
  const body = texts.slice(1).filter((t) => t !== chip).map((t) => t.textContent).join('');
  cap.replaceChildren();
  const b = document.createElement('b'); b.textContent = title;
  cap.append(b, `:${body}${chip ? `(${chip.textContent})` : ''}`);
}

function boot() {
  initField();
  initIntro();
  initStory();
  initFlow();
  initReveal();
  initToc();
  initAnchors();
}
// 首个页面在脚本就绪时立刻初始化:page-load 要等图片和字体全部下载完才来,
// 网慢时入场页和渐显的内容会一直空着。之后每次换页由 page-load 负责。
let bootedBody: HTMLElement | null = null;
function start() {
  // 换页会换掉整个 body:只有 body 没换过(同一个页面的 page-load 迟到)才跳过初始化
  if (bootedBody !== document.body) { bootedBody = document.body; boot(); }
  lenis?.resize();
  lastY = 0;
  onScroll();
}
start();
document.addEventListener('astro:page-load', start);
