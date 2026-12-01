// The pointer's two effects, drawn on one canvas that sleeps whenever it is empty:
// - mouse and pen get a bamboo-leaf cursor with a gold brush trail. The leaf sits exactly on the pointer
//   (no lag, so aiming stays true); only the stroke behind it takes its time.
// - every click or tap lets fall a drop of water: it lands, splashes and spreads rings across the pond.
// Reduced motion keeps the leaf and drops both effects.
const cursor = document.querySelector<HTMLElement>('.cursor');
const canvas = document.querySelector<HTMLCanvasElement>('.trail');
const ctx = canvas?.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const forced = matchMedia('(forced-colors: active)');

if (cursor && canvas && ctx && !forced.matches) {
  const root = document.documentElement;
  const LIFE = 480; // ms a point of the stroke lasts
  const FALL = 150; // ms the drop is in the air
  const SPLASH = 1150; // ms from release until the water is still
  type Pt = { x: number; y: number; t: number };
  let trail: Pt[] = [];
  let drops: Pt[] = [];
  let raf = 0;
  let gold = '#bd9230';
  let water = '#3f5b29';
  let press: { x: number; y: number; id: number } | null = null;

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  /** One side of the stroke: each point pushed out along the normal by a width that thins with age. */
  const edge = (now: number, offset: (k: number) => number) =>
    trail.map((p, i) => {
      const a = trail[Math.max(i - 1, 0)], b = trail[Math.min(i + 1, trail.length - 1)];
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const o = offset(Math.max(0, 1 - (now - p.t) / LIFE));
      return [p.x - (dy / len) * o, p.y + (dx / len) * o] as const;
    });

  const stroke = (now: number) => {
    if (trail.length < 2) return;
    ctx.fillStyle = ctx.strokeStyle = gold;
    const left = edge(now, (k) => 6 * k * k);
    const right = edge(now, (k) => -6 * k * k);
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.fill();
    // one stray bristle beside the stroke, so it reads as a dry brush rather than a ribbon
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1;
    ctx.beginPath();
    edge(now, (k) => 9.5 * k).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };

  /** A bead of water with its point trailing upwards. */
  const bead = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y - r * 2.6);
    ctx.quadraticCurveTo(x + r * 0.4, y - r * 1.2, x + r, y);
    ctx.arc(x, y, r, 0, Math.PI);
    ctx.quadraticCurveTo(x - r * 0.4, y - r * 1.2, x, y - r * 2.6);
    ctx.fill();
  };

  const drop = (p: Pt, now: number) => {
    const age = now - p.t;
    ctx.fillStyle = ctx.strokeStyle = water;
    if (age < FALL) {
      const k = age / FALL;
      ctx.globalAlpha = 0.4 + 0.5 * k;
      bead(p.x, p.y - 34 * (1 - k * k), 4);
      return;
    }
    const since = age - FALL;
    const whole = SPLASH - FALL;
    // three rings, one after another, flattened as if seen across a pond
    for (let i = 0; i < 3; i++) {
      const k = (since - i * 130) / (whole - 260);
      if (k <= 0 || k >= 1) continue;
      const r = 4 + (44 - i * 8) * (1 - (1 - k) ** 3);
      ctx.globalAlpha = (0.8 - i * 0.2) * (1 - k);
      ctx.lineWidth = 2 - k;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // the splash: small beads thrown up that fall back to the surface
    const s = since / 420;
    if (s >= 1) return;
    ctx.globalAlpha = 0.85 * (1 - s * s);
    for (let i = 0; i < 6; i++) {
      const side = (i - 2.5) / 2.5; // -1 … 1
      const height = 26 - Math.abs(side) * 12;
      ctx.beginPath();
      ctx.arc(p.x + side * 24 * s, p.y - height * 4 * s * (1 - s), 2.2 * (1 - s * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const draw = (now: number) => {
    // read every frame: the tokens fade under a moving pointer (day, night, blood moon), so any cached colour goes stale
    const cs = getComputedStyle(root);
    gold = cs.getPropertyValue('--gold').trim() || gold;
    water = cs.getPropertyValue('--green').trim() || water;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    trail = trail.filter((p) => now - p.t < LIFE);
    drops = drops.filter((p) => now - p.t < SPLASH);
    stroke(now);
    for (const p of drops) drop(p, now);
    ctx.globalAlpha = 1;
    // the loop rests as soon as nothing is left to fade
    raf = trail.length || drops.length ? requestAnimationFrame(draw) : 0;
  };

  const wake = () => {
    if (!raf) raf = requestAnimationFrame(draw);
  };

  const release = (x: number, y: number) => {
    if (reduce.matches) return;
    drops.push({ x, y, t: performance.now() });
    wake();
  };

  const hide = () => {
    root.classList.remove('has-cursor');
    trail = [];
  };

  const stateFor = (el: EventTarget | null) => {
    if (!(el instanceof Element)) return '';
    if (el.closest('pre, input, textarea, [contenteditable]') && !el.closest('button, a')) return 'text';
    return el.closest('a, button, summary, label, [role="button"]') || el.closest('.work li') ? 'link' : '';
  };

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return hide();
    root.classList.add('has-cursor');
    cursor.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    cursor.dataset.state = stateFor(e.target);
    if (reduce.matches || cursor.dataset.state === 'text') return;
    trail.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    wake();
  }, { passive: true });
  // content can slide under a still pointer while scrolling
  addEventListener('pointerover', (e) => (cursor.dataset.state = stateFor(e.target)), { passive: true });

  addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.pointerType === 'touch') {
      // a finger may be starting a scroll, so a tap is only known when it lifts without travelling
      press = { x: e.clientX, y: e.clientY, id: e.pointerId };
      return hide();
    }
    cursor.dataset.down = '';
    release(e.clientX, e.clientY);
  }, { passive: true });
  addEventListener('pointerup', (e) => {
    delete cursor.dataset.down;
    if (press && press.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 12) release(e.clientX, e.clientY);
    press = null;
  }, { passive: true });
  addEventListener('pointercancel', () => { delete cursor.dataset.down; press = null; }, { passive: true });

  // leaving the window
  document.addEventListener('pointerout', (e) => { if (!e.relatedTarget && e.pointerType !== 'touch') hide(); });
  addEventListener('blur', hide);
  addEventListener('resize', resize, { passive: true });
  resize();
}
