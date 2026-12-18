import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COLOR_KEYS, encodeTap, launchBlock, makeRules, makeShooters, mulberry32, newGame, PICTURES, pictureCells,
  replay, resultOf, RULES, ringCell, step, tap, targetAt, validate, type GameState,
} from '../src/rules/index.ts';
import { exposedColors, playBot } from '../tools/bot.ts';

const run = (s: GameState, ticks: number) => { for (let i = 0; i < ticks && !s.ended; i++) step(s); };

test('every picture is 12x12 with known colours and enough cells', () => {
  assert.ok(PICTURES.length >= 16);
  for (const p of PICTURES) {
    assert.equal(p.rows.length, 12, p.name);
    for (const row of p.rows) {
      assert.equal(row.length, 12, `${p.name}: "${row}"`);
      for (const ch of row) assert.ok(ch === '.' || COLOR_KEYS.includes(ch), `${p.name}: ${ch}`);
    }
    const n = pictureCells(p).filter(Boolean).length;
    assert.ok(n >= 40 && n <= 120, `${p.name}: ${n} cells`);
  }
});

test('S3: shooter ammo covers each colour of a picture exactly', () => {
  for (const p of PICTURES) {
    const cells = pictureCells(p);
    const sh = makeShooters(cells, mulberry32(9), RULES);
    const want = new Map<number, number>(), got = new Map<number, number>();
    for (const c of cells) if (c) want.set(c, (want.get(c) ?? 0) + 1);
    for (const s of sh) got.set(s.color, (got.get(s.color) ?? 0) + s.ammo);
    assert.deepEqual([...got].sort(), [...want].sort(), p.name);
    for (const s of sh) assert.ok(s.ammo >= 1 && s.ammo <= RULES.ammoMax, `${p.name}: ammo ${s.ammo}`);
  }
});

test('S3: same seed gives the same pictures and queues; another seed differs', () => {
  const a = newGame(123, RULES), b = newGame(123, RULES), c = newGame(124, RULES);
  assert.deepEqual(a.order, b.order);
  assert.deepEqual(a.cols, b.cols);
  assert.notDeepEqual([a.order, a.cols], [c.order, c.cols]);
});

test('S3: every picture of many seeds can be cleared (a careful bot never gets stuck)', () => {
  const long = makeRules({ roundSeconds: 3600 });
  for (let seed = 1; seed <= 40; seed++) {
    const s = newGame(seed, long);
    const ex0 = s.picNo;
    // play until 3 pictures are done; a stuck picture would hit the tick cap
    while (s.pics < 3 && !s.ended) {
      const ex = exposedColors(s);
      for (let c = 0; c < long.columns; c++) {
        if (!launchBlock(s, c) && (ex.has(s.cols[c]![0]!.color) || s.belt.length === 0)) { tap(s, c); break; }
      }
      step(s);
    }
    assert.equal(s.pics, 3, `seed ${seed} stuck at picture ${s.picNo - ex0}`);
  }
});

test('S1: the belt is the ring around the picture and a lap returns to the entrance', () => {
  const r = RULES, N = r.gridN;
  assert.deepEqual(ringCell(0, r), [-1, N]);
  assert.deepEqual(ringCell(1, r), [0, N]);
  assert.deepEqual(ringCell(N + 1, r), [N, N]);
  assert.deepEqual(ringCell(4 * (N + 1), r), [-1, N]);
  assert.equal(r.lap, 4 * (N + 1) * r.sub);
});

test('S1: a shooter clears only the first filled cell of its colour on a line', () => {
  const s = newGame(5, RULES, true);
  const N = RULES.gridN;
  s.grid = Array(N * N).fill(0);
  const red = COLOR_KEYS.indexOf('r') + 1, blue = COLOR_KEYS.indexOf('b') + 1;
  // column 0: blue at the bottom hides red above it
  s.grid[(N - 1) * N + 0] = blue;
  s.grid[(N - 2) * N + 0] = red;
  s.left = 2;
  s.cols = [[{ color: red, ammo: 1 }], [{ color: blue, ammo: 1 }], []];
  const bottomCol0 = RULES.sub + (RULES.sub >> 1);
  assert.equal(targetAt(s, bottomCol0), (N - 1) * N);
  assert.ok(tap(s, 0));
  run(s, bottomCol0);
  assert.equal(s.grid[(N - 2) * N], red, 'red is blocked by blue from below');
  assert.equal(s.cells, 0);
  // blue goes next: from below it hits blue
  run(s, RULES.entryGap);
  assert.ok(tap(s, 1));
  run(s, bottomCol0);
  assert.equal(s.grid[(N - 1) * N], 0, 'blue cleared');
  assert.equal(s.cells, 1);
  assert.ok(s.events!.some(e => e.type === 'spent'), 'out of ammo: it leaves');
});

