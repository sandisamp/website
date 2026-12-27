// Four small working models, one per piece of work. Each is a pure function of time that
// returns a fixed-length list of parts, so the 3D scene, the static SVGs and the tests share it.
//
// Part: { k: 'box' | 'soft' | 'cyl', x, y, z, w, h, d, c, s, ry, rz, a, o }
//   y is the underside; s scales the part; a is opacity; o is the drawing layer in the SVGs.
const S = Math.SQRT1_2;
export const PITCH = (32 * Math.PI) / 180;
/** Screen-friendly axes to world: r = right, f = toward the viewer. */
export const at = (r, f) => ({ x: (r + f) * S, z: (f - r) * S });

export const C = {
  ink: '#5C8A9A', petrol: '#1D4A5A', steel: '#8BA5AD', pale: '#C2D0D3', white: '#E9EFF0',
  marigold: '#F4B223', red: '#E5483A', blue: '#3B7BEA', green: '#2FAE7C',
};

const clamp = (n) => Math.max(0, Math.min(1, n));
/** Eased 0 to 1 as t goes from a to b. */
const seg = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const bump = (t, a, b) => Math.sin(Math.PI * clamp((t - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;
const wrap = (n, m) => ((n % m) + m) % m;
export const mix = (a, b, k) => k <= 0 ? a : k >= 1 ? b : '#' + [1, 3, 5].map((i) =>
  Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');

const part = (k, x, y, z, w, h, d, c, more) => ({ k, x, y, z, w, h, d, c, s: 1, ry: 0, rz: 0, a: 1, o: 2, ...more });
const plate = () => part('box', 0, 0, 0, 5, 0.28, 5, C.petrol, { o: 0 });

/** A scanner sweeps a cluster; anything that has drifted is put back in line. */
export function operators(time) {
  const LOOP = 8, t = wrap(time, LOOP), reach = 2.35;
  const gate = t < 4 ? lerp(-reach, reach, t / 4) : lerp(reach, -reach, (t - 4) / 4);
  const drifts = new Set([1, 6, 8, 11, 14]);
  const parts = [plate()];
  for (let i = 0; i < 16; i++) {
    const x = ((i % 4) - 1.5) * 1.12, z = (Math.floor(i / 4) - 1.5) * 1.12;
    const p1 = (4 * (x + reach)) / (2 * reach), p2 = LOOP - p1;
    let off = 0, hop = 0;
    if (drifts.has(i)) {
      const after1 = wrap(t - p1, LOOP), after2 = wrap(t - p2, LOOP);
      const since = Math.min(after1, after2);
      const previousGap = after1 < after2 ? wrap(p1 - p2, LOOP) : p2 - p1;
      off = since < 0.35 && previousGap > 2 ? 1 - seg(since, 0, 0.35) : seg(since, 1.1, 1.7);
      hop = previousGap > 2 ? bump(since, 0, 0.5) : 0;
    }
    parts.push(part('soft', x + off * 0.14, 0.28 + hop * 0.45, z, 0.84, 0.62, 0.84, mix(C.red, C.pale, off), { ry: off * 0.55 }));
  }
  const front = { o: 2 };
  parts.push(
    part('box', gate, 0.28, -2.36, 0.2, 2, 0.2, C.ink, front),
    part('box', gate, 0.28, 0, 0.05, 1.9, 4.5, C.marigold, { a: 0.3 }),
    part('box', gate, 0.28, 2.36, 0.2, 2, 0.2, C.ink, front),
    part('box', gate, 2.28, 0, 0.34, 0.24, 4.92, C.ink, { o: 3 }),
  );
  return parts;
}

/** Data passes through a model; anything unusual is pushed off the belt. */
export function aiPipeline(time) {
  const N = 7, GAP = 0.8, LEN = N * GAP, t = wrap(time, 7), parts = [plate()];
  parts.push(part('box', 0, 0.28, 0, 5, 0.5, 1.15, C.steel, { o: 1 }), part('box', 0, 0.78, 0, 5, 0.06, 1, C.ink, { o: 1 }));
  // The tray for flagged items
  const tx = 1.35, tz = 1.72;
  parts.push(part('box', tx, 0.28, tz, 1.5, 0.08, 1.15, C.white, { o: 1 }), part('box', tx, 0.28, tz - 0.57, 1.5, 0.4, 0.07, C.white, { o: 1 }),
    part('box', tx - 0.75, 0.28, tz, 0.07, 0.4, 1.15, C.white, { o: 1 }));
  let alarm = 0;
  const cards = [];
  for (let i = 0; i < N; i++) {
    const p = wrap(t * GAP + i * GAP, LEN) - LEN / 2;
    const bad = i === 1 || i === 4;
    const scored = seg(p, -0.1, 0.1);
    const push = bad ? seg(p, 0.95, 1.4) : 0;
    const s = seg(p, -2.75, -2.35) * (1 - seg(p, bad ? 2.3 : 2.35, 2.75));
    if (bad) alarm = Math.max(alarm, seg(p, -0.1, 0) * (1 - seg(p, 1.1, 1.4)));
    cards.push(part('soft', bad ? Math.min(p, 1.35) : p, lerp(0.84, 0.36, push * push) + bump(push, 0, 1) * 0.35, push * tz, 0.56, 0.26, 0.62,
      mix(C.white, bad ? C.red : C.green, scored), { s, ry: push * 0.4, o: push > 0.5 ? 4 : 2 }));
  }
  parts.push(
    part('box', 0, 0.28, -0.78, 1.15, 1.65, 0.34, C.petrol, { o: 1 }),
    ...cards,
    part('box', 0, 0.28, 0.78, 1.15, 1.65, 0.34, C.petrol, { o: 3 }),
    part('box', 0, 1.93, 0, 1.15, 0.62, 1.9, C.petrol, { o: 3 }),
    part('cyl', 0, 2.55, 0.55, 0.42, 0.22, 0.42, mix(C.green, C.red, alarm), { o: 4 }),
  );
  // Reference documents the model looks things up in
  for (let i = 0; i < 4; i++) parts.push(part('box', -0.95, 0.28 + i * 0.13, -1.85, 0.95, 0.09, 0.7, i % 2 ? C.pale : C.white, { ry: i * 0.07, o: 1 }));
  const look = wrap(t, 3.5), fly = seg(look, 0.4, 1.5);
  parts.push(part('box', lerp(-0.95, 0, fly), lerp(0.8, 2.55, fly) + bump(fly, 0, 1) * 0.7, lerp(-1.85, -0.4, fly), 0.95, 0.09, 0.7, C.marigold,
    { s: seg(look, 0, 0.3) * (1 - seg(look, 1.5, 1.9)), o: 4 }));
  return parts;
}

/** A mainframe is divided into partitions, and each one rolls out to join a cluster. */
export function mainframe(time) {
  const LOOP = 10, t = wrap(time, LOOP), out = 1 - seg(t, 9, 9.7), parts = [plate()];
  const W = 4.5, H = 2.35, D = 1.5, z0 = -1.4, bay = W / 3, y0 = 0.28;
  parts.push(
    part('box', 0, y0, z0, W, 0.16, D, C.ink, { o: 1 }),
    part('box', 0, y0, z0 - D / 2, W, H, 0.1, C.steel, { o: 1 }),
    part('box', -W / 2, y0, z0, 0.14, H, D, C.steel, { o: 1 }),
  );
  const link = seg(t, 6.3, 6.9) * out;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * bay, grow = seg(t, 1.5 + i * 0.35, 2.1 + i * 0.35) * out;
    const roll = seg(t, 3.6 + i * 0.5, 4.7 + i * 0.5);
    const cheer = bump(t, 7 + i * 0.18, 7.5 + i * 0.18);
    const front = { o: roll > 0.45 ? 5 : 2 };
    const z = lerp(z0 + 0.1, 1.45, roll), y = y0 + lerp(0.16, 0.12, roll) + cheer * 0.4;
    parts.push(part('soft', x, y, z, 1, 1.15, 0.95, C.blue, { s: grow, ...front }));
    parts.push(part('box', x, y + 0.72 * grow, z + 0.48 * grow, 0.6, 0.12, 0.04, mix(C.ink, C.marigold, link), { s: grow, ...front }));
  }
  const drop = (i) => seg(t, 0.3 + i * 0.45, 1 + i * 0.45) * out;
  for (let i = 0; i < 2; i++) parts.push(part('box', (i - 0.5) * bay, y0 + 0.16 + (1 - drop(i)) * 1.3, z0, 0.12, (H - 0.16) * Math.max(0.001, drop(i)), D, C.steel, { o: 2 }));
  parts.push(
    part('box', W / 2, y0, z0, 0.14, H, D, C.steel, { o: 3 }),
    part('box', 0, y0 + H, z0, W + 0.14, 0.2, D + 0.1, C.petrol, { o: 4 }),
    part('box', 0, y0, 1.45, 4.5, 0.12, 1.4, C.ink, { o: 1 }),
  );
  // Links that turn three partitions into one cluster
  for (let i = 0; i < 2; i++) parts.push(part('box', (i - 0.5) * bay, y0 + 0.5, 1.45, 0.5, 0.14, 0.14, C.marigold, { o: 4, s: link }));
  return parts;
}

/** A rotating rig: a job drops in, gets tested, lights the results board, and leaves. */
export function harness(time) {
  const SLOTS = 6, STEP = 1.6, t = wrap(time, SLOTS * STEP), n = Math.floor(t / STEP), dt = t - n * STEP;
  const turn = seg(dt, 0, 0.6), parts = [plate()], R = 1.5, base = Math.PI / 3, cx = 0.3, cz = 0.3;
  const angle = ((n + turn) * Math.PI) / 3;
  parts.push(part('cyl', cx, 0.28, cz, 4.3, 0.3, 4.3, C.steel, { o: 1, ry: -angle }), part('cyl', cx, 0.58, cz, 1.1, 0.16, 1.1, C.ink, { o: 1 }));
  const press = bump(dt, 0.7, 1.25);
  const jobs = [], lamps = [];
  for (let j = 0; j < SLOTS; j++) {
    // k counts the stations this job has reached: 0 load, 2 test, 5 unload.
    const k = (n + j) % SLOTS, a = base + ((k - 1 + turn) * Math.PI) / 3;
    const bad = j === 2, result = bad ? C.red : C.marigold;
    const tested = k > 2 ? 1 : k === 2 ? seg(dt, 0.95, 1.1) : 0;
    let s = 1, up = 0;
    if (k === 0) { s = seg(dt, 0.6, 0.9); up = (1 - seg(dt, 0.6, 1.2)) * 1.6; }
    if (k === 5) { s = 1 - seg(dt, 1.2, 1.5); up = seg(dt, 0.7, 1.5) * 1.6; }
    const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
    jobs.push(part('soft', x, 0.58 + up, z, 0.86, 0.66 - (k === 2 ? press * 0.08 : 0), 0.86, mix(C.white, result, tested), { s, ry: -a }));
    lamps.push(part('box', 0.35 + (j % 3) * 0.75, 1.35 + (j < 3 ? 0.62 : 0), -2.2, 0.55, 0.42, 0.08, mix(C.pale, result, tested), { o: 1 }));
  }
  // Results board
  parts.push(part('box', 1.1, 0.28, -2.32, 0.16, 0.9, 0.12, C.ink, { o: 0 }), part('box', 1.1, 1.12, -2.32, 2.5, 1.55, 0.14, C.ink, { o: 0 }), ...lamps, ...jobs);
  // Test arm reaching in over the station on the left
  const sx = cx - R, py = 1.5 - press * 0.26;
  parts.push(
    part('box', -2.2, 0.28, cz, 0.34, 2.4, 0.5, C.ink, { o: 1 }),
    part('box', (sx - 2.2) / 2 + 0.05, 2.5, cz, sx + 2.2 + 0.6, 0.26, 0.5, C.ink, { o: 3 }),
    part('cyl', sx, py, cz, 0.22, 2.52 - py, 0.22, C.steel, { o: 3 }),
    part('cyl', sx, py - 0.2, cz, 0.62, 0.2, 0.62, C.red, { o: 3 }),
  );
  return parts;
}

// Newest work first. `still` is the moment shown when nothing may move.
export const WORK = [
  { id: 'operators', name: 'OpenShift operators', color: C.red, frame: operators, still: 1.6, spot: [-3.95, 0] },
  { id: 'ai-pipelines', name: 'MLOps and AI pipelines', color: C.green, frame: aiPipeline, still: 4.35, spot: [3.95, 0] },
  { id: 'mainframe', name: 'Mainframe installs', color: C.blue, frame: mainframe, still: 7, spot: [-3.95, 12.7] },
  { id: 'harness', name: 'Test harness', color: C.marigold, frame: harness, still: 5.9, spot: [3.95, 12.7] },
];
export const LOOPS = { operators: 8, 'ai-pipelines': 7, mainframe: 10, harness: 9.6 };

export function viewOf(chapter) {
  const w = WORK.find((x) => x.id === chapter);
  if (!w) return { r0: -7.5, r1: 7.5, y0: -9.3, y1: 2.9 };
  const [r, f] = w.spot, y = -f * Math.sin(PITCH);
  return { r0: r - 3.75, r1: r + 3.75, y0: y - 2.3, y1: y + 3.7 };
}

/** The taped-off, empty platform used for "under construction" and the 404 page. */
export function tapedOff() {
  const e = 1.95, H = 1.1, out = [];
  const post = (i, k, o) => out.push(part('box', i * e, 0, k * e, 0.16, H, 0.16, C.ink, { o }));
  const tape = (i, k, alongX, o) => out.push(part('box', i * e, H - 0.42, k * e, alongX ? 2 * e - 0.16 : 0.05, 0.24, alongX ? 0.05 : 2 * e - 0.16, C.marigold, { o }));
  post(-1, -1, 0); tape(0, -1, true, 0); tape(-1, 0, false, 0); post(1, -1, 1); post(-1, 1, 1);
  out.push(part('box', 0, 0, 0, 3.4, 0.45, 3.4, C.petrol, { o: 2 }));
  tape(1, 0, false, 3); tape(0, 1, true, 3); post(1, 1, 4);
  return out;
}
export { part };
