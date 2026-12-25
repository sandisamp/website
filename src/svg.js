// Draws parts as flat isometric SVG at build time.
import { PITCH, mix } from './dioramas.js';
const S = Math.SQRT1_2, sin = Math.sin(PITCH), cos = Math.cos(PITCH);
const pt = ([x, y, z]) => `${((x - z) * S).toFixed(2)},${((x + z) * S * sin - y * cos).toFixed(2)}`;

export function shape(p) {
  const n = p.k === 'cyl' ? 28 : 4;
  const foot = Array.from({ length: n }, (_, i) => {
    let x, z;
    if (n === 4) [x, z] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]][i];
    else { const a = (i / n) * 2 * Math.PI; x = Math.cos(a) / 2; z = Math.sin(a) / 2; }
    x *= p.w * p.s; z *= p.d * p.s;
    const c = Math.cos(p.ry), s = Math.sin(p.ry);
    return [p.x + x * c + z * s, p.z - x * s + z * c];
  });
  const top = p.y + p.h * p.s, fill = (c) => `fill="${c}"${p.a < 1 ? ` fill-opacity="${p.a}" stroke="none"` : ''}`;
  const path = (pts, c, extra = '') => `<path d="M${pts.map(pt).join('L')}z" ${fill(c)}${extra}/>`;
  let out = '';
  for (let i = 0; i < n; i++) {
    const [a, b] = [foot[i], foot[(i + 1) % n]];
    const nx = b[1] - a[1], nz = a[0] - b[0];
    if (nx + nz <= 0.0001) continue; // faces away from the viewer
    const shade = mix(p.c, '#000000', 0.16 + 0.2 * Math.max(0, nx / Math.hypot(nx, nz)));
    out += path([[a[0], top, a[1]], [b[0], top, b[1]], [b[0], p.y, b[1]], [a[0], p.y, a[1]]], shade, n > 4 ? ' stroke="none"' : '');
  }
  return out + path(foot.map(([x, z]) => [x, top, z]), mix(p.c, '#ffffff', 0.08));
}

export const shapes = (parts) => parts.filter((p) => p.s > 0.02 && p.h > 0.01 && p.w > 0.01)
  .sort((a, b) => a.o - b.o || a.x + a.z - b.x - b.z || a.y - b.y).map(shape).join('');

export function drawing(view, groups, { cls = '', labels = [] } = {}) {
  const w = (view.r1 - view.r0).toFixed(2), h = (view.y1 - view.y0).toFixed(2);
  return `<svg class="${cls}" viewBox="${view.r0.toFixed(2)} ${(-view.y1).toFixed(2)} ${w} ${h}" aria-hidden="true" focusable="false">` +
    `<g class="labels">${labels.map((l) => `<text x="${l.r}" y="${(l.f * sin).toFixed(2)}">${l.text}</text>`).join('')}</g>` +
    `<g class="shapes" stroke="#071116" stroke-width="1" stroke-linejoin="round">${groups.map((g) =>
      `<g transform="translate(${g.r} ${(g.f * sin).toFixed(3)})">${shapes(g.parts)}</g>`).join('')}</g></svg>`;
}
