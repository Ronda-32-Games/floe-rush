import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTION_SECONDS, cuesFor, musicIntensity, riserBar, SCALE, sectionAt, shotNote } from '../src/client/cues.ts';
import type { SimEvent } from '../src/rules/index.ts';

test('S5: each game event maps to its sound cue (plip, pop, back, clear)', () => {
  const evs: SimEvent[] = [
    { type: 'launch', col: 0, id: 1, color: 1 },
    { type: 'shot', id: 1, color: 1, pos: 9, cx: 0, cy: 11, left: 2 },
    { type: 'spent', id: 1, color: 1, pos: 9 },
    { type: 'back', id: 2, col: 1, color: 2, pos: 312 },
    { type: 'clear', pic: 3, bonus: 400 },
    { type: 'picture', pic: 4 },
    { type: 'end', cause: 'time' },
  ];
  assert.deepEqual(cuesFor(evs).map(c => c.cue), ['launch', 'plip', 'pop', 'back', 'clear', 'end']);
});

test('S5: each shot climbs the scale, wraps at the top and restarts after a clear', () => {
  const shots = { n: 0 };
  const shot = (): SimEvent => ({ type: 'shot', id: 1, color: 1, pos: 9, cx: 0, cy: 0, left: 1 });
  const a = cuesFor([shot()], shots)[0]!, b = cuesFor([shot()], shots)[0]!;
  assert.equal(a.note, SCALE[0]);
  assert.ok(b.note! > a.note!);
  assert.equal(shotNote(SCALE.length), SCALE[0]);
  cuesFor([{ type: 'clear', pic: 0, bonus: 200 }], shots);
  assert.equal(cuesFor([shot()], shots)[0]!.note, SCALE[0]);
});

test('in a match the music goes chill, groove, action and back to chill', () => {
  const at = (bar: number) => sectionAt(bar, 'play', 1);
  assert.deepEqual([0, 3].map(at), ['chill', 'chill']);
  assert.deepEqual([4, 11].map(at), ['groove', 'groove']);
  assert.deepEqual([12, 19].map(at), ['action', 'action']);
  assert.deepEqual([20, 23].map(at), ['chill', 'chill']);
  assert.equal(at(24), 'chill', 'the form loops');
});

test('the menu stays chill and the last 15 s are always action', () => {
  assert.equal(sectionAt(14, 'menu', 1), 'chill');
  assert.equal(sectionAt(0, 'play', 2), 'action');
  assert.equal(musicIntensity(ACTION_SECONDS + 1), 1);
  assert.equal(musicIntensity(ACTION_SECONDS), 2);
});

test('a riser plays in the bar before the action starts', () => {
  assert.equal(riserBar(11, 'play'), true);
  assert.equal(riserBar(10, 'play'), false);
  assert.equal(riserBar(11, 'menu'), false);
});
