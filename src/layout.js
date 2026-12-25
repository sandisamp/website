// Pure geometry shared by the 3D scene, the build-time SVGs and the tests.
// Positions use screen-friendly axes: r = right, f = toward the viewer, y = up.
const S = Math.SQRT1_2;
export const PITCH = (32 * Math.PI) / 180;
export const at = (r, f, y = 0) => ({ x: (r + f) * S, y, z: (f - r) * S });

export const COLORS = {
  ink: '#0B2730', petrol: '#123C49', pale: '#C2D0D3',
  marigold: '#F4B223', red: '#C92A1A', blue: '#1D5BC4',
};
// The three kinds of work shown on the stage. Block counts are illustrative, not statistics.
export const AREAS = [
  { name: 'HPC scheduling', color: COLORS.marigold, blocks: 18 },
  { name: 'OpenShift', color: COLORS.red, blocks: 12 },
  { name: 'IBM Z', color: COLORS.blue, blocks: 6 },
];
export const jobs = AREAS.flatMap((a, home) => Array.from({ length: a.blocks }, () => ({ home })));
export const colors = jobs.map((j) => AREAS[j.home].color);

export const BLOCK = { w: 1, h: 0.62, d: 1 };
const PITCH_XZ = 1.08, PITCH_Y = 0.64, PLINTH = 0.45;
export const CAPACITY = 45; // 3 x 3 footprint, 5 layers

/** Assign each job to an open machine, or to the waiting lane when none is open. */
export function place(jobs, open, policy = 'group') {
  const count = open.map(() => 0);
  let waiting = 0;
  const fewest = () => {
    let best = -1;
    open.forEach((isOpen, m) => {
      if (isOpen && count[m] < CAPACITY && (best < 0 || count[m] < count[best])) best = m;
    });
    return best;
  };
  return jobs.map((job) => {
    let m;
    if (policy === 'pack') m = open.findIndex((o, i) => o && count[i] < CAPACITY);
    else if (policy === 'group' && open[job.home] && count[job.home] < CAPACITY) m = job.home;
    else m = fewest();
    return m < 0 ? { machine: null, slot: waiting++ } : { machine: m, slot: count[m]++ };
  });
}

export const machinesAt = (narrow) =>
  narrow ? [[0, 0], [-2.65, 2.7], [2.65, 2.7]] : [[-5.4, 0], [0, 0], [5.4, 0]];
const CORDON = [5.4, 8.1];

const CELLS = [[-1, -1], [-1, 0], [0, -1], [-1, 1], [0, 0], [1, -1], [0, 1], [1, 0], [1, 1]];
export function slotPos(machine, slot, narrow) {
  if (machine === null) {
    const perRow = 6, row = Math.floor(slot / perRow), col = slot % perRow;
    const step = PITCH_XZ / S;
    const r0 = narrow ? -4.2 : -7.1, f0 = narrow ? 7.4 : 5;
    return at(r0 + col * step + (row % 2) * (step / 2), f0 + (row * step) / 2);
  }
  const c = at(...machinesAt(narrow)[machine]);
  const [i, k] = CELLS[slot % 9];
  return { x: c.x + i * PITCH_XZ, y: PLINTH + Math.floor(slot / 9) * PITCH_Y, z: c.z + k * PITCH_XZ };
}

const boxAt = (r, f, w, h, d, color, y = 0, extra) => ({ ...at(r, f, y), w, h, d, color, ...extra });

export function cordonProps(r, f, plinth = COLORS.pale, band = COLORS.marigold) {
  const c = at(r, f), e = 1.95, H = 1.25, out = [];
  const post = (i, k) => out.push({ x: c.x + i * e, y: 0, z: c.z + k * e, w: 0.16, h: H, d: 0.16, color: COLORS.ink });
  const tape = (i, k, alongX) => out.push({
    x: c.x + i * e, y: H - 0.42, z: c.z + k * e,
    w: alongX ? 2 * e - 0.16 : 0.05, h: 0.24, d: alongX ? 0.05 : 2 * e - 0.16, color: band,
  });
  post(-1, -1); tape(0, -1, true); tape(-1, 0, false); post(1, -1); post(-1, 1);
  out.push({ ...c, w: 3.4, h: PLINTH, d: 3.4, color: plinth });
  tape(1, 0, false); tape(0, 1, true); post(1, 1);
  return out;
}

