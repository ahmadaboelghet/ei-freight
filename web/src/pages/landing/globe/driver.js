// SPA-safe page driver: maps scroll to the 3D timeline and runs the DOM motion.
import { World, IDX } from './world.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

let world = null;
let holds = [];
let root = null;
let copy = null;
let failed = false;
let last = 0;
let layoutKey = '';
const seen = new Set();
let io = null;
let rafId = 0;
let listenersAbort = null;
let starting = false;
let generation = 0;
let authOpen = false;
let pausedForAuth = false;
let tilt = null;
let hold = null;
const pr = {};

function hasHardwareWebGL() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    let isSoftware = false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|software|microsoft basic render/i.test(renderer)) {
        isSoftware = true;
      }
    }
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return !isSoftware;
  } catch {
    return false;
  }
}

const $ = (s, r = document) => (r ? r.querySelector(s) : null);
const $$ = (s, r = document) => (r ? [...r.querySelectorAll(s)] : []);

function canvasEl() {
  let c = $('#lp3-canvas');
  if (!c) {
    c = document.createElement('canvas');
    c.id = 'lp3-canvas';
    c.setAttribute('aria-hidden', 'true');
    document.body.prepend(c);
  }
  return c;
}

function layout() {
  if (!root) {
    holds = [];
    return;
  }
  const y = scrollY;
  const vh = innerHeight;
  const max = Math.max(0, document.documentElement.scrollHeight - vh);
  const box = (s) => {
    const el = $(s, root);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { a: r.top + y, h: r.height };
  };
  const out = [];
  const put = (id, a, b) => out.push({ i: IDX[id], a: clamp(a, 0, max), b: clamp(b, 0, max) });
  const pinned = (sel, n, ids) => {
    const b = box(sel);
    if (!b) return;
    const step = (b.h - vh) / n;
    for (let k = 0; k < n; k++) {
      put(ids(k), b.a + step * (k + (k ? 0.3 : 0)), b.a + step * (k + (k === n - 1 ? 1 : 0.7)));
    }
  };
  const P = box('#lp-provide');
  const W = box('#lp-why');
  const V = box('#lp-providers');
  const F = box('#lp-faq');
  const E = box('#lp-closing');
  if (!P || !W || !V || !F || !E) {
    holds = [];
    return;
  }
  put('hero', 0, vh * 0.12);
  pinned('#lp-mid', 2, (k) => 'mid' + k);
  put('provide', P.a - vh * 0.05, P.a + P.h - vh);
  put('why', W.a - vh * 0.25, W.a + W.h - vh * 0.8);
  pinned('#lp-how', 5, (k) => 'how' + k);
  put('prov', V.a - vh * 0.05, V.a + V.h - vh * 0.9);
  pinned('#lp-modes', 3, (k) => 'mode' + k);
  put('faq', F.a - vh * 0.2, F.a + F.h - vh * 0.9);
  put('end', Math.min(E.a - vh * 0.1, max), max);
  for (let k = 1; k < out.length; k++) {
    out[k].a = Math.max(out[k].a, out[k - 1].b);
    out[k].b = Math.max(out[k].b, out[k].a);
  }
  holds = out;
}

function goalAt(y) {
  for (let k = 0; k < holds.length; k++) {
    const h = holds[k];
    if (y <= h.b) {
      if (y >= h.a || k === 0) return h.i;
      const p = holds[k - 1];
      return p.i + ((y - p.b) / Math.max(1, h.a - p.b)) * (h.i - p.i);
    }
  }
  return holds.length ? holds[holds.length - 1].i : 0;
}

function pinnedState(sel) {
  if (!root) return;
  const s = $(sel, root);
  if (!s) return;
  const n = +s.dataset.steps;
  if (!n) return;
  const r = s.getBoundingClientRect();
  const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
  const k = Math.min(n - 1, Math.floor(p * n));
  s.style.setProperty('--p', p.toFixed(4));
  s.style.setProperty(
    '--e',
    clamp(Math.min(1 - r.top / (innerHeight * 0.6), (r.bottom - innerHeight * 0.6) / (innerHeight * 0.4))).toFixed(3)
  );
  if (+s.dataset.at !== k) {
    s.dataset.at = k;
    $$('[data-step]', s).forEach((e) => {
      const on = +e.dataset.step === k;
      e.classList.toggle('on', on);
      e.classList.toggle('past', +e.dataset.step < k);
      if (e.tagName === 'BUTTON') {
        if (on) e.setAttribute('aria-current', 'step');
        else e.removeAttribute('aria-current');
      }
    });
  }
}

