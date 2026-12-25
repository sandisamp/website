// Draws a layout as flat isometric SVG at build time.
import { PITCH, BLOCK } from './layout.js';
const S = Math.SQRT1_2, sin = Math.sin(PITCH), cos = Math.cos(PITCH);
const pt = (x, y, z) => `${((x - z) * S).toFixed(2)},${((x + z) * S * sin - y * cos).toFixed(2)}`;
const mix = (hex, k) => '#' + [1, 3, 5].map((i) => {
  const v = parseInt(hex.slice(i, i + 2), 16);
  return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0');
}).join('');

export function box({ x, y, z, w, h, d, color }) {
  const X = x + w / 2, x0 = x - w / 2, Z = z + d / 2, z0 = z - d / 2, Y = y + h;
  const face = (pts, fill) => `<path d="M${pts.map((p) => pt(...p)).join('L')}z" fill="${fill}"/>`;
  return face([[x0, Y, z0], [X, Y, z0], [X, Y, Z], [x0, Y, Z]], mix(color, 0.08)) +
    face([[x0, Y, Z], [X, Y, Z], [X, y, Z], [x0, y, Z]], mix(color, -0.16)) +
    face([[X, Y, z0], [X, Y, Z], [X, y, Z], [X, y, z0]], mix(color, -0.36));
}

export const blockBoxes = (blocks, colors) => blocks
  .map((b, i) => ({ x: b.x, y: b.y, z: b.z, w: BLOCK.w * b.s, h: BLOCK.h * b.s, d: BLOCK.d * b.s, color: colors[i] }))
  .filter((b) => b.w > 0)
  .sort((a, b) => a.x + a.z - b.x - b.z || a.y - b.y);

const label = ({ r, f, text, sub }) =>
  `<text x="${r}" y="${(f * sin).toFixed(2)}">${text}${sub ? `<tspan class="n" x="${r}" dy="1.15em">${sub}</tspan>` : ''}</text>`;

export function drawing({ view: v, props, blocks, labels = [], extra = '' }, colors, { cls = '', order } = {}) {
  const shapes = order ? order(props, blockBoxes(blocks, colors)) : [...props, ...blockBoxes(blocks, colors)];
  return `<svg class="${cls}" viewBox="${v.r0} ${-v.y1} ${(v.r1 - v.r0).toFixed(2)} ${(v.y1 - v.y0).toFixed(2)}" aria-hidden="true" focusable="false">` +
    `<g class="labels">${extra}${labels.map(label).join('')}</g><g class="shapes" stroke="#0B2730" stroke-width="1" stroke-linejoin="round">${shapes.map(box).join('')}</g></svg>`;
}
