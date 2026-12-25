// Builds the static site: data + templates -> dist/
import { readFile, writeFile, rm, mkdir, cp, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import esbuild from 'esbuild';
import sharp from 'sharp';
import { hero, years, partitions, mainframe, place, toJobs, projectOf, PROJECTS, COLORS, cordonProps, machinesAt } from './src/layout.js';
import { drawing, box } from './src/svg.js';

const pulls = JSON.parse(await readFile('data/pulls.json', 'utf8'));
const jobs = toJobs(pulls);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const colors = pulls.map((p) => projectOf(p).color);
const sin = Math.sin((32 * Math.PI) / 180);

await rm('dist', { recursive: true, force: true });
await mkdir('dist/assets', { recursive: true });
const hashed = async (name, ext, data) => {
  const file = `/assets/${name}-${createHash('sha256').update(data).digest('hex').slice(0, 8)}.${ext}`;
  await writeFile('dist' + file, data);
  return file;
};

/* Assets */
const font = await hashed('archivo', 'woff2', await readFile('node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'));
const { code: css } = await esbuild.transform((await readFile('src/style.css', 'utf8')).replace('__FONT__', font), { loader: 'css', minify: true });
const cssFile = await hashed('style', 'css', css);
const js = await esbuild.build({
  entryPoints: ['src/main.js'], bundle: true, splitting: true, format: 'esm', minify: true, target: 'es2020',
  outdir: 'dist/assets', entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', metafile: true, legalComments: 'linked',
});
const jsFile = '/' + Object.entries(js.metafile.outputs).find(([, o]) => o.entryPoint === 'src/main.js')[0].replace('dist/', '');
const portrait = sharp('src/profile.jpg').extract({ left: 90, top: 0, width: 640, height: 800 });
const pics = {};
for (const w of [400, 640]) for (const [ext, opt] of [['avif', { quality: 62 }], ['webp', { quality: 80 }], ['jpg', { quality: 82 }]])
  pics[ext + w] = await hashed(`sanidhya-${w}`, ext, await portrait.clone().resize(w).toFormat(ext === 'jpg' ? 'jpeg' : ext, opt).toBuffer());

/* Drawings */
const open = [true, true, true];
const base = place(jobs, open);
const heroSvg = (narrow) => {
  const spots = machinesAt(narrow).map(([r, f]) => ({ r, f: f + 3.25 }));
  if (narrow) spots[0] = { r: -3.9, f: -2 };
  const labels = spots.map((s, i) => ({ ...s, text: `Machine ${'ABC'[i]}` }));
  if (!narrow) labels.push({ r: 5.4, f: 11.9, text: 'Cordoned' });
  const [r0, r1, f0, f1] = narrow ? [-5.15, 5.15, 6.35, 13] : [-8.05, 2.3, 4.05, 10.5];
  const extra = `<rect x="${r0}" y="${(f0 * sin).toFixed(2)}" width="${(r1 - r0).toFixed(2)}" height="${((f1 - f0) * sin).toFixed(2)}"/>` +
    `<text x="${(r0 + r1) / 2}" y="${(((f0 + f1) / 2) * sin + 0.12).toFixed(2)}">Jobs wait here</text>`;
  return drawing({ ...hero(base, open, narrow), labels, extra }, colors, { cls: `d-hero ${narrow ? 'is-narrow' : 'is-wide'}` });
};
const bays = (p, b) => { b.sort((x, y) => x.x - y.x); return [p[0], p[1], p[2], b[0], p[3], b[1], p[4], b[2], p[5], p[6]]; };
const drawings = heroSvg(false) + heroSvg(true) +
  drawing(years(jobs), colors, { cls: 'd-years' }) +
  drawing(partitions(jobs), colors, { cls: 'd-partitions', order: bays }) +
  drawing(mainframe(jobs), colors, { cls: 'd-mainframe' });
const cordon = drawing({ view: { r0: -3.7, r1: 3.7, y0: -2, y1: 3 }, props: cordonProps(0, 0, COLORS.pale, COLORS.ink), blocks: [] }, []);
const lostProps = [-5.4, 0, 5.4].map((r) => ({ x: r * Math.SQRT1_2, y: 0, z: -r * Math.SQRT1_2, w: 3.4, h: 0.45, d: 3.4, color: COLORS.petrol }));
const full = Array.from({ length: 27 }, (_, i) => ({ machine: 0, slot: i }));
const lostSvg = drawing({
  view: { r0: -8, r1: 8, y0: -3, y1: 3.4 }, props: lostProps,
  blocks: [...[0, 1, 2].flatMap((m) => hero(full.map((p) => ({ ...p, machine: m })), open, false).blocks), { x: 4.4, y: 0, z: 1.6, s: 1 }],
}, [...Array(81).fill('#8FA9B0'), COLORS.marigold], { cls: 'd-lost' });
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.9 -1.15 1.8 1.8"><g stroke="${COLORS.ink}" stroke-width=".07" stroke-linejoin="round">${box({ x: 0, y: 0, z: 0, w: 1, h: 0.7, d: 1, color: COLORS.marigold })}</g></svg>`;
await writeFile('dist/favicon.svg', icon);
await sharp(Buffer.from(icon), { density: 7200 }).resize(180, 180).flatten({ background: '#CBD8DA' }).png().toFile('dist/apple-touch-icon.png');

/* Log */
const count = (org) => pulls.filter((p) => p.repo.startsWith(org + '/')).length;
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const swatch = (org) => `<span class="swatch" data-c="${org}"></span>`;
const row = (p) => {
  const org = p.repo.split('/')[0];
  return `<li data-p="${org}"><time datetime="${p.merged}">${day.format(new Date(p.merged))}</time><a href="https://github.com/${p.repo}/pull/${p.number}">${esc(p.title)}</a><span class="who ui">${swatch(org)}${PROJECTS[org].name}</span></li>`;
};
const byYear = Object.entries(Object.groupBy([...pulls].reverse(), (p) => p.merged.slice(0, 4))).sort((a, b) => b[0] - a[0]);
const log = byYear.map(([y, list]) => `<div class="year"><h3>${y}</h3><ol>${list.map(row).join('')}</ol></div>`).join('');
const filters = `<button type="button" data-filter="all" aria-pressed="true">All ${pulls.length}</button>` +
  Object.entries(PROJECTS).map(([org, p]) => `<button type="button" data-filter="${org}" aria-pressed="false">${swatch(org)}${p.name} ${count(org)}</button>`).join('');

/* Pages */
const vars = {
  CSS: cssFile, JS: jsFile, FONT: font, DRAWINGS: drawings, CORDON: cordon, LOST: lostSvg, LOG: log, FILTERS: filters,
  TOTAL: pulls.length, PBS: count('openpbs'), OSH: count('openshift'), IBM: count('IBM'), ...pics,
};
for (const page of ['index.html', '404.html']) {
  const html = (await readFile(`src/${page}`, 'utf8')).replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in vars)) throw new Error(`Unknown template value ${k} in ${page}`);
    return vars[k];
  });
  await writeFile(`dist/${page}`, html);
}
await cp('static', 'dist', { recursive: true });
console.log((await readdir('dist', { recursive: true })).join('\n'));
