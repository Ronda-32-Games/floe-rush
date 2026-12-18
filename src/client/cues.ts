/**
 * Which sound each game event plays. Pure functions (no Web Audio), so they are testable
 * in Node; audio.ts turns the cues into sound.
 */
import type { SimEvent } from '../rules/index.ts';

/** C major pentatonic, two octaves (Hz). Each shot climbs one step; it wraps at the top. */
export const SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880] as const;

export type CueName = 'launch' | 'plip' | 'thunk' | 'back' | 'pop' | 'clear' | 'end';
export interface Cue { cue: CueName; note?: number }

/** Note of the n-th shot in a row (counted by the caller). */
export function shotNote(n: number): number {
  return SCALE[((Math.floor(n) % SCALE.length) + SCALE.length) % SCALE.length]!;
}

/** Sound cues for the events of one tick. `shots` counts shots so far, for the rising pitch. */
export function cuesFor(evs: readonly SimEvent[], shots = { n: 0 }): Cue[] {
  const out: Cue[] = [];
  for (const e of evs) {
    switch (e.type) {
      case 'launch': out.push({ cue: 'launch', note: 330 }); break;
      case 'shot': out.push({ cue: 'plip', note: shotNote(shots.n++) }); break;
      case 'spent': out.push({ cue: 'pop' }); break;
      case 'back': out.push({ cue: 'back' }); break;
      case 'clear': out.push({ cue: 'clear' }); shots.n = 0; break;
      case 'end': out.push({ cue: 'end' }); break;
    }
  }
  return out;
}

export type Section = 'chill' | 'groove' | 'action';

/** Song form in a match, one entry per bar (24 bars ≈ 51 s at 112 BPM), then it loops. */
const FORM: readonly Section[] = [
  ...Array<Section>(4).fill('chill'),
  ...Array<Section>(8).fill('groove'),
  ...Array<Section>(8).fill('action'),
  ...Array<Section>(4).fill('chill'),
];

/** Section that plays at a bar. The menu stays chill; in the last 15 s it is always action. */
export function sectionAt(bar: number, mode: 'menu' | 'play', intensity: 1 | 2): Section {
  if (mode === 'menu') return 'chill';
  if (intensity === 2) return 'action';
  return FORM[bar % FORM.length]!;
}

/** True in the bar right before the action starts: a noise riser builds into it. */
export function riserBar(bar: number, mode: 'menu' | 'play'): boolean {
  if (mode === 'menu') return false;
  const i = bar % FORM.length;
  return FORM[i] !== 'action' && FORM[(i + 1) % FORM.length] === 'action';
}

/** Seconds left from which the music stays in the action section. */
export const ACTION_SECONDS = 15;

/** Music layers: 1 normal, 2 in the last ACTION_SECONDS (forces the action section). */
export function musicIntensity(secondsLeft: number): 1 | 2 {
  return secondsLeft <= ACTION_SECONDS ? 2 : 1;
}
