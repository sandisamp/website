import { WORK } from './dioramas.js';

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
  figure?.pause(paused);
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

/* ---------- The 3D figure loads just before it scrolls into view ---------- */
{
  const box = $('.figure'), canvas = $('canvas', box);
  const near = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting || reduced.matches) return;
    near.disconnect();
    try {
      const { createFigure } = await import('./figure.js');
      figure = createFigure({ canvas });
      figure.pause(paused);
      box.classList.add('on');
      canvas.addEventListener('webglcontextlost', () => box.classList.remove('on'));
      reduced.addEventListener('change', () => { figure.pause(reduced.matches || paused); box.classList.toggle('on', !reduced.matches); });
    } catch (err) {
      console.warn('3D figure unavailable, keeping the picture.', err);
    }
  }, { rootMargin: '600px 0px' });
  near.observe(box);
  addEventListener('pointermove', (e) => {
    if (!figure || e.pointerType !== 'mouse') return;
    const b = box.getBoundingClientRect(), clamp = (n) => Math.max(-1, Math.min(1, n));
    figure.look(clamp((e.clientX - b.left - b.width / 2) / 500), clamp((e.clientY - b.top - b.height * 0.4) / 400));
  }, { passive: true });
}
