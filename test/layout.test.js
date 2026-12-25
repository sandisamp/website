import test from 'node:test';
import assert from 'node:assert/strict';
import { place, jobs, hero, cluster, partitions, mainframe, CAPACITY } from '../src/layout.js';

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

test('each chapter shows only its own kind of work', () => {
  [cluster, mainframe, partitions].forEach((formation, home) => {
    formation(jobs).blocks.forEach((b, i) => assert.equal(b.s > 0, jobs[i].home === home));
  });
});
