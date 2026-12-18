/**
 * Reference runs ("golden"). Generated in Node (V8); the phone replays them in its
 * own engine with ?selftest (or startapp=selftest). If an iPhone (JavaScriptCore)
 * gives another checksum, the rules are not deterministic there.
 * Regenerate ONLY when the rules change on purpose (and bump rulesVersion):
 *   npm run golden
 */
import { writeFileSync } from 'node:fs';
import { replay } from '../src/rules/index.ts';
import { playBot } from './bot.ts';

const cases = [
  { seed: 32, bot: { skill: 0.95, delay: 20, rngSeed: 1 } },
  { seed: 1, bot: { skill: 0.6, delay: 30, rngSeed: 2 } },
  { seed: 20261217, bot: { skill: 0.3, delay: 15, rngSeed: 3 } },
  { seed: 0xffffffff, bot: { skill: 0.85, delay: 25, rngSeed: 4 } },
  { seed: 777, bot: { skill: 1, delay: 10, rngSeed: 5 } },
  { seed: 4242, bot: { skill: 0.5, delay: 40, rngSeed: 6 } },
];

const out = cases.map(({ seed, bot }) => {
  const taps = playBot(seed, bot);
  const r = replay({ seed, taps });
  if (!r.ok) throw new Error(`golden ${seed} invalid: ${r.reason}`);
  const { score, pics, checksum, ticks } = r.result;
  console.log(`seed ${seed}: score ${score}, ${pics} pictures, ${taps.length} taps, checksum ${checksum.toString(16)}`);
  return { seed, taps, expect: { score, pics, checksum, ticks } };
});

writeFileSync(new URL('../src/client/golden.json', import.meta.url), JSON.stringify(out) + '\n');
