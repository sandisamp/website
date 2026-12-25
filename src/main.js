import { AREAS, SPOTS, stackPos, hero, cluster, partitions, mainframe, jobs, colors } from './layout.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Stage ---------- */
const stage = $('#stage'), fit = $('#fit');
const formations = { hero, cluster, partitions, mainframe };
const mug = stackPos(SPOTS[0], AREAS[0].blocks);
let scene = null, chapter = 'hero';

function render(opts) {
  stage.dataset.chapter = chapter;
  scene?.show(formations[chapter](jobs), chapter, { ...opts, mugAt: chapter === 'hero' ? mug : null });
}

// Picking a stack in the hero goes to the part of the page that explains it.
const targets = [...AREAS.map((a) => a.id), 'next'];
function visit(area) {
  $(`#${targets[area]}`).scrollIntoView();
}
$$('.key a').forEach((a, i) => {
  for (const type of ['pointerenter', 'focus']) a.addEventListener(type, () => { if (chapter === 'hero') scene?.raise(i); });
  for (const type of ['pointerleave', 'blur']) a.addEventListener(type, () => scene?.raise(-1));
});

/* ---------- Chapters ---------- */
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting && e.target.dataset.chapter !== chapter) {
    chapter = e.target.dataset.chapter;
    render();
  }
}, { rootMargin: '-62% 0px -37% 0px' });
$$('.chapter').forEach((s) => seen.observe(s));

/* ---------- Load the 3D scene once the page has settled ---------- */
async function start() {
  try {
    const { createScene } = await import('./scene.js');
    const canvas = $('#canvas');
    scene = createScene({
      canvas, fit, colors, still: () => reduced.matches,
      active: () => chapter === 'hero', onPick: visit, areaOf: (i) => jobs[i].home,
    });
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); scene = null; root.classList.remove('live');
    });
    render();
    root.classList.add('live');
    if (!reduced.matches && scrollY < 80) setTimeout(() => { if (chapter === 'hero') render({ hop: true }); }, 350);
  } catch (err) {
    console.warn('3D stage unavailable, keeping the static drawing.', err);
  }
}
const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
if (document.readyState === 'complete') idle(start); else addEventListener('load', () => idle(start));

/* ---------- The cordon sways once when it comes into view ---------- */
{
  const cordon = $('.cordon');
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { cordon.classList.add('sway'); o.disconnect(); } }, { threshold: 0.5 }).observe(cordon);
}

/* ---------- The portrait looks toward the pointer ---------- */
{
  const avatar = $('.avatar');
  addEventListener('pointermove', (e) => {
    if (reduced.matches || e.pointerType !== 'mouse') return;
    const b = avatar.getBoundingClientRect();
    if (b.bottom < 0 || b.top > innerHeight) return;
    const clamp = (n) => Math.max(-1, Math.min(1, n));
    avatar.style.setProperty('--x', clamp((e.clientX - b.left - b.width / 2) / 420).toFixed(3));
    avatar.style.setProperty('--y', clamp((e.clientY - b.top - b.height * 0.48) / 340).toFixed(3));
  }, { passive: true });
}
