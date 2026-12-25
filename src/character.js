// A hand-drawn 2D character: one SVG drawing plus a pose function that moves its parts.
// The build draws the first pose into the page, so it also works without scripts.
const LINE = '#3B1C16', SKIN = '#DDA27C', SKIN_D = '#B9775A', HAIR = '#2A1A1C', HAIR_L = '#5B3A38', SHIRT = '#2B7A8C', SHIRT_D = '#1B5868';
const clamp = (n) => Math.max(0, Math.min(1, n));
const seg = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const back = (k) => 1 + 2.6 * (k - 1) ** 3 + 1.6 * (k - 1) ** 2; // overshoots, then settles
const lerp = (a, b, k) => a + (b - a) * k;
const f = (n) => n.toFixed(1);
export const LOOP = 12, STILL = 2.3;

/** A tapered limb between two points, with round ends. */
function limb(a, b, ra, rb) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
  return `M${f(a[0] + nx * ra)} ${f(a[1] + ny * ra)}L${f(b[0] + nx * rb)} ${f(b[1] + ny * rb)}A${f(rb)} ${f(rb)} 0 0 0 ${f(b[0] - nx * rb)} ${f(b[1] - ny * rb)}` +
    `L${f(a[0] - nx * ra)} ${f(a[1] - ny * ra)}A${f(ra)} ${f(ra)} 0 0 0 ${f(a[0] + nx * ra)} ${f(a[1] + ny * ra)}Z`;
}
const EYES = [['l', 264], ['r', 338]];

