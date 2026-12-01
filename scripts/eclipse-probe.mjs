// Usage: npm run build && npm run preview, then: node scripts/eclipse-probe.mjs [url]
// Needs Google Chrome (set CHROME to its path) and a Node with a global WebSocket. Takes about two minutes.
// Drives headless Chrome with real mouse input and tests the assumptions the blood moon relies on.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const URL_ = process.argv[2] ?? 'http://localhost:4321/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = mkdtempSync(join(tmpdir(), 'probe-'));
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--user-data-dir=${dir}`, '--remote-debugging-port=0',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
let port;
for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n'); } catch {} }
const ws = new WebSocket(`ws://127.0.0.1:${port[0]}${port[1]}`);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); const errors = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id) { const [ok, no] = pending.get(d.id); pending.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); }
  else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.text);
};
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { pending.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params, sessionId })); });

// Runs in the page before its own scripts: record what each canvas really paints with.
const SPY = `
  try { localStorage.setItem('theme', 'dark'); } catch {}
  window.__paint = {};
  const P = CanvasRenderingContext2D.prototype;
  for (const fn of ['fill', 'stroke']) { const o = P[fn]; P[fn] = function (...a) {
    if (this.canvas.className === 'trail' && typeof this[fn + 'Style'] === 'string') window.__paint[fn === 'fill' ? 'trail' : 'ring'] = this[fn + 'Style'];
    return o.apply(this, a); }; }
  const G = CanvasGradient.prototype, add = G.addColorStop;
  G.addColorStop = function (at, c) { if (at === 0) window.__paint.firefly = c; return add.call(this, at, c); };
  window.__rgb = (c) => { const x = document.createElement('canvas').getContext('2d'); x.canvas.width = x.canvas.height = 1; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
  window.__tok = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  window.__same = (a, b) => !!a && __rgb(a).slice(0, 3).every((v, i) => Math.abs(v - __rgb(b)[i]) <= 3);
  window.__state = () => ({ theme: document.documentElement.dataset.theme, eclipse: 'eclipse' in document.documentElement.dataset });
`;

