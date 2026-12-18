/**
 * Ghost tutorial before the first game (same idea as Sum 32, TASK-067 / DEC-058).
 * A ghost plays alone with the real engine:
 *   1. taps a column whose colour can hit: the shooter clears outer cells of its colour;
 *   2. taps a wrong colour: after a full lap without a hit it goes back to its column;
 *   3. taps a good one again.
 * Any tap skips it and starts the game. It does not come back (kept on the phone and the
 * server), except with ?tutorial or startapp=tutorial.
 *
 * The taps are not written by hand: they are found by simulating, so the tutorial keeps
 * working when the rules change.
 */
import { launchBlock, newGame, RULES, step, tap, type GameState, type Rules } from '../rules/index.ts';
import { exposedColors } from './exposed.ts';

export const TUTORIAL_SEED = 3;
export const tutorialRules = (): Rules => RULES;

export interface TutorialStep { tick: number; col: number; caption: string; after: string }
export interface TutorialPlan { seed: number; rules: Rules; steps: TutorialStep[]; endTick: number }

/** Plays the given steps and returns the state right before tick `upTo` (no tap at upTo). */
function playTo(seed: number, rules: Rules, steps: TutorialStep[], upTo: number): GameState {
  const s = newGame(seed, rules, true);
  let i = 0;
  while (s.tick < upTo && !s.ended) {
    if (i < steps.length && steps[i]!.tick === s.tick) { tap(s, steps[i]!.col); i++; }
    step(s);
  }
  return s;
}

function pick(s: GameState, wantGood: boolean): number {
  const ex = exposedColors(s);
  for (let c = 0; c < s.rules.columns; c++) {
    if (launchBlock(s, c)) continue;
    if (ex.has(s.cols[c]![0]!.color) === wantGood) return c;
  }
  return -1;
}

function planFor(seed: number): TutorialPlan | null {
  const rules = tutorialRules();
  const steps: TutorialStep[] = [];
  const a = 40;
  const ca = pick(playTo(seed, rules, steps, a), true);
  if (ca < 0) return null;
  steps.push({ tick: a, col: ca, caption: 'Tap a column to send its shooter onto the belt…', after: 'It hits the outer cells of its own colour.' });
  const b = a + 170;
  const cb = pick(playTo(seed, rules, steps, b), false);
  if (cb < 0) return null;
  steps.push({ tick: b, col: cb, caption: 'Now a colour that can’t reach anything…', after: 'A full lap with no hit: it goes back to its column.' });
  const c = b + 170;
  const cc = pick(playTo(seed, rules, steps, c), true);
  if (cc < 0) return null;
  steps.push({ tick: c, col: cc, caption: 'Pick colours that can hit…', after: 'Clear as many pictures as you can in 60 seconds!' });
  // the wrong shooter must really come back
  const s = playTo(seed, rules, steps, b + rules.lap + 30);
  if (!s.events!.some(e => e.type === 'back')) return null;
  return { seed, rules, steps, endTick: b + rules.lap + 90 };
}

/** What the game needs to run it frame by frame. */
export class TutorialRun {
  readonly s: GameState;
  private i = 0;
  caption = '';
  /** ms to the ghost's next tap (to animate the finger); null if none left */
  nextTapIn: number | null = null;
  /** column of the next tap (to place the finger) */
  nextCol = 0;
  tapFlash = 0;
  done = false;

  constructor(readonly plan: TutorialPlan) {
    this.s = newGame(plan.seed, plan.rules, true);
    this.caption = plan.steps[0]!.caption;
    this.nextCol = plan.steps[0]!.col;
  }

  /** One tick: taps when due, advances and updates the caption. */
  tick() {
    const s = this.s, st = this.plan.steps[this.i];
    if (this.done) return;
    if (st && s.tick === st.tick) {
      tap(s, st.col);
      this.tapFlash = 18;
      this.caption = st.after;
      this.i++;
    }
    step(s);
    if (this.tapFlash > 0) this.tapFlash--;
    const nx = this.plan.steps[this.i];
    if (nx) this.nextCol = nx.col;
    // the next caption shows 1 s before its tap, after letting the previous one be read
    const prev = this.plan.steps[this.i - 1];
    if (nx && prev && nx.tick - s.tick === 60 && nx.tick - prev.tick > 90) this.caption = nx.caption;
    this.nextTapIn = nx ? ((nx.tick - s.tick) * 1000) / s.rules.tickHz : null;
    if (!nx && s.tick >= this.plan.endTick) { this.done = true; this.caption = 'Your turn! Tap to start.'; }
  }
}

/** Tutorial plan; if the usual seed does not give the steps (new rules), try others. */
export function planTutorial(): TutorialPlan | null {
  for (const seed of [TUTORIAL_SEED, 7, 1, 11, 21, 5, 9, 13, 17, 25]) {
    const p = planFor(seed);
    if (p) return p;
  }
  return null;
}
