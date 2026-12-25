// Builds the static site: data + templates -> dist/
import { readFile, writeFile, rm, mkdir, cp, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import esbuild from 'esbuild';
import sharp from 'sharp';
import { WORK, C, viewOf, tapedOff, part } from './src/dioramas.js';
import { drawing, shape } from './src/svg.js';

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

// The photo with its background removed. To change it, replace src/profile.png with another cut-out.
const photo = await hashed('profile', 'webp', await sharp('src/profile.png').resize(800, 800, { fit: 'cover' }).webp({ quality: 88, alphaQuality: 95 }).toBuffer());

/* Drawings: shown before the 3D scene loads, or in place of it */
const stills = WORK.map((w) => ({ r: w.spot[0], f: w.spot[1], parts: w.frame(w.still) }));
const labels = WORK.map((w) => ({ r: w.spot[0], f: w.spot[1] + 4.35, text: w.name }));
const drawings = drawing(viewOf('hero'), stills, { cls: 'd-hero', labels }) +
  WORK.map((w, i) => drawing(viewOf(w.id), [stills[i]], { cls: `d-${w.id}` })).join('');
const cordon = drawing({ r0: -3.1, r1: 3.1, y0: -1.7, y1: 2.6 }, [{ r: 0, f: 0, parts: tapedOff() }]);
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.9 -1.15 1.8 1.8"><g stroke="${C.ink}" stroke-width=".07" stroke-linejoin="round">${shape(part('box', 0, 0, 0, 1, 0.7, 1, C.marigold))}</g></svg>`;
await writeFile('dist/favicon.svg', icon);
await sharp(Buffer.from(icon), { density: 7200 }).resize(180, 180).flatten({ background: '#0A161B' }).png().toFile('dist/apple-touch-icon.png');

const key = WORK.map((w, i) => `<li><a href="#${w.id}"><span class="swatch" data-c="${i}"></span>${w.name}</a></li>`).join('');

/* Pages */
const vars = {
  CSS: cssFile, JS: jsFile, FONT: font, DRAWINGS: drawings, PHOTO: photo, CORDON: cordon, KEY: key,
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