function sync() {
  if (!root) return;
  const h = $('.lp-header', root);
  if (h) h.classList.toggle('scrolled', scrollY > innerHeight * 0.7);
  pinnedState('#lp-mid');
  pinnedState('#lp-how');
  pinnedState('#lp-modes');
  const pv = $('#lp-provide', root);
  if (pv) {
    const r = pv.getBoundingClientRect();
    pv.style.setProperty('--p', clamp(-r.top / Math.max(1, r.height - innerHeight)).toFixed(4));
    pv.style.setProperty('--h', clamp(1.3 - r.top / (innerHeight * 0.16)).toFixed(3));
  }
  const hero = $('.lp3-hero', root);
  if (hero) hero.style.setProperty('--p', clamp(scrollY / innerHeight).toFixed(4));
}

function anchors() {
  if (!world || !root) return;
  const provIn = $('.lp3-prov-in', root);
  if (!provIn) return;
  const near = Math.abs(world.T - IDX.prov) < 0.3 && innerWidth > 1100;
  let top = null;
  const col = provIn.getBoundingClientRect();
  const rtl = document.documentElement.dir === 'rtl';
  $$('[data-anchor]', root).forEach((e) => {
    e.classList.toggle('on', near);
    if (!near) return;
    const v = world.anchor(e.dataset.anchor);
    world.project(v, pr);
    const w = e.offsetWidth;
    const hh = e.offsetHeight;
    const pad = 24;
    const x = clamp(
      pr.x + 34,
      rtl ? col.right + pad : pad,
      (rtl ? innerWidth : col.left) - w - pad
    );
    const y = clamp(pr.y - hh - (e.dataset.anchor === 'hero' ? 74 : 26), 84, innerHeight - hh - pad);
    const hit =
      top && Math.abs(x - top.x) < top.w + 16 && Math.abs(y - top.y) < top.h + 16
        ? top.y + top.h + 16
        : y;
    top = { x, y: hit, w: Math.max(w, 180), h: hh };
    e.style.transform = `translate(${x.toFixed(1)}px,${hit.toFixed(1)}px)`;
  });
}

function freeAreas() {
  if (!root) return null;
  const rel = (s) => {
    const el = $(s, root);
    return el ? el.getBoundingClientRect() : null;
  };
  const top = (e, p) => (e && p ? e.getBoundingClientRect().top - p.top : 0);
  const bot = (e, p) => (e && p ? e.getBoundingClientRect().bottom - p.top : 0);
  const H = rel('.lp3-hero');
  const W = rel('#lp-how .lp3-pin');
  const V = rel('#lp-providers');
  if (!H || !W || !V) return null;
  const how = [bot($('#lp-how .lp3-head', root), W) + 4, top($('#lp-how .lp3-steps', root), W) - 4];
  return {
    hero: [bot($('.lp3-hero .lp3-ctas', root), H) + 6, top($('.lp3-strip', root), H)],
    how0: how,
    how1: how,
    how2: how,
    how3: how,
    how4: how,
    prov: [72, Math.min(top($('.lp3-prov-in', root), V), innerHeight * 0.62)],
  };
}

function heroAt(e, w = world) {
  return (
    !!w &&
    !failed &&
    w.T < 0.3 &&
    w.intro > 0.7 &&
    !w.authOn &&
    e.target.closest &&
    e.target.closest('.lp3-hero') &&
    !e.target.closest('a,button,h1,p,li,.lp3-strip,.lp3-spin,.lp3-hero-b') &&
    w.hits(e.clientX, e.clientY)
  );
}

function spinLabel() {
  if (!root || !world) return;
  const g = $('.lp3-spin', root);
  if (!g) return;
  const away = Math.abs(world.orbit.toYaw) + Math.abs(world.orbit.toTilt) > 0.12;
  const b = $('[data-spin="0"]', g);
  const p = $('p', g);
  if (!b || !p) return;
  if (b.hidden === away) {
    if (!away && document.activeElement === b) {
      const btn = $('[data-spin="1"]', g);
      if (btn) btn.focus({ preventScroll: true });
    }
    b.hidden = !away;
    p.hidden = away;
  }
}

