// Blood moon: leave the grove alone at night for ten seconds and the earth's shadow slides over the moon.
// It holds for 25s, then fades back. Switching to day ends it at once. CSS does all the drawing.
const root = document.documentElement;
const IDLE_MS = 10_000;
const HOLD_MS = 25_000;
const FADE_MS = 4_500; // keep in step with the :root[data-lunar] transition

// only where there is a moon to look at: reading pages are left alone
if (document.querySelector('.hero')) {
  let idle = 0, hold = 0, settle = 0;
  let inView = true;
  let spent = false; // one eclipse per idle spell; any activity re-arms it

  const active = () => 'eclipse' in root.dataset;
  const announce = () => document.dispatchEvent(new CustomEvent('eclipsechange')); // for the canvas lights
  const ready = () => root.dataset.theme === 'dark' && inView && !document.hidden && !spent && !active();

  const arm = () => {
    clearTimeout(idle);
    if (ready()) idle = window.setTimeout(begin, IDLE_MS);
  };
  function begin() {
    if (!ready()) return;
    spent = true;
    clearTimeout(settle);
    root.dataset.lunar = ''; // the slow fade applies in both directions
    root.dataset.eclipse = '';
    announce();
    hold = window.setTimeout(end, HOLD_MS);
  }
  function end() {
    delete root.dataset.eclipse;
    announce();
    settle = window.setTimeout(() => delete root.dataset.lunar, FADE_MS);
  }
  function reset() {
    clearTimeout(idle); clearTimeout(hold); clearTimeout(settle);
    delete root.dataset.eclipse;
    delete root.dataset.lunar;
    spent = false;
  }
  const activity = () => { spent = false; arm(); };

  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) {
    addEventListener(type, activity, { passive: true, capture: true });
  }
  document.addEventListener('visibilitychange', arm);
  document.addEventListener('heroview', (e) => { inView = (e as CustomEvent).detail; arm(); });
  document.addEventListener('themechange', (e) => {
    if ((e as CustomEvent).detail !== 'dark') reset(); else arm();
  });
  arm();
}
