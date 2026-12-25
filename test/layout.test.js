import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { place, toJobs, hero, yearsOf, CAPACITY } from '../src/layout.js';

const jobs = toJobs(JSON.parse(readFileSync(new URL('../data/pulls.json', import.meta.url))));

test('every job is placed exactly once, on an open machine, in every state', () => {
  for (const policy of ['group', 'spread', 'pack']) for (let bits = 0; bits < 8; bits++) {
    const open = [0, 1, 2].map((i) => Boolean(bits & (1 << i)));
    const out = place(jobs, open, policy);
    assert.equal(out.length, jobs.length);
    assert.equal(new Set(out.map((p) => `${p.machine}:${p.slot}`)).size, jobs.length);
    for (const p of out) {
      if (bits === 0) assert.equal(p.machine, null);
      else assert.ok(open[p.machine] && p.slot < CAPACITY);
    }
    for (const narrow of [false, true]) {
      const pos = hero(out, open, narrow).blocks;
      assert.equal(new Set(pos.map((b) => [b.x, b.y, b.z].map((n) => n.toFixed(3)).join())).size, jobs.length);
    }
  }
});

test('grouped placement is a truthful chart of the data', () => {
  const out = place(jobs, [true, true, true], 'group');
  out.forEach((p, i) => assert.equal(p.machine, jobs[i].home));
  assert.equal(yearsOf(jobs).reduce((n, [, c]) => n + c, 0), jobs.filter((j) => j.home === 0).length);
});