function tick(now) {
  if (!listenersAbort) return;
  rafId = requestAnimationFrame(tick);
  root = $('.lp3');
  const c = $('#lp3-canvas');
  if (c) c.style.display = root && !failed ? '' : 'none';
  if (!root || document.hidden) {
    last = now;
    return;
  }
  const key = innerWidth + 'x' + innerHeight + ':' + root.offsetHeight + document.documentElement.dir;
  if (key !== layoutKey) {
    layoutKey = key;
    layout();
    if (world) world.resize();
  }
  sync();
  if (!world) {
    last = now;
    return;
  }
  world.midText = Math.max(
    0,
    ...$$('#lp-mid .lp3-mid-steps p', root).map((p) => {
      let y = p.offsetHeight;
      let e = p;
      while (e && !e.classList.contains('lp3-pin')) {
        y += e.offsetTop;
        e = e.offsetParent;
      }
      return y;
    })
  );
  const ph = $('.lp3-provide-head', root);
  world.headBottom = ph ? ph.getBoundingClientRect().bottom : 0;
  if (world.port) {
    const fa = freeAreas();
    if (fa) world.free = fa;
  } else {
    world.textBoxes =
      world.T < 1
        ? $$('.lp3-hero .w,.lp3-hero .lp3-lead,.lp3-hero .lp-btn,.lp3-checks li,.lp3-spin', root).map((e) => {
            const r = e.getBoundingClientRect();
            return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height];
          })
        : null;
  }
  const et = $('#lp-close-title', root);
  world.endTop = et ? et.getBoundingClientRect().top : 0;
  world.goal = goalAt(scrollY);
  const isAuth = authOpen || document.body.classList.contains('spider-modal-open');
  world.authOn = isAuth;
  if (isAuth) {
    if (!pausedForAuth) {
      world.frame(Math.max(0.001, (now - last) / 1000));
      pausedForAuth = true;
    }
    last = now;
    anchors();
    spinLabel();
    return;
  }
  pausedForAuth = false;
  world.frame(Math.max(0.001, (now - last) / 1000));
  last = now;
  anchors();
  spinLabel();
}

function reveal() {
  if (!root) return;
  const els = $$('[data-rv]', root);
  const show = (e) => {
    e.classList.add('in');
    if (e.dataset.rvKey) seen.add(e.dataset.rvKey);
  };
  els.forEach((e, i) => {
    e.dataset.rvKey = String(i);
    if (seen.has(String(i)) || reduced) e.classList.add('in', 'now');
  });
  if (io) io.disconnect();
  io = new IntersectionObserver(
    (en) =>
      en.forEach((x) => {
        if (x.isIntersecting) {
          io?.unobserve(x.target);
          show(x.target);
        }
      }),
    { threshold: 0.2, rootMargin: '0px 0px -8% 0px' }
  );
  els.filter((e) => !e.classList.contains('in')).forEach((e) => io?.observe(e));
}

function attachListeners() {
  if (listenersAbort) return;
  listenersAbort = new AbortController();
  const { signal } = listenersAbort;

  window.addEventListener(
    'pointermove',
    (e) => {
      if (world && e.pointerType !== 'touch' && !reduced && !hold) {
        world.pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1, 0);
      }
      const t =
        !reduced &&
        e.pointerType === 'mouse' &&
        e.target &&
        e.target.closest &&
        e.target.closest('.lp3 [data-tilt]');
      if (tilt && tilt !== t) {
        tilt.style.removeProperty('--rx');
        tilt.style.removeProperty('--ry');
      }
      tilt = t || null;
      if (t) {
        const r = t.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        t.style.setProperty('--ry', ((x - 0.5) * 9).toFixed(2) + 'deg');
        t.style.setProperty('--rx', ((0.5 - y) * 9).toFixed(2) + 'deg');
        t.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        t.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      }
    },
    { passive: true, signal }
  );

  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button || !e.isPrimary || !heroAt(e)) return;
      const heroEl = $('.lp3-hero', root);
      if (!heroEl) return;
      hold = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: 0, vy: 0, at: e.timeStamp, el: heroEl };
      world.grab(true);
      hold.el.classList.add('spinning');
      try {
        hold.el.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already released */
      }
      if (e.pointerType === 'mouse') e.preventDefault();
    },
    { signal }
  );

  window.addEventListener(
    'pointermove',
    (e) => {
      if (!hold) {
        if (e.pointerType === 'mouse' && root) {
          const h = $('.lp3-hero', root);
          if (h && scrollY < innerHeight) h.classList.toggle('can-spin', !!heroAt(e));
        }
        return;
      }
      if (e.pointerId !== hold.id || !world) return;
      const dx = e.clientX - hold.x;
      const dy = e.clientY - hold.y;
      const dt = Math.max(1, e.timeStamp - hold.at);
      world.spin(dx, dy);
      hold.vx = hold.vx * 0.6 + (dx / dt) * 0.4;
      hold.vy = hold.vy * 0.6 + (dy / dt) * 0.4;
      hold.x = e.clientX;
      hold.y = e.clientY;
      hold.at = e.timeStamp;
    },
    { signal }
  );

  const drop = (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    if (world) {
      world.grab(false);
      if (e.type === 'pointerup' && !reduced && e.timeStamp - hold.at < 80) {
        world.spin(hold.vx * 260, hold.vy * 160);
      }
    }
    hold.el.classList.remove('spinning');
    hold = null;
  };
  window.addEventListener('pointerup', drop, { signal });
  window.addEventListener('pointercancel', drop, { signal });

  document.addEventListener(
    'click',
    (e) => {
      const b = e.target && e.target.closest && e.target.closest('.lp3 [data-spin]');
      if (!b || !world) return;
      const d = +b.dataset.spin;
      if (d) world.orbit.toYaw += d * 0.7;
      else world.spinHome();
    },
    { signal }
  );

  document.addEventListener(
    'click',
    (e) => {
      const b = e.target && e.target.closest && e.target.closest('.lp3 [data-goto]');
      if (!b) return;
      const s = b.closest('[data-steps]');
      if (!s) return;
      const n = +s.dataset.steps;
      const k = +b.dataset.goto;
      const r = s.getBoundingClientRect();
      const y = r.top + scrollY + ((r.height - innerHeight) / n) * (k + 0.5);
      scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    },
    { signal }
  );
}