async function page({ width = 1280, height = 800, reduced = false } = {}) {
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s('Page.enable'); await s('Runtime.enable');
  await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  if (reduced) await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await s('Page.addScriptToEvaluateOnNewDocument', { source: SPY });
  await s('Page.navigate', { url: URL_ });
  await sleep(1500);
  const ev = async (expr) => { const r = await s('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  let x = 100;
  const mouse = (type, px, py, extra = {}) => s('Input.dispatchMouseEvent', { type, x: px, y: py, pointerType: 'mouse', ...extra });
  const move = () => { x = x > 600 ? 100 : x + 23; return mouse('mouseMoved', x, 600 + (x % 46)); };
  // keep the pointer moving (the trail loop never rests) for ms
  const wiggle = async (ms) => { const end = Date.now() + ms; while (Date.now() < end) { await move(); await sleep(60); } };
  const center = (sel) => ev(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2]})()`);
  const click = async (sel) => { const [px, py] = await center(sel); await mouse('mouseMoved', px, py); await mouse('mousePressed', px, py, { button: 'left', clickCount: 1 }); await mouse('mouseReleased', px, py, { button: 'left', clickCount: 1 }); };
  const until = async (expr, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(expr)) return (Date.now() - t) / 1000; await sleep(100); } return null; };
  const eclipse = () => until('__state().eclipse', 14000);
  const noEclipse = () => until('!__state().eclipse', 28000);
  return { ev, mouse, move, wiggle, center, click, until, eclipse, noEclipse, s };
}

// a sleeping laptop or a dead browser must not leave the run hanging; timings across a sleep are meaningless anyway
const started = Date.now();
setInterval(() => {
  if (Date.now() - started < 300_000) return;
  console.error('probe timed out after 5 minutes (did the machine sleep?)');
  chrome.kill(); process.exit(2);
}, 5000).unref();

const results = [];
const record = (id, invariant, holds, evidence) => results.push({ id, invariant, verdict: holds === null ? 'INFO' : holds ? 'HOLDS' : 'BROKEN', evidence });
const paint = (p, key, token) => p.ev(`({painted: __paint.${key}, token: __tok('${token}'), same: __same(__paint.${key}, __tok('${token}'))})`);
const fmt = (o) => `painted ${o.painted}, token ${o.token}`;

// --- tracer across the two ends of an eclipse ---
async function tracer() {
  const p = await page();
  await p.eclipse(); await sleep(800); // early in the 4.5s fade
  await p.wiggle(7000);
  let t = await paint(p, 'trail', '--gold');
  record('T1', 'trail colour follows --gold when the pointer starts moving during the fade in', t.same, fmt(t));
  await p.mouse('mousePressed', 300, 600, { button: 'left', clickCount: 1 }); await p.mouse('mouseReleased', 300, 600, { button: 'left', clickCount: 1 });
  await p.wiggle(700);
  let d = await paint(p, 'ring', '--green');
  record('T2', 'water drop colour follows --green while the pointer keeps moving', d.same, fmt(d));
  await sleep(1500); await p.wiggle(600);
  t = await paint(p, 'trail', '--gold');
  record('T3', 'control: after the pointer rests, the next trail is the current colour', t.same, fmt(t));
  // keep moving across the end of the hold
  const end = Date.now() + 30000;
  while (Date.now() < end && (await p.ev('__state().eclipse'))) await p.wiggle(500);
  await p.wiggle(7000);
  t = await paint(p, 'trail', '--gold');
  record('T4', 'trail returns to night gold after the eclipse ends while the pointer keeps moving', t.same, fmt(t));
}

// --- tracer across a plain theme toggle (behaviour that predates the blood moon) ---
async function tracerTheme() {
  const p = await page();
  await p.click('#theme'); await p.wiggle(4000);
  const t = await paint(p, 'trail', '--gold');
  record('T5', 'trail colour follows --gold after a day/night toggle with the pointer kept moving', t.same, fmt(t));
}

// --- timing and re-arming ---
async function rearm() {
  const p = await page();
  const first = await p.eclipse();
  const t0 = Date.now();
  await sleep(3000); await p.move(); // one nudge during the eclipse, then still
  await p.noEclipse();
  record('R1', 'the eclipse holds for 25s', Math.abs((Date.now() - t0) / 1000 - 25) < 1, `held ${((Date.now() - t0) / 1000).toFixed(1)}s (started ${first}s after load wait)`);
  const again = await p.until('__state().eclipse', 20000);
  record('R2', 'after activity during an eclipse, 10s of stillness afterwards brings another', again !== null, again === null ? 'no eclipse within 20s of stillness' : `came after ${again}s`);
  await p.noEclipse(); // let the second one run out untouched
  const loop = await p.until('__state().eclipse', 15000);
  record('R4', 'an untouched page does not loop from one eclipse into the next', loop === null, loop === null ? 'none within 15s' : `another after ${loop}s`);
  await p.move();
  const c = await p.eclipse();
  record('R3', 'control: activity after the eclipse re-arms it', c !== null && c > 9, `came ${c}s after the nudge`);
}

// --- scroll away, then toggle to day and back ---
async function scrollAndReset() {
  const p = await page();
  const tokens = `['--bg','--surface','--line','--text','--muted','--green','--green-soft','--gold','--gold-ink','--brown','--accent','--on-accent','--sun','--halo','--leaf','--bark','--ink','--code-bg','--accent-soft','--gold-wash'].map(n=>__tok(n)).join('|')`;
  const night = await p.ev(tokens);
  await p.click('#theme'); await sleep(2500);
  const day = await p.ev(tokens);
  await p.click('#theme'); await sleep(500); await p.move();
  await p.eclipse(); await sleep(5500);
  await p.s('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 600, y: 400, deltaX: 0, deltaY: 3000 });
  await sleep(1500);
  const off = await p.ev(`({eclipse: __state().eclipse, y: Math.round(scrollY), heroBottom: Math.round(document.querySelector('.hero').getBoundingClientRect().bottom)})`);
  // accepted: the eclipse holds its 25s even if the reader scrolls past the moon
  record('S1', 'only a page with the moon on screen is ever red', null, JSON.stringify(off));
  await p.ev('scrollTo({top:0,behavior:"instant"})'); await sleep(500);
  await p.click('#theme'); await sleep(2500);
  record('S2', 'switching to day mid eclipse restores every day colour token', (await p.ev(tokens)) === day, `eclipse attr: ${await p.ev('__state().eclipse')}`);
  await p.click('#theme'); await sleep(2500);
  record('S3', 'returning to night restores every night colour token', (await p.ev(tokens)) === night, `eclipse attr: ${await p.ev('__state().eclipse')}`);
}

// --- pagoda flames after leaving an eclipse ---
async function flames() {
  const p = await page();
  const fill = `__rgb(getComputedStyle(document.querySelector('.sc-flame')).fill).slice(0,3)`;
  const gold = await p.ev(fill);
  await p.eclipse(); await sleep(6000);
  await p.click('#theme'); await sleep(300); await p.click('#theme'); await sleep(1500);
  const now = await p.ev(fill);
  record('S4', 'pagoda flames are their night colour when they relight after a quick day and back', now.every((v, i) => Math.abs(v - gold[i]) <= 8), `normal ${gold}, 1.5s after relighting ${now}`);
}

// --- fireflies, contrast, palette coverage, lag ---
async function colours() {
  const p = await page();
  const pairs = [['--text', '--bg'], ['--muted', '--bg'], ['--gold-ink', '--bg'], ['--green', '--bg'], ['--on-accent', '--accent']];
  await p.ev(`window.__lum=(c)=>{const [r,g,b]=__rgb(c).map(v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4});return 0.2126*r+0.7152*g+0.0722*b}; window.__cr=(a,b)=>{const x=__lum(a),y=__lum(b);return +((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)).toFixed(2)};
    window.__min={}; window.__lag={}; setInterval(()=>{ for (const [f,b] of ${JSON.stringify(pairs)}) { const k=f+' on '+b; __min[k]=Math.min(__min[k]??99,__cr(__tok(f),__tok(b))) }
      for (const [sel,prop,tok] of [['.nav a','color','--text'],['.btn.primary','backgroundColor','--accent'],['.ln-flame','fill','--gold'],['.theme-btn','color','--gold-ink']]) { const el=document.querySelector(sel); const a=__rgb(getComputedStyle(el)[prop]), t=__rgb(__tok(tok)); if('lunar' in document.documentElement.dataset) __lag[sel]=Math.max(__lag[sel]??0, ...[0,1,2].map(i=>Math.abs(a[i]-t[i]))) } },100); 1`);
  await p.eclipse(); await sleep(7000);
  let f = await paint(p, 'firefly', '--gold');
  record('C1', 'fireflies follow the red palette', f.same, fmt(f));
  const min = await p.ev('__min');
  record('C2', 'palette token pairs stay at WCAG AA 4.5:1 through the fade in', Object.values(min).every((v) => v >= 4.5), JSON.stringify(min));
  const lag = await p.ev('__lag');
  record('C3', 'elements with their own colour transition stay in step with the tokens during the fade (max channel gap 0-255)', Object.values(lag).every((v) => v <= 8), JSON.stringify(lag));

  // states and shapes that pair a token with a hard coded ink
  const state = {};
  for (const [name, sel] of [['primary button hover', '.btn.primary'], ['glass button hover', '.btn.glass']]) {
    const [x, y] = await p.center(sel); await p.mouse('mouseMoved', x, y); await sleep(1200);
    state[name] = await p.ev(`(()=>{const s=getComputedStyle(document.querySelector('${sel}'));return __cr(s.color, s.backgroundColor.includes('0, 0, 0, 0')?__tok('--bg'):s.backgroundColor)})()`);
  }
  state['text selection'] = await p.ev(`__cr('#1f1a10', __tok('--gold'))`);
  for (const tone of ['gold', 'brown', 'green']) {
    const v = await p.ev(`(()=>{const e=document.querySelector('.seal-${tone}'); return e ? __cr(getComputedStyle(e.querySelector('.seal-text')).fill, getComputedStyle(e.querySelector('.seal-bg')).fill) : null})()`);
    if (v) state[`${tone} seal`] = v;
  }
  record('C4', 'hover, selection and seal inks stay at 4.5:1 in the red palette', Object.values(state).every((v) => v >= 4.5), JSON.stringify(state));

  const stray = await p.ev(`(()=>{const out={}; for (const el of document.querySelectorAll('body *')) { if (el.closest('defs,symbol')) continue; const s=getComputedStyle(el); for (const prop of ['color','backgroundColor','fill','stroke','borderTopColor','stopColor']) { const v=s[prop]; if(!v||v==='none'||v.startsWith('url')) continue; if(prop==='borderTopColor'&&s.borderTopWidth==='0px') continue; const [r,g,b,a]=__rgb(v); const max=Math.max(r,g,b),min=Math.min(r,g,b); if(a<20||max-min<30) continue; let h=max===r?((g-b)/(max-min))%6:max===g?(b-r)/(max-min)+2:(r-g)/(max-min)+4; h=(h*60+360)%360; if(h>35&&h<300){ const k=(el.getAttribute('class')||el.tagName)+' '+prop+' '+v; out[k]=(out[k]||0)+1 } } } return out})()`);
  // accepted: the cream ink on the brown seals is fixed on purpose; anything else fails
  record('C5', 'no element keeps a gold, green or blue colour during the eclipse', Object.keys(stray).every((k) => k.startsWith('seal-')) ? null : false, JSON.stringify(stray).slice(0, 700));
  const orphan = await p.ev(`(()=>{const reg=[],ov=new Set(),tr=new Set(getComputedStyle(document.documentElement).transitionProperty.split(',').map(n=>n.trim())); const walk=(rules)=>{for(const r of rules){ if(r.constructor.name==='CSSPropertyRule'&&r.syntax==='<color>') reg.push(r.name); if(r.selectorText?.includes('data-eclipse')) for(const n of r.style) ov.add(n); if(r.cssRules) walk(r.cssRules)}}; for(const s of document.styleSheets) walk(s.cssRules); return {registered:reg.length, tweened:tr.size, notOverridden:reg.filter(n=>!ov.has(n)), notTweened:reg.filter(n=>!tr.has(n))}})()`);
  record('C6', 'every registered colour token has an eclipse value and an eclipse transition', orphan.registered > 0 && !orphan.notOverridden.length && !orphan.notTweened.length, JSON.stringify(orphan));
  await p.noEclipse(); await sleep(6000);
  f = await paint(p, 'firefly', '--gold');
  record('C7', 'fireflies return to night gold afterwards', f.same, fmt(f));
}

// --- reduced motion on a phone sized viewport ---
async function reducedPhone() {
  const p = await page({ width: 375, height: 812, reduced: true });
  const t = await p.eclipse(); await sleep(3000);
  const r = await p.ev(`({clip: getComputedStyle(document.querySelector('.orb-b')).clipPath, opacity: getComputedStyle(document.querySelector('.orb-b')).opacity, bg: __tok('--bg'), painted: __paint, overflow: document.documentElement.scrollWidth > innerWidth})`);
  record('M1', 'reduced motion at 375px still gets the red moon, with no shadow sweep and no canvas painting', t !== null && r.clip === 'none' && r.opacity === '1' && !r.painted.trail && !r.painted.firefly && !r.overflow, JSON.stringify(r));
}

try { await Promise.all([tracer(), tracerTheme(), rearm(), scrollAndReset(), flames(), colours(), reducedPhone()]); }
finally {
  for (const r of results.sort((a, b) => a.id.localeCompare(b.id))) console.log(`${r.id} ${r.verdict.padEnd(6)} ${r.invariant}\n          ${r.evidence}`);
  console.log('page exceptions:', errors.length ? errors : 'none');
  process.exitCode = results.some((r) => r.verdict === 'BROKEN') ? 1 : 0;
  ws.close(); chrome.kill(); await sleep(500); rmSync(dir, { recursive: true, force: true });
}
