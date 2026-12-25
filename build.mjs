// Builds the static site: data + templates -> dist/
import { readFile, writeFile, rm, mkdir, cp, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import esbuild from 'esbuild';
import sharp from 'sharp';
import { hero, cluster, partitions, mainframe, stackPos, SPOTS, BUILDING, jobs, colors, AREAS, COLORS, cordonProps } from './src/layout.js';
import { drawing, box } from './src/svg.js';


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
const avatar = await readFile('src/avatar.svg', 'utf8');

/* Drawings */
const labels = [...SPOTS, BUILDING].map(([r, f], i) => ({ r, f: f + (i === 3 ? 3.75 : 3.05), text: AREAS[i]?.name ?? 'Under construction' }));
const heroSvg = drawing({ ...hero(jobs), labels }, colors, { cls: 'd-hero' });
const bays = (p, b) => {
  b.sort((m, n) => m.x - n.x || m.y - n.y);
  return [p[0], p[1], p[2], b[0], b[1], p[3], b[2], b[3], p[4], b[4], b[5], p[5], p[6]];
};
const drawings = heroSvg +
  drawing(cluster(jobs), colors, { cls: 'd-cluster' }) +
  drawing(partitions(jobs), colors, { cls: 'd-partitions', order: bays }) +
  drawing(mainframe(jobs), colors, { cls: 'd-mainframe' });
const cordon = drawing({ view: { r0: -3.7, r1: 3.7, y0: -2, y1: 3 }, props: cordonProps(0, 0, COLORS.pale, COLORS.ink), blocks: [] }, []);
const lostProps = [-5.4, 0, 5.4].map((r) => ({ x: r * Math.SQRT1_2, y: 0, z: -r * Math.SQRT1_2, w: 3.4, h: 0.45, d: 3.4, color: COLORS.petrol }));
const row = [[-5.4, 0], [0, 0], [5.4, 0]];
const full = row.flatMap((spot) => Array.from({ length: 27 }, (_, i) => ({ ...stackPos(spot, i), s: 1 })));
const lostSvg = drawing({
  view: { r0: -8, r1: 8, y0: -3, y1: 3.4 }, props: lostProps,
  blocks: [...full, { x: 4.4, y: 0, z: 1.6, s: 1 }],
}, [...Array(81).fill('#8FA9B0'), COLORS.marigold], { cls: 'd-lost' });
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.9 -1.15 1.8 1.8"><g stroke="${COLORS.ink}" stroke-width=".07" stroke-linejoin="round">${box({ x: 0, y: 0, z: 0, w: 1, h: 0.7, d: 1, color: COLORS.marigold })}</g></svg>`;
await writeFile('dist/favicon.svg', icon);
await sharp(Buffer.from(icon), { density: 7200 }).resize(180, 180).flatten({ background: '#CBD8DA' }).png().toFile('dist/apple-touch-icon.png');

const key = AREAS.map((a, i) => `<li><a href="#${a.id}"><span class="swatch" data-c="${i}"></span>${a.name}</a></li>`).join('');

/* Pages */
const vars = {
  CSS: cssFile, JS: jsFile, FONT: font, DRAWINGS: drawings, CORDON: cordon, LOST: lostSvg, AVATAR: avatar, KEY: key,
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