/** The hero: three machines, a waiting lane and, on wide screens, the cordoned one. */
export function hero(placements, open, narrow) {
  const props = machinesAt(narrow).map(([r, f], m) =>
    boxAt(r, f, 3.4, PLINTH, 3.4, open[m] ? COLORS.petrol : COLORS.pale, 0, { machine: m }));
  if (!narrow) props.push(...cordonProps(...CORDON));
  return {
    view: narrow ? { r0: -5.3, r1: 5.3, y0: -7.1, y1: 3.9 } : { r0: -8.2, r1: 8.2, y0: -6.5, y1: 4.1 },
    props,
    blocks: placements.map((p) => ({ ...slotPos(p.machine, p.slot, narrow), s: 1 })),
  };
}

const hidden = { x: 0, y: 0, z: 0, s: 0 };

/** A small compute cluster: nine nodes, two jobs on each. */
export function cluster(jobs) {
  const gap = 2.15, node = (i) => ({ x: ((i % 3) - 1) * gap, z: (Math.floor(i / 3) - 1) * gap });
  const order = [0, 1, 3, 2, 4, 6, 5, 7, 8];
  let n = 0;
  return {
    view: { r0: -5, r1: 5, y0: -3.1, y1: 4 },
    props: order.map((i) => ({ ...node(i), y: 0, w: 1.6, h: 0.3, d: 1.6, color: COLORS.petrol })),
    blocks: jobs.map((j) => {
      if (j.home !== 0) return hidden;
      const k = n++;
      return { ...node(order[k % 9]), y: 0.3 + Math.floor(k / 9) * PITCH_Y * 1.15, s: 1.15 };
    }),
    labels: [],
  };
}

export function partitions(jobs) {
  const bay = 2.1, H = 2.7, D = 1.8, c = COLORS.petrol, xs = [-1.5, -0.5, 0.5, 1.5].map((i) => i * bay);
  const wall = (x) => ({ x, y: 0.25, z: 0, w: 0.16, h: H, d: D, color: c });
  let n = 0;
  return {
    view: { r0: -4.2, r1: 4.2, y0: -2.6, y1: 4.4 },
    props: [
      { x: 0, y: 0, z: 0, w: 3 * bay + 0.5, h: 0.25, d: D + 0.35, color: COLORS.ink },
      { x: 0, y: 0.25, z: -D / 2, w: 3 * bay, h: H, d: 0.12, color: c },
      ...xs.map(wall),
      { x: 0, y: 0.25 + H, z: 0, w: 3 * bay + 0.16, h: 0.16, d: D, color: c },
    ],
    blocks: jobs.map((j) => {
      if (j.home !== 2) return hidden;
      const k = n++;
      return { x: ((k % 3) - 1) * bay, y: 0.25 + Math.floor(k / 3) * PITCH_Y * 1.4, z: 0.28, s: 1.4 };
    }),
    labels: [],
  };
}

export function mainframe(jobs) {
  let n = 0;
  return {
    view: { r0: -4.6, r1: 4.6, y0: -3.1, y1: 3.5 },
    props: [{ x: 0, y: 0, z: 0, w: 9, h: PLINTH, d: 2.3, color: COLORS.petrol }],
    blocks: jobs.map((j) => {
      if (j.home !== 1) return hidden;
      const k = n++;
      return { x: ((k % 6) - 2.5) * 1.46, y: PLINTH + Math.floor(k / 6) * PITCH_Y * 1.25, z: 0, s: 1.25 };
    }),
    labels: [],
  };
}
