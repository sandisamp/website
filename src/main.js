import { place, slotPos, hero, cluster, partitions, mainframe, jobs, colors } from './layout.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 899px)');
const plural = (n) => `${n} job${n === 1 ? '' : 's'}`;
const names = ['A', 'B', 'C'];

/* ---------- Stage ---------- */
const stage = $('#stage'), fit = $('#fit'), controls = $('#controls'), status = $('#status');
const state = { open: [true, true, true], policy: 'group', chapter: 'hero' };
let scene = null, placements = place(jobs, state.open, state.policy);

const formations = {
  hero: () => hero(placements, state.open, narrow.matches),
  cluster: () => cluster(jobs),
  partitions: () => partitions(jobs),
  mainframe: () => mainframe(jobs),
};

function mugAt() {
  const n = narrow.matches, count = [0, 0, 0];
  for (const p of placements) if (p.machine !== null) count[p.machine]++;
  const top = count.indexOf(Math.max(...count));
  if (count[top]) return slotPos(top, Math.min(count[top], 44), n);
  return slotPos(null, placements.length, n);
}

function render(opts) {
  stage.dataset.chapter = state.chapter;
  if (!scene) return;
  const key = state.chapter + (state.chapter === 'hero' ? narrow.matches : '');
  scene.show(formations[state.chapter](), key, { ...opts, mugAt: state.chapter === 'hero' ? mugAt() : null });
}

function update(message) {
  placements = place(jobs, state.open, state.policy);
  const count = [0, 0, 0];
  for (const p of placements) if (p.machine !== null) count[p.machine]++;
  $$('[data-machine]').forEach((el, m) => {
    el.classList.toggle('drained', !state.open[m]);
    $('.jobs', el).textContent = state.open[m] ? plural(count[m]) : 'Drained, 0 jobs';
    $('.verb', el).textContent = state.open[m] ? 'Drain' : 'Bring back';
  });
  $('#reset').hidden = state.open.every(Boolean) && state.policy === 'group';
  status.textContent = message;
  render({ topDown: true });
}

function toggle(m) {
  const before = placements.filter((p) => p.machine === m).length;
  state.open[m] = !state.open[m];
  const left = names.filter((_, i) => state.open[i]);
  update(!left.length ? `Nowhere to run. All ${jobs.length} jobs are waiting.`
    : state.open[m] ? `Machine ${names[m]} is back and taking work.`
    : `Machine ${names[m]} drained. ${plural(before)} moved to ${left.join(' and ')}.`);
}
$$('[data-machine]').forEach((b, m) => b.addEventListener('click', () => toggle(m)));
$$('[name=policy]').forEach((r) => r.addEventListener('change', () => {
  state.policy = r.value;
  update({ group: 'Grouped by type of work.', spread: 'Spread evenly across the open machines.', pack: 'Packed onto as few machines as possible.' }[r.value]);
}));
$('#reset').addEventListener('click', () => {
  state.open = [true, true, true]; state.policy = 'group';
  $('[name=policy][value=group]').checked = true;
  update('Everything is back where it started.');
  $('[data-machine]').focus({ preventScroll: true });
});

/* ---------- Chapters ---------- */
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting && e.target.dataset.chapter !== state.chapter) {
    state.chapter = e.target.dataset.chapter;
    render();
  }
}, { rootMargin: '-62% 0px -37% 0px' });
$$('.chapter').forEach((s) => seen.observe(s));
narrow.addEventListener('change', () => render());

/* ---------- Load the 3D scene once the page has settled ---------- */
async function start() {
  try {
    const { createScene } = await import('./scene.js');
    const canvas = $('#canvas');
    scene = createScene({
      canvas, fit, colors, still: () => reduced.matches,
      // Tapping a block drains the machine it is sitting on.
      onPick: (i) => { const m = placements[i].machine; if (state.chapter === 'hero' && m !== null) toggle(m); },
      onMachine: (m) => { if (state.chapter === 'hero') toggle(m); },
    });
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); scene = null; root.classList.remove('live'); controls.hidden = true;
    });
    render();
    controls.hidden = false;
    root.classList.add('live');
    if (!reduced.matches && scrollY < 80) setTimeout(() => { if (state.chapter === 'hero') render({ hop: true }); }, 350);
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
