import { WORK } from './dioramas.js';
import { pose, STILL } from './character.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Stage ---------- */
const stage = $('#stage'), pause = $('#pause');
let scene = null, figure = null, chapter = 'hero', paused = false;

$$('.key a').forEach((a, i) => {
  for (const type of ['pointerenter', 'focus']) a.addEventListener(type, () => { if (chapter === 'hero') scene?.raise(i); });
  for (const type of ['pointerleave', 'blur']) a.addEventListener(type, () => scene?.raise(-1));
});
pause.addEventListener('click', () => {
  paused = !paused;
  pause.textContent = paused ? 'Play animation' : 'Pause animation';
  scene?.pause(paused);
  figure?.wake();
});

const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting && e.target.dataset.chapter !== chapter) {
    chapter = stage.dataset.chapter = e.target.dataset.chapter;
    scene?.show(chapter);
  }
}, { rootMargin: '-62% 0px -37% 0px' });
$$('.chapter').forEach((s) => seen.observe(s));

/* ---------- Load the 3D scene once the page has settled ---------- */
async function start() {
  try {
    const { createScene } = await import('./scene.js');
    const canvas = $('#canvas');
    scene = createScene({
      canvas, fit: $('#fit'), still: () => reduced.matches,
      onPick: (i) => $(`#${WORK[i].id}`).scrollIntoView(),
    });
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); scene = null; root.classList.remove('live'); pause.hidden = true;
    });
    scene.show(chapter);
    root.classList.add('live');
    const sync = () => { pause.hidden = reduced.matches; scene?.show(chapter); };
    reduced.addEventListener('change', sync);
    pause.hidden = reduced.matches;
  } catch (err) {
    console.warn('3D stage unavailable, keeping the static drawing.', err);
  }
}
const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
if (document.readyState === 'complete') idle(start); else addEventListener('load', () => idle(start));

/* ---------- The tape sways once when it comes into view ---------- */
{
  const cordon = $('.cordon');
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { cordon.classList.add('sway'); o.disconnect(); } }, { threshold: 0.5 }).observe(cordon);
}

/* ---------- The hand-drawn character ---------- */
{
  const svg = $('.toon'), parts = new Map($$('[data-p]', svg).map((el) => [el.dataset.p, el]));
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  let clock = STILL, last = 0, raf = 0, visible = false;
  const apply = (at, l) => {
    for (const [name, attrs] of Object.entries(pose(at, l))) for (const k in attrs) parts.get(name).setAttribute(k, attrs[k]);
  };
  function tick(t) {
    raf = 0;
    if (!visible || paused || reduced.matches || document.hidden) { last = 0; return; }
    if (!last) last = t;
    // Drawn at 24 frames a second, like film.
    if (t - last >= 40) {
      clock += Math.min(0.1, (t - last) / 1000); last = t;
      look.x += (look.tx - look.x) * 0.22; look.y += (look.ty - look.y) * 0.22;
      apply(clock, look);
    }
    wake();
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  figure = { wake };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(svg);
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener('change', () => { if (reduced.matches) apply(STILL); wake(); });
  addEventListener('pointermove', (e) => {
    if (!visible || e.pointerType !== 'mouse') return;
    const b = svg.getBoundingClientRect(), clamp = (n) => Math.max(-1, Math.min(1, n));
    look.tx = clamp((e.clientX - b.left - b.width / 2) / 500); look.ty = clamp((e.clientY - b.top - b.height * 0.35) / 400);
  }, { passive: true });
}