async function start(gen) {
  if (starting || failed || world) return;
  if (!hasHardwareWebGL()) {
    failed = true;
    starting = false;
    document.documentElement.classList.add('lp3-flat', 'lp3-ready');
    return;
  }
  starting = true;
  let w = null;
  try {
    const canvas = canvasEl();
    w = new World(canvas, { reduced });
    await w.load();
  } catch (e) {
    if (gen !== generation) {
      try {
        w?.renderer?.dispose();
      } catch {
        /* ignore */
      }
      starting = false;
      return;
    }
    failed = true;
    world = null;
    starting = false;
    console.warn('3D scene unavailable, showing the flat version.', e);
    document.documentElement.classList.add('lp3-flat', 'lp3-ready');
    return;
  }

  if (gen !== generation) {
    try {
      w.renderer?.dispose();
    } catch {
      /* ignore */
    }
    starting = false;
    return;
  }

  try {
    await Promise.race([
      Promise.all(
        ['600 40px Alexandria', '700 40px Alexandria', '800 40px Alexandria'].map((f) =>
          document.fonts.load(f, 'Aأ1')
        )
      ),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* system fonts are used on the 3D cards */
  }

  if (gen !== generation) {
    try {
      w.renderer?.dispose();
    } catch {
      /* ignore */
    }
    starting = false;
    return;
  }

  if (copy) w.setCopy(copy);
  const c0 = copy;
  canvasEl().addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      if (gen !== generation) return;
      failed = true;
      document.documentElement.classList.add('lp3-flat');
    },
    listenersAbort ? { signal: listenersAbort.signal } : undefined
  );

  try {
    await w.renderer.compileAsync(w.scene, w.camera);
  } catch (e) {
    console.warn('Shader warm-up skipped.', e);
  }

  if (gen !== generation || failed) {
    try {
      w.renderer?.dispose();
    } catch {
      /* ignore */
    }
    starting = false;
    return;
  }

  world = w;
  starting = false;
  if (copy && copy !== c0) world.setCopy(copy);
  world.goal = root && holds.length ? goalAt(scrollY) : 0;
  world.T = world.goal;
  if (world.T > 0.5) world.intro = 1;
  document.documentElement.classList.add('lp3-ready');
}

export function mountLandingGlobe(c) {
  root = $('.lp3');
  const langChanged = !copy || copy.rtl !== c.rtl;
  copy = c;
  layoutKey = '';
  $$('[data-steps]', root).forEach((s) => delete s.dataset.at);
  reveal();
  if (world && langChanged) world.setCopy(c);
  attachListeners();
  layout();
  sync();
  if (!rafId) {
    last = performance.now();
    rafId = requestAnimationFrame(tick);
  }
  void start(generation);
}

export function setLandingGlobeAuthOpen(isOpen) {
  authOpen = Boolean(isOpen);
  if (world) {
    world.authOn = authOpen || document.body.classList.contains('spider-modal-open');
  }
}

export function unmountLandingGlobe() {
  generation += 1;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  if (listenersAbort) {
    listenersAbort.abort();
    listenersAbort = null;
  }
  if (io) {
    io.disconnect();
    io = null;
  }
  if (hold) {
    hold.el.classList.remove('spinning');
    hold = null;
  }
  if (tilt) {
    tilt.style.removeProperty('--rx');
    tilt.style.removeProperty('--ry');
    tilt = null;
  }
  if (world) {
    try {
      world.renderer?.dispose();
    } catch {
      /* ignore */
    }
    world = null;
  }
  starting = false;
  failed = false;
  layoutKey = '';
  holds = [];
  root = null;
  authOpen = false;
  pausedForAuth = false;
  const c = $('#lp3-canvas');
  if (c) c.remove();
  document.documentElement.classList.remove('lp3-ready', 'lp3-flat');
}