const FINGERS = ['M-14 -34Q-21 -54 -25 -68', 'M-3 -38Q-5 -62 -6 -79', 'M9 -36Q13 -58 15 -73', 'M19 -28Q28 -44 33 -56'];
const THUMB = 'M-13 -13Q-31 -21 -39 -36';
const PALM = 'M-11 6C-24 -8 -26 -26 -20 -38C-8 -47 14 -46 24 -34C27 -18 20 -4 11 6Z';
const strokes = (list, w, c) => list.map((d) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
const hand = `<g data-p="hand"><g data-p="fingersInk">${strokes(FINGERS, 18.5, LINE)}</g>${strokes([THUMB], 19.5, LINE)}
  <path d="${PALM}" fill="${LINE}" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/>
  <g data-p="fingers">${strokes(FINGERS, 13.5, SKIN)}</g>${strokes([THUMB], 14.5, SKIN)}<path d="${PALM}" fill="${SKIN}"/>
  <path d="M-14 -13C-5 -17 0 -8 -3 1M-15 -29C-4 -24 9 -25 19 -31" fill="none" stroke="${SKIN_D}" stroke-width="2.4" stroke-linecap="round"/></g>`;
const arm = (s, end = '') => `<path data-p="${s}ink" fill="${LINE}"/>${end}<path data-p="${s}fore" fill="${SKIN}"/>
  <path data-p="${s}upper" fill="${SHIRT}"/><path data-p="${s}cuff" fill="none" stroke="${SHIRT_D}" stroke-width="7" stroke-linecap="round"/>`;

const eye = ([s, x]) => `<g>
  <path d="M${x - 23} 203C${x - 21} 180 ${x - 10} 172 ${x} 172C${x + 12} 172 ${x + 21} 181 ${x + 22} 202C${x + 16} 219 ${x + 8} 224 ${x - 1} 224C${x - 12} 224 ${x - 19} 217 ${x - 23} 203Z" fill="#FFFBF2"/>
  <g clip-path="url(#c-eye-${s})"><g data-p="pupil-${s}"><circle cx="${x}" cy="200" r="16.5" fill="#4A2413"/><circle cx="${x}" cy="203" r="13" fill="url(#c-iris)"/><circle cx="${x}" cy="200" r="8" fill="#170A08"/>
  <ellipse cx="${x + 6}" cy="192.500" rx="5.2" ry="6" fill="#fff"/><circle cx="${x - 6}" cy="209" r="2.6" fill="#fff" opacity=".8"/></g>
  <path d="M${x - 26} 170h52v14c-14-9-38-9-52 0z" fill="#7B4A3A" opacity=".28"/><path data-p="lid-${s}" fill="#CC8E6A"/></g>
  <path data-p="lash-${s}" fill="none" stroke="${LINE}" stroke-width="5.4" stroke-linecap="round"/>
  <path d="M${x - 12} 224Q${x} 228 ${x + 12} 223" fill="none" stroke="${SKIN_D}" stroke-width="2" stroke-linecap="round"/></g>`;

const star = 'M0 -9C1 -2 2 -1 9 0C2 1 1 2 0 9C-1 2 -2 1 -9 0C-2 -1 -1 -2 0 -9Z';
const face = 'M226 188C224 232 232 264 252 286C268 304 286 314 302 314C320 314 338 304 353 285C371 264 378 232 376 188C376 138 340 116 301 116C262 116 226 138 226 188Z';

const TEMPLATE = `<svg class="toon" viewBox="0 0 600 600" role="img" aria-label="Hand-drawn cartoon of Sanidhya with swept-back dark hair, glasses and a beard, waving from a desk with a laptop and coffee">
<defs>
  <radialGradient id="c-bg" cx=".5" cy=".36" r=".68"><stop offset="0" stop-color="#FFE9A6"/><stop offset=".5" stop-color="#F9C44A"/><stop offset="1" stop-color="#E8932B"/></radialGradient>
  <radialGradient id="c-iris" cx=".5" cy=".8" r=".75"><stop offset="0" stop-color="#C67A35"/><stop offset="1" stop-color="#6A3519"/></radialGradient>
  <radialGradient id="c-blush"><stop offset="0" stop-color="#E2694F" stop-opacity=".5"/><stop offset="1" stop-color="#E2694F" stop-opacity="0"/></radialGradient>
  <linearGradient id="c-skin" x1="0" y1="0" x2="1" y2=".5"><stop offset="0" stop-color="#EDBA92"/><stop offset=".6" stop-color="${SKIN}"/><stop offset="1" stop-color="#C98864"/></linearGradient>
  <linearGradient id="c-hair" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#4A2F30"/><stop offset=".55" stop-color="${HAIR}"/></linearGradient>
  <linearGradient id="c-shirt" x1="0" y1="0" x2="1" y2=".6"><stop offset="0" stop-color="#3C95A5"/><stop offset="1" stop-color="#1F6476"/></linearGradient>
  <linearGradient id="c-desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A55F38"/><stop offset="1" stop-color="#743B22"/></linearGradient>
  <linearGradient id="c-lap" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F0F4F2"/><stop offset="1" stop-color="#A9BBBF"/></linearGradient>
  <clipPath id="c-circle"><circle cx="300" cy="300" r="270"/></clipPath><clipPath id="c-face"><path d="${face}"/></clipPath>
  <clipPath id="c-mouth"><path data-p="mouthClip"/></clipPath>
  ${EYES.map(([s, x]) => `<clipPath id="c-eye-${s}"><path d="M${x - 23} 203C${x - 21} 180 ${x - 10} 172 ${x} 172C${x + 12} 172 ${x + 21} 181 ${x + 22} 202C${x + 16} 219 ${x + 8} 224 ${x - 1} 224C${x - 12} 224 ${x - 19} 217 ${x - 23} 203Z"/></clipPath>`).join('')}
</defs>
<circle cx="300" cy="300" r="270" fill="url(#c-bg)"/>
<g clip-path="url(#c-circle)"><g fill="#fff" opacity=".17"><path d="M300 210L40 -40H150Z"/><path d="M300 210L245 -40H360Z"/><path d="M300 210L460 -40H600Z"/><path d="M300 210L-40 130V240Z"/><path d="M300 210L640 120V230Z"/></g>
  <path d="M20 470C70 400 120 430 160 400C240 360 380 372 440 402C500 420 540 400 590 470V600H0Z" fill="#D9792A" opacity=".35"/></g>

<g data-p="body">
  <path d="M152 484C150 440 172 392 262 356C286 372 318 372 341 356C430 392 452 440 450 484Z" fill="url(#c-shirt)" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M264 354C264 420 280 480 290 484H316C324 480 340 420 339 354C320 372 284 372 264 354Z" fill="#FFF3DC"/>
  <path d="M300 372C322 372 334 366 340 356C340 420 326 480 317 484H306C312 470 314 420 300 372Z" fill="#E3C9A4" opacity=".7"/>
  <path d="M262 350C262 420 278 480 288 484M341 350C341 420 326 480 316 484" fill="none" stroke="${LINE}" stroke-width="4"/>
  <path d="M274 296V352C284 372 318 372 329 352V296Z" fill="${SKIN}" stroke="${LINE}" stroke-width="4"/>
  <path d="M275 314C292 338 314 338 328 314V340C314 352 290 350 275 334Z" fill="#A9674B"/>
  <path d="M268 344C252 350 244 362 246 384C262 392 276 388 292 374C282 368 272 358 268 344Z" fill="#46A3B2" stroke="${LINE}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M335 344C351 350 360 362 357 384C342 392 326 388 311 374C322 368 331 358 335 344Z" fill="#277184" stroke="${LINE}" stroke-width="4" stroke-linejoin="round"/>
</g>

<g data-p="head">
  <path data-p="hairBack" d="M222 214C200 160 208 96 262 82C318 56 392 82 396 140C398 172 390 196 380 214Z" fill="${HAIR}" stroke="${LINE}" stroke-width="4"/>
  <g data-p="ears" fill="${SKIN}" stroke="${LINE}" stroke-width="4"><path d="M230 190C212 180 203 194 208 212C212 230 222 238 233 232Z"/><path d="M373 190C391 180 400 194 395 212C391 230 381 238 370 232Z"/>
    <path d="M225 202C216 200 214 210 221 218M378 202C387 200 389 210 382 218" fill="none" stroke="${SKIN_D}" stroke-width="3" stroke-linecap="round"/></g>
  <path d="${face}" fill="url(#c-skin)" stroke="${LINE}" stroke-width="4.5"/>
  <g clip-path="url(#c-face)"><path d="M352 110C366 160 366 230 334 330H400V110Z" fill="#A85F45" opacity=".3"/>
    <path d="M220 110H384V158C340 162 318 144 298 132C280 148 250 158 220 162Z" fill="#8A4A38" opacity=".28"/></g>
  <path d="M223 184C222 236 231 270 251 291C268 311 286 320 302 320C320 320 339 311 355 290C373 269 380 236 379 184C375 190 372 196 371 204C369 230 360 243 347 250C333 257 323 249 313 247C307 246 304 249 301 250C298 249 295 246 289 247C279 249 269 257 255 250C242 243 234 230 232 204C230 196 227 190 223 184Z" fill="#4B2E2A" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M240 252C248 278 262 295 280 303M249 263C256 280 264 289 272 294" fill="none" stroke="#7A5048" stroke-width="3" stroke-linecap="round"/>
  <g data-p="features">
    <ellipse cx="246" cy="233" rx="21" ry="14" fill="url(#c-blush)"/><ellipse cx="355" cy="233" rx="20" ry="14" fill="url(#c-blush)"/>
    <path data-p="mouth" fill="#6B1A1E" stroke="${LINE}" stroke-width="4" stroke-linejoin="round"/>
    <g clip-path="url(#c-mouth)"><ellipse cx="302" cy="301" rx="21" ry="13" fill="#E5707A"/><path data-p="teeth" fill="#FFFDF6"/></g>
    <path d="M262 266Q264 261 260 257M342 264Q340 259 344 255" fill="none" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>
    ${EYES.map(eye).join('')}
    <g fill="none" stroke="#1F1A24" stroke-width="5.5"><path d="M231 196C231 172 243 164 264 164C286 164 297 173 297 196C297 220 284 232 264 232C244 232 231 220 231 196Z"/><path d="M305 196C305 173 316 164 338 164C359 164 371 172 371 196C371 220 358 232 338 232C318 232 305 220 305 196Z"/>
      <path d="M296 190Q301 184 306 190M231 188L221 186M371 188L381 186"/></g>
    <path d="M242 186L256 172M247 194L268 172M316 186L330 172" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/>
    <path d="M299 210C294 224 286 230 288 238C291 246 311 246 314 238C315 234 313 231 311 229" fill="#E3A883" stroke="${LINE}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
    <ellipse cx="301" cy="231" rx="5" ry="3.600" fill="#FBD9BB"/>
    <path data-p="browl" d="M236 158C244 143 266 138 288 150C268 148 252 152 238 163C234 165 233 162 236 158Z" fill="${HAIR}" stroke="${HAIR}" stroke-width="4" stroke-linejoin="round"/>
    <path data-p="browr" d="M366 158C358 143 336 138 314 150C334 148 350 152 364 163C368 165 369 162 366 158Z" fill="${HAIR}" stroke="${HAIR}" stroke-width="4" stroke-linejoin="round"/>
  </g>
  <g data-p="hair">
    <path d="M225 194C211 160 212 122 238 102C240 70 290 42 334 54C366 38 402 62 396 92C414 118 398 164 378 194C380 168 376 146 366 131C344 137 320 128 300 112C288 129 262 139 244 137C233 152 228 174 225 194Z" fill="url(#c-hair)" stroke="${LINE}" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M250 108C262 82 300 66 336 72C304 78 278 92 266 118C260 126 246 122 250 108Z" fill="${HAIR_L}" opacity=".85"/>
    <path d="M292 110C308 92 344 82 376 94C348 96 324 104 310 120C302 124 288 118 292 110Z" fill="${HAIR_L}" opacity=".6"/>
    <path d="M300 112C288 101 284 90 291 77M300 112C330 113 362 106 384 90M366 131C379 126 390 117 395 104M244 137C236 130 233 119 239 105" fill="none" stroke="#150B0D" stroke-width="3.5" stroke-linecap="round"/>
  </g>
  <path data-p="lock" d="M291 108C277 114 266 127 271 144C275 136 283 132 290 127C299 121 306 116 304 108Z" fill="${HAIR}" stroke="${LINE}" stroke-width="3.500" stroke-linejoin="round"/>
</g>

<path d="M34 468C120 460 480 460 566 468C574 470 574 496 566 500C480 508 120 508 34 500C26 496 26 470 34 468Z" fill="url(#c-desk)" stroke="${LINE}" stroke-width="5"/>
<path d="M44 478C180 471 420 471 556 478" stroke="#D08A58" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M90 492C150 488 210 490 250 491M360 490C420 488 480 492 520 491" stroke="#552816" stroke-width="2.500" fill="none" stroke-linecap="round"/>
${arm('l', hand)}${arm('r')}
<g data-p="laptop"><path d="M214 394C214 387 218 383 225 383H377C384 383 388 387 388 394L395 470H207Z" fill="url(#c-lap)" stroke="${LINE}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M225 392H356L330 462H217Z" fill="#fff" opacity=".35"/><path d="M200 469H402C404 477 398 480 392 480H210C204 480 198 477 200 469Z" fill="#8FA4AA" stroke="${LINE}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M301 408L320 427L301 446L282 427Z" fill="#F4B223" stroke="${LINE}" stroke-width="3.500" stroke-linejoin="round"/></g>
<g><path d="M516 420C546 414 550 456 514 452" fill="none" stroke="${LINE}" stroke-width="16" stroke-linecap="round"/><path d="M516 420C546 414 550 456 514 452" fill="none" stroke="#F6E4CC" stroke-width="7" stroke-linecap="round"/>
  <path d="M464 406C466 440 468 462 474 474C484 481 508 481 518 474C522 462 524 440 526 406Z" fill="#FFF3DC" stroke="${LINE}" stroke-width="4.500" stroke-linejoin="round"/>
  <path d="M504 412C506 440 504 462 498 476C508 477 516 474 517 472C521 450 523 430 523 412Z" fill="#DDBB94"/><path d="M468 426C484 432 508 432 524 426L523 440C508 446 486 446 469 440Z" fill="#C92A1A"/>
  <ellipse cx="495" cy="406" rx="31" ry="9" fill="#5A2C1A" stroke="${LINE}" stroke-width="4.500"/></g>
<g fill="none" stroke="#FFF9EA" stroke-linecap="round"><path data-p="steam0" stroke-width="7"/><path data-p="steam1" stroke-width="5"/></g>
${[0, 1, 2, 3, 4, 5].map((i) => `<path data-p="star${i}" d="${star}" fill="#FFF9DD" stroke="#F09A2A" stroke-width="1"/>`).join('')}
</svg>`;

/** Attributes for every moving part at time t. `look` is where the pointer is, from -1 to 1. */
export function pose(time, look = { x: 0, y: 0 }) {
  const t = time % LOOP, p = {};
  const up = seg(t, 0.3, 0.55), swing = t < 0.55 ? -0.1 * Math.sin(Math.PI * up) : t < 1.15 ? back((t - 0.55) / 0.6) : 1;
  const wave = swing * (1 - seg(t, 4.2, 4.9)), waving = clamp(wave), typing = 1 - waving;
  const glance = seg(t, 7.2, 7.5) * (1 - seg(t, 9.3, 9.7));
  const breath = Math.sin(t * Math.PI), beat = Math.sin(t * 9) * waving, bob = Math.abs(Math.sin(t * Math.PI * 2)) * typing;
  const lx = Math.max(-1, Math.min(1, look.x * 0.9 + glance * 0.9)), ly = Math.max(-1, Math.min(1, look.y * 0.8 + glance * 0.55 + typing * 0.22 * (1 - glance)));
  const blink = [2.9, 5.1, 7.25, 9.4, 11].reduce((m, at) => Math.max(m, 1 - clamp(Math.abs(t - at) / 0.12)), 0);
  const at = (name, transform, more) => { p[name] = { transform, ...more }; };

  at('body', `translate(0 ${f(470 - 470 * (1 + breath * 0.006))}) scale(1 ${(1 + breath * 0.006).toFixed(4)})`);
  const tilt = lx * 3 + waving * (-4 + Math.sin(t * 4.5) * 2.4) + glance * 3, squash = 1 + breath * 0.005 - bob * 0.008 + Math.sin(Math.PI * seg(t, 0.3, 1)) * -0.03;
  at('head', `translate(${f(lx * 5)} ${f(-breath * 1.8 + bob * 2 + ly * 3)}) rotate(${f(tilt)} 301 335) translate(301 335) scale(${(2 - squash).toFixed(3)} ${squash.toFixed(3)}) translate(-301 -335)`);
  at('features', `translate(${f(lx * 8)} ${f(ly * 5)})`);
  at('ears', `translate(${f(-lx * 4)} ${f(-ly * 2)})`);
  at('hairBack', `translate(${f(-lx * 3)} 0)`);
  // Hair trails the head slightly, which is what makes it feel loose.
  const drag = Math.sin(t * 4.5 - 0.9) * 1.3 * waving + Math.sin(t * Math.PI - 0.8) * 0.5;
  at('hair', `translate(${f(lx * 3)} 0) rotate(${f(drag)} 301 150)`);
  at('lock', `translate(${f(lx * 5)} 0) rotate(${f(drag * 4)} 298 110)`);
  at('browl', `translate(0 ${f(-waving * 4 + ly * 2)}) rotate(${f(-waving * 3)} 262 152)`);
  at('browr', `translate(0 ${f(-waving * 4 - glance * 4 + ly * 2)}) rotate(${f(waving * 4 + glance * 4)} 340 152)`);
  for (const [s, x] of EYES) {
    at(`pupil-${s}`, `translate(${f(lx * 7)} ${f(ly * 7)})`);
    const lid = lerp(168 + clamp(ly) * 9, 226, blink), edge = lerp(188, 213, blink); // the lash line flips from an arch to a smile
    p[`lid-${s}`] = { d: `M${x - 30} 160H${x + 30}V${f(edge + 8)}Q${x} ${f(lid - 2)} ${x - 30} ${f(edge + 8)}Z` };
    const o = s === 'l' ? -1 : 1;
    p[`lash-${s}`] = { d: `M${x - o * 22} ${f(lerp(195, 210, blink))}Q${x} ${f(lerp(151 + clamp(ly) * 9, 230, blink))} ${x + o * 23} ${f(lerp(197, 211, blink))}` };
  }
  const open = 0.45 + waving * 0.55 + glance * 0.1, my = (n) => f(266 + n * open);
  const mouth = `M${f(267 - waving * 3)} 265C284 273 320 273 ${f(337 + waving * 3)} 263C335 ${my(23)} 321 ${my(34)} 302 ${my(34)}C283 ${my(34)} 269 ${my(24)} ${f(267 - waving * 3)} 265Z`;
  p.mouth = { d: mouth }; p.mouthClip = { d: mouth };
  p.teeth = { d: `M258 255H346L336 ${my(12)}C320 ${my(18)} 284 ${my(18)} 268 ${my(12)}Z` };

  const rad = Math.PI / 180, swingArm = (s, S, a1, a2, L2) => {
    const E = [S[0] + 68 * Math.cos(a1 * rad), S[1] + 68 * Math.sin(a1 * rad)], c = Math.cos(a2 * rad), n = Math.sin(a2 * rad);
    const W = [E[0] + L2 * c, E[1] + L2 * n], C = [E[0] + 34 * c, E[1] + 34 * n];
    p[`${s}ink`] = { d: limb(S, E, 29, 24.5) + limb(E, C, 24.5, 23.5) + limb(C, W, 20, 14.5) };
    p[`${s}fore`] = { d: limb(C, W, 17, 12) };
    p[`${s}upper`] = { d: limb(S, E, 26.5, 22) + limb(E, C, 22, 21) };
    p[`${s}cuff`] = { d: `M${f(C[0] - n * 18)} ${f(C[1] + c * 18)}Q${f(C[0] + c * 8)} ${f(C[1] + n * 8)} ${f(C[0] + n * 18)} ${f(C[1] - c * 18)}` };
    return W;
  };
  const tap = (k) => Math.max(0, Math.sin(t * 4 * Math.PI + k)) * 4 * typing;
  const fore = lerp(-22, -96, wave) + beat * 9;
  const W = swingArm('l', [194, 412 - waving * 4], lerp(112, 158, wave) - tap(0) * 0.4, fore, 98);
  swingArm('r', [408, 412], 68 + tap(2) * 0.4, 194 + tap(2) * 0.5, 98);
  // Hand and fingers each lag a little behind the forearm.
  const lag = Math.sin(t * 9 - 0.8) * waving;
  at('hand', `translate(${f(W[0])} ${f(W[1])}) rotate(${f(lerp(72, -6, wave) + lag * 15)}) scale(1.02)`);
  const flick = `rotate(${f(Math.sin(t * 9 - 1.6) * 7 * waving)} 2 -30)`;
  at('fingers', flick); at('fingersInk', flick);
  at('laptop', `translate(0 ${f(-bob * 0.8)})`);

  for (const i of [0, 1]) {
    const k = (t / 4 + i * 0.5) % 1, y = 392 - k * 74, w = 11 + k * 7, x = 490 + i * 10, h = 14 + 22 * Math.sin(Math.PI * k), s = i ? -1 : 1;
    p[`steam${i}`] = { d: `M${f(x)} ${f(y)}C${f(x + s * w)} ${f(y - h / 2)} ${f(x - s * w)} ${f(y - h)} ${f(x + s * 4)} ${f(y - h * 1.6)}`, opacity: (Math.sin(Math.PI * k) * 0.8).toFixed(2) };
  }
  // Sparkles drift up in a spiral while he works
  for (let i = 0; i < 6; i++) {
    const k = (t / 6 + i / 6) % 1, a = k * 7 + i * 2.1, tw = 0.65 + 0.35 * Math.sin(t * Math.PI * 2 + i * 2);
    at(`star${i}`, `translate(${f((i % 2 ? 448 : 152) + Math.sin(a) * (18 + k * 26) + (i % 2 ? 1 : -1) * k * 14)} ${f(395 - k * 290)}) rotate(${f(k * 90)}) scale(${(Math.sin(Math.PI * k) * tw * 1.15).toFixed(2)})`, { opacity: (Math.sin(Math.PI * k) * 0.95).toFixed(2) });
  }
  return p;
}

/** The whole drawing in one pose, as markup. */
export function character(time = STILL) {
  const p = pose(time);
  return TEMPLATE.replace(/data-p="([^"]+)"/g, (m, name) => m + Object.entries(p[name] ?? {}).map(([k, v]) => ` ${k}="${v}"`).join(''));
}
