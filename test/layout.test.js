import test from 'node:test';
import assert from 'node:assert/strict';
import { jobs, hero, cluster, partitions, mainframe } from '../src/layout.js';

test('no two blocks in the hero share a position', () => {
  const spots = hero(jobs).blocks.map((b) => [b.x, b.y, b.z].map((n) => n.toFixed(3)).join());
  assert.equal(new Set(spots).size, jobs.length);
});

test('each chapter shows only its own kind of work', () => {
  [cluster, mainframe, partitions].forEach((formation, home) => {
    formation(jobs).blocks.forEach((b, i) => assert.equal(b.s > 0, jobs[i].home === home));
  });
});
