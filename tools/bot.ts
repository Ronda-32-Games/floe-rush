/**
 * Automatic player for tests: realistic runs (good picks, wrong picks that come
 * back after an empty lap, idle time) without a phone.
 */
import { encodeTap, launchBlock, newGame, step, tap, type GameState } from '../src/rules/sim.ts';
import { type Rules, RULES, mulberry32 } from '../src/rules/index.ts';
import { exposedColors } from '../src/client/exposed.ts';

export { exposedColors };

export interface BotOpts {
  /** 0..1: chance of picking a column whose colour can hit right now */
  skill: number;
  /** ticks it waits between taps */
  delay: number;
  rngSeed: number;
}

export function playBot(seed: number, o: BotOpts, rules: Rules = RULES): number[] {
  const s = newGame(seed, rules);
  const rnd = mulberry32(o.rngSeed);
  const taps: number[] = [];
  let wait = 0;
  while (!s.ended) {
    if (wait > 0) wait--;
    else {
      const open = [0, 1, 2].filter(c => c < rules.columns && !launchBlock(s, c));
      if (open.length) {
        const ex = exposedColors(s);
        const good = open.filter(c => ex.has(s.cols[c]![0]!.color));
        const pool = good.length && rnd() < o.skill ? good : open;
        const c = pool[Math.floor(rnd() * pool.length)]!;
        const t = s.tick;
        if (tap(s, c)) taps.push(encodeTap(t, c));
        wait = o.delay;
      }
    }
    step(s);
  }
  return taps;
}
