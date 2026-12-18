import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planTutorial, TutorialRun } from '../src/client/tutorial.ts';

test('ghost tutorial: a good shot, a wrong colour that comes back, another good shot, then it ends', () => {
  const p = planTutorial();
  assert.ok(p, 'no tutorial plan found');
  assert.equal(p.steps.length, 3);
  const run = new TutorialRun(p);
  const seen: string[] = [];
  for (let i = 0; i < 4000 && !run.done; i++) {
    run.tick();
    for (const e of run.s.events!) if (e.type === 'launch' || e.type === 'back') seen.push(e.type);
    if (run.s.events!.some(e => e.type === 'shot') && !seen.includes('shot')) seen.push('shot');
    run.s.events!.length = 0;
  }
  assert.ok(run.done);
  assert.deepEqual(seen.filter(x => x !== 'shot'), ['launch', 'launch', 'launch', 'back']);
  assert.ok(seen.includes('shot'));
  assert.ok(p.endTick / 60 < 16, `lasts ${p.endTick / 60} s`);
});
