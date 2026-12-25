import test from 'node:test';
import assert from 'node:assert/strict';
import { WORK, LOOPS } from '../src/dioramas.js';
import { character, pose, LOOP } from '../src/character.js';

const close = (a, b) => ['x', 'y', 'z', 'w', 'h', 'd', 's'].every((k) => Math.abs(a[k] - b[k]) < 0.02);

for (const { id, frame } of WORK) {
  test(`${id}: every frame is complete and valid`, () => {
    const count = frame(0).length;
    for (let t = 0; t < 30; t += 0.05) {
      const parts = frame(t);
      assert.equal(parts.length, count);
      for (const p of parts) {
        for (const k of ['x', 'y', 'z', 'w', 'h', 'd', 's', 'ry']) assert.ok(Number.isFinite(p[k]), `${k} at ${t}`);
        assert.match(p.c, /^#[0-9a-f]{6}$/i);
      }
    }
  });
  test(`${id}: loops without a jump`, () => {
    const end = frame(LOOPS[id] - 0.001), start = frame(LOOPS[id] + 0.001);
    end.forEach((p, i) => { if (p.s > 0.02 && start[i].s > 0.02) assert.ok(close(p, start[i]), `part ${i}`); });
  });
}

test('character: every pose is valid and drives a part that exists', () => {
  const drawn = character();
  for (const name of Object.keys(pose(0))) assert.ok(drawn.includes(`data-p="${name}"`), name);
  for (let t = 0; t < LOOP; t += 0.04) assert.doesNotMatch(JSON.stringify(pose(t, { x: 1, y: -1 })), /NaN|undefined|Infinity/);
});