test('S1: a full lap without a hit sends the shooter back to its column', () => {
  const s = newGame(5, RULES, true);
  const N = RULES.gridN;
  s.grid = Array(N * N).fill(0);
  s.grid[0] = COLOR_KEYS.indexOf('r') + 1;
  s.left = 1;
  const green = COLOR_KEYS.indexOf('g') + 1;
  s.cols = [[{ color: green, ammo: 3 }], [], []];
  assert.ok(tap(s, 0));
  run(s, RULES.lap - 1);
  assert.equal(s.belt.length, 1);
  run(s, 1);
  assert.equal(s.belt.length, 0);
  assert.deepEqual(s.cols[0], [{ color: green, ammo: 3 }]);
  assert.equal(s.backs, 1);
});

test('S1: a full belt or a busy entrance blocks a tap without changing anything', () => {
  const s = newGame(8, RULES);
  assert.ok(tap(s, 0));
  assert.equal(launchBlock(s, 1), 'entrance');
  assert.equal(tap(s, 1), false);
  for (let i = 1; i < RULES.beltCap; i++) { run(s, RULES.entryGap); assert.ok(tap(s, i % 3), `tap ${i}`); }
  run(s, RULES.entryGap);
  if (s.belt.length >= RULES.beltCap) {
    assert.equal(launchBlock(s, 0), 'belt_full');
    assert.equal(tap(s, 0), false);
  }
  assert.equal(launchBlock(s, 7), 'bad_col');
});

test('S2: the round lasts 60 s and clearing a picture scores 200 + speed bonus', () => {
  const s = newGame(3, RULES, true);
  run(s, 100000);
  assert.ok(s.ended);
  assert.equal(s.tick, 60 * 60);
  const t = newGame(3, RULES, true);
  t.grid = Array(RULES.gridN ** 2).fill(0);
  t.left = 0;
  t.picStart = t.tick - 59;
  run(t, 1); // cleared 1 s after the picture came in
  const clear = t.events!.find(e => e.type === 'clear');
  assert.ok(clear && clear.type === 'clear');
  assert.equal(clear.bonus, 200 + (30 - 1) * 10);
  assert.equal(t.pics, 1);
  assert.ok(t.events!.filter(e => e.type === 'picture').length === 2, 'the next picture comes in');
});

const bots = [
  { skill: 1, delay: 12, rngSeed: 1 },
  { skill: 0.6, delay: 30, rngSeed: 2 },
  { skill: 0.2, delay: 45, rngSeed: 3 },
];

test('same seed and taps: same result, bit for bit', () => {
  for (const b of bots) {
    const taps = playBot(99, b);
    const x = replay({ seed: 99, taps }), y = replay({ seed: 99, taps });
    assert.ok(x.ok && y.ok);
    assert.deepEqual(x.result, y.result);
  }
});

test('a better player scores more', () => {
  const avg = (b: typeof bots[number]) => {
    let sum = 0;
    for (let seed = 1; seed <= 10; seed++) { const o = replay({ seed, taps: playBot(seed, b) }); assert.ok(o.ok); sum += o.result.score; }
    return sum / 10;
  };
  const [a, b, c] = bots.map(avg) as [number, number, number];
  assert.ok(a > b && b > c, `${a} > ${b} > ${c}`);
});

test('the validator accepts the real run and rejects cheats', () => {
  const taps = playBot(42, bots[1]!);
  const ok = replay({ seed: 42, taps });
  assert.ok(ok.ok);
  const claim = { score: ok.result.score, pics: ok.result.pics };
  assert.ok(validate({ seed: 42, taps }, claim).ok);
  assert.equal((validate({ seed: 42, taps }, { ...claim, score: claim.score + 10 }) as { reason: string }).reason, 'claim_mismatch');
  assert.equal((validate({ seed: 43, taps }, claim) as { reason: string }).reason !== undefined, true);
  assert.equal((validate({ seed: 42, taps: [5, 4] }) as { reason: string }).reason, 'taps_not_increasing');
  assert.equal((validate({ seed: 42, taps: [encodeTap(1, 3)] }) as { reason: string }).reason, 'tap_out_of_range');
  assert.equal((validate({ seed: 42, taps: [encodeTap(RULES.maxRunTicks, 0)] }) as { reason: string }).reason, 'tap_out_of_range');
  assert.equal((validate({ seed: -1, taps: [] }) as { reason: string }).reason, 'bad_seed');
  // two taps in the same tick: the second hits the busy entrance
  assert.equal((validate({ seed: 42, taps: [encodeTap(1, 0), encodeTap(1, 1)] }) as { reason: string }).reason, 'tap_without_effect');
});

test('the result carries score, pictures and checksum', () => {
  const s = newGame(1, RULES);
  run(s, 100000);
  const r = resultOf(s);
  assert.equal(r.rulesVersion, 'lx-rules-1');
  assert.equal(r.cause, 'time');
  assert.equal(r.score, 0);
  assert.equal(typeof r.checksum, 'number');
});

test('the replay fits easily in a free Worker CPU budget (10 ms)', () => {
  const runs = [] as { seed: number; taps: number[] }[];
  for (let seed = 100; seed < 130; seed++) runs.push({ seed, taps: playBot(seed, bots[0]!) });
  const t0 = performance.now();
  for (const r of runs) replay(r);
  const per = (performance.now() - t0) / runs.length;
  console.log(`  average replay: ${per.toFixed(2)} ms`);
  assert.ok(per < 5, `${per} ms per run`);
});
