import pulls from '../data/pulls.json';
import { place, slotPos, hero, years, partitions, mainframe, toJobs, projectOf } from './layout.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 899px)');
const jobs = toJobs(pulls);
const plural = (n) => `${n} job${n === 1 ? '' : 's'}`;
const names = ['A', 'B', 'C'];

/* ---------- Full log: filters and "show all" ---------- */
{
  const log = $('#log'), rows = $$('[data-p]', log), more = $('#more'), LATEST = 10;
  let project = 'all', open = false;
  const apply = () => {
    let shown = 0;
    for (const li of rows) {
      const match = project === 'all' || li.dataset.p === project;
      li.hidden = !match || (!open && project === 'all' && shown >= LATEST);
      if (!li.hidden) shown++;
    }
    for (const g of $$('.year', log)) g.hidden = !$('[data-p]:not([hidden])', g);
    more.hidden = open || project !== 'all';
  };
  for (const b of $$('[data-filter]')) b.addEventListener('click', () => {
    project = b.dataset.filter;
    for (const o of $$('[data-filter]')) o.setAttribute('aria-pressed', o === b);
    apply();
  });
  more.addEventListener('click', () => {
    open = true; apply();
    $('a', rows[LATEST]).focus({ preventScroll: true });
  });
  $('#filters').hidden = false;
  apply();
}

/* ---------- Stage ---------- */
const stage = $('#stage'), fit = $('#fit'), controls = $('#controls'), status = $('#status'), ticket = $('#ticket');
const state = { open: [true, true, true], policy: 'group', chapter: 'hero' };
let scene = null, placements = place(jobs, state.open, state.policy), pinned = false;

const formations = {
  hero: () => hero(placements, state.open, narrow.matches),
  years: () => years(jobs),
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
  closeTicket();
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
  update({ group: 'Grouped by project.', spread: 'Spread evenly across the open machines.', pack: 'Packed onto as few machines as possible.' }[r.value]);
}));
$('#reset').addEventListener('click', () => {
  state.open = [true, true, true]; state.policy = 'group';
  $('[name=policy][value=group]').checked = true;
  update('Everything is back where it started.');
  $('[data-machine]').focus({ preventScroll: true });
});

/* ---------- Ticket: details for one block ---------- */
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
function openTicket(i, e) {
  const p = pulls[i], project = projectOf(p);
  $('.t-project', ticket).textContent = project.name;
  $('.swatch', ticket).dataset.c = p.repo.split('/')[0];
  const a = $('a', ticket);
  a.textContent = p.title;
  a.href = `https://github.com/${p.repo}/pull/${p.number}`;
  $('.t-date', ticket).textContent = `Merged ${day.format(new Date(p.merged))}`;
  ticket.hidden = false;
  ticket.classList.toggle('pinned', pinned);
  const s = stage.getBoundingClientRect();
  if (!narrow.matches) {
    const x = Math.min(e.clientX - s.left + 20, s.width - ticket.offsetWidth - 16);
    const y = Math.min(e.clientY - s.top + 20, s.height - ticket.offsetHeight - 16);
    ticket.style.transform = `translate(${x}px, ${y}px)`;
  } else ticket.style.transform = '';
}
function closeTicket() { pinned = false; ticket.hidden = true; scene?.setHover(-1); }
$('.close', ticket).addEventListener('click', closeTicket);
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeTicket(); });

/* ---------- Chapters ---------- */
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting && e.target.dataset.chapter !== state.chapter) {
    state.chapter = e.target.dataset.chapter;
    closeTicket();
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
      canvas, fit, colors: pulls.map((p) => projectOf(p).color), still: () => reduced.matches,
      onHover: (i, e) => { if (pinned) return; if (i === undefined) ticket.hidden = true; else openTicket(i, e); },
      onPick: (i, e) => { if (i === undefined) closeTicket(); else { pinned = true; openTicket(i, e); } },
      onMachine: (m) => { if (state.chapter === 'hero') toggle(m); },
    });
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); scene = null; root.classList.remove('live'); controls.hidden = true; closeTicket();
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
