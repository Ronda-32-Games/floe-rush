/**
 * The game. It runs in fixed 1/60 s steps (ticks). The only player input is
 * "tapped column C at tick N", so a whole run is (seed, list of taps), encoded
 * as tick * 4 + column. The phone plays it and the server replays it with this
 * same file.
 *
 * Rules:
 * - A 12x12 pixel picture sits inside a belt: the ring of cells around it.
 * - Below, 3 queue columns of colour shooters, each with an ammo count.
 * - Tapping a column sends its front shooter onto the belt (at most beltCap on the
 *   belt, and the entrance must be free).
 * - On the belt, each time a shooter passes a row or column it looks inward: if the
 *   first filled cell on that line has its colour, it clears it and uses one ammo.
 * - Out of ammo: it leaves. A full lap without a single hit: it goes back to the end
 *   of the column it came from (time lost, nothing else).
 * - The ammo of a picture's shooters equals its cells, so every picture can be cleared.
 * - Clear a picture and the next one comes in. The round lasts 60 s.
 * - Score: 10 per cell, +200 per picture, +10 per second under 30 s for that picture.
 *
 * Integers only: identical in every JavaScript engine.
 */
import type { Rules } from './config.ts';
import { mix, mulberry32, type Rng } from './rng.ts';
import { PICTURES, pictureCells } from './pictures.ts';

export interface Shooter {
  /** cell value of its colour (COLOR_KEYS index + 1) */
  color: number;
  ammo: number;
}

export interface BeltShooter extends Shooter {
  /** sub step along the belt, 0 = entrance (bottom-left corner) */
  pos: number;
  /** column it came from (where it returns after an empty lap) */
  col: number;
  hit: boolean;
  /** unique id for the renderer */
  id: number;
}

export type SimEvent =
  | { type: 'launch'; col: number; id: number; color: number }
  | { type: 'shot'; id: number; color: number; pos: number; cx: number; cy: number; left: number }
  | { type: 'spent'; id: number; color: number; pos: number }
  | { type: 'back'; id: number; col: number; color: number; pos: number }
  | { type: 'clear'; pic: number; bonus: number }
  | { type: 'picture'; pic: number }
  | { type: 'end'; cause: 'time' };

export type LaunchBlock = 'ended' | 'bad_col' | 'empty' | 'belt_full' | 'entrance';

export interface GameState {
  readonly rules: Rules;
  readonly seed: number;
  /** picture order of this seed (indexes into PICTURES) */
  readonly order: number[];
  tick: number;
  /** pictures started so far - 1 (index into order, wraps) */
  picNo: number;
  picIndex: number;
  picStart: number;
  grid: number[];
  left: number;
  cols: Shooter[][];
  belt: BeltShooter[];
  nextId: number;
  score: number;
  pics: number;
  cells: number;
  taps: number;
  backs: number;
  ended: boolean;
  endCause: 'time' | null;
  checksum: number;
  /** null = do not keep events (server) */
  events: SimEvent[] | null;
}

// ---- checksum -----------------------------------------------------------
function hashInt(h: number, v: number): number {
  h = Math.imul(h ^ (v & 0xff), 16777619);
  h = Math.imul(h ^ ((v >>> 8) & 0xff), 16777619);
  h = Math.imul(h ^ ((v >>> 16) & 0xff), 16777619);
  return Math.imul(h ^ (v >>> 24), 16777619) >>> 0;
}

function shuffle<T>(a: T[], rnd: Rng): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = a[i]!; a[i] = a[j]!; a[j] = t;
  }
  return a;
}

/** Shooters for a picture: each colour's cells split into chunks of ammoMin..ammoMax. */
export function makeShooters(cells: readonly number[], rnd: Rng, r: Rules): Shooter[] {
  const counts = new Map<number, number>();
  for (const c of cells) if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
  const out: Shooter[] = [];
  const keys = [...counts.keys()].sort((a, b) => a - b);
  for (const color of keys) {
    let n = counts.get(color)!;
    while (n > 0) {
      let a = r.ammoMin + Math.floor(rnd() * (r.ammoMax - r.ammoMin + 1));
      if (n <= r.ammoMax) a = n;
      else a = Math.min(a, n - r.ammoMin);
      out.push({ color, ammo: a });
      n -= a;
    }
  }
  return shuffle(out, rnd);
}

function loadPicture(s: GameState) {
  const r = s.rules;
  s.picIndex = s.order[s.picNo % s.order.length]!;
  s.grid = pictureCells(PICTURES[s.picIndex]!);
  s.left = s.grid.reduce((n, c) => n + (c ? 1 : 0), 0);
  const rnd = mulberry32(mix(s.seed, s.picNo + 1));
  const shooters = makeShooters(s.grid, rnd, r);
  s.cols = Array.from({ length: r.columns }, () => [] as Shooter[]);
  shooters.forEach((sh, i) => s.cols[i % r.columns]!.push(sh));
  s.picStart = s.tick;
  emit(s, { type: 'picture', pic: s.picIndex });
}

export function newGame(seed: number, rules: Rules, withEvents = false): GameState {
  const rnd = mulberry32(seed >>> 0);
  const order = shuffle(PICTURES.map((_, i) => i), rnd);
  const s: GameState = {
    rules, seed: seed >>> 0, order,
    tick: 0, picNo: 0, picIndex: 0, picStart: 0, grid: [], left: 0, cols: [], belt: [], nextId: 1,
    score: 0, pics: 0, cells: 0, taps: 0, backs: 0,
    ended: false, endCause: null, checksum: hashInt(0x811c9dc5, seed >>> 0),
    events: withEvents ? [] : null,
  };
  loadPicture(s);
  return s;
}

function emit(s: GameState, e: SimEvent) {
  if (s.events) s.events.push(e);
}

// ---- belt geometry ------------------------------------------------------
/** Ring cell (column, row) for ring index ri; -1 and gridN are the ring around the picture. */
export function ringCell(ri: number, r: Rules): [number, number] {
  const N = r.gridN, per = N + 1;
  const i = ((ri % (4 * per)) + 4 * per) % (4 * per);
  const side = Math.floor(i / per), j = i % per;
  switch (side) {
    case 0: return j === 0 ? [-1, N] : [j - 1, N];
    case 1: return j === 0 ? [N, N] : [N, N - j];
    case 2: return j === 0 ? [N, -1] : [N - j, -1];
    default: return j === 0 ? [-1, -1] : [-1, j - 1];
  }
}

/** Field point of a belt position (fractional sub steps allowed), for drawing. */
export function beltPoint(pos: number, r: Rules): { x: number; y: number } {
  const p = pos / r.sub - 0.5;
  const i = Math.floor(p), f = p - i;
  const [ax, ay] = ringCell(i, r), [bx, by] = ringCell(i + 1, r);
  return {
    x: r.gridX + (ax + (bx - ax) * f + 0.5) * r.cell,
    y: r.gridY + (ay + (by - ay) * f + 0.5) * r.cell,
  };
}

/** Index of the first filled cell a shooter at pos sees, or -1 (not at a line, or line empty). */
export function targetAt(s: GameState, pos: number): number {
  const r = s.rules, N = r.gridN;
  if (pos % r.sub !== r.sub >> 1) return -1;
  const ri = Math.floor(pos / r.sub), per = N + 1;
  const side = Math.floor(ri / per), j = ri % per;
  if (j === 0) return -1;
  const g = s.grid;
  switch (side) {
    case 0: { const c = j - 1; for (let y = N - 1; y >= 0; y--) if (g[y * N + c]) return y * N + c; return -1; }
    case 1: { const y = N - j; for (let x = N - 1; x >= 0; x--) if (g[y * N + x]) return y * N + x; return -1; }
    case 2: { const c = N - j; for (let y = 0; y < N; y++) if (g[y * N + c]) return y * N + c; return -1; }
    default: { const y = j - 1; for (let x = 0; x < N; x++) if (g[y * N + x]) return y * N + x; return -1; }
  }
}

// ---- input --------------------------------------------------------------
export function launchBlock(s: GameState, col: number): LaunchBlock | null {
  if (s.ended) return 'ended';
  if (!Number.isInteger(col) || col < 0 || col >= s.rules.columns) return 'bad_col';
  if (!s.cols[col]!.length) return 'empty';
  if (s.belt.length >= s.rules.beltCap) return 'belt_full';
  if (s.belt.some(b => b.pos < s.rules.entryGap)) return 'entrance';
  return null;
}

/** Tap a column: sends its front shooter onto the belt. false = no effect. */
export function tap(s: GameState, col: number): boolean {
  if (launchBlock(s, col)) return false;
  const sh = s.cols[col]!.shift()!;
  const b: BeltShooter = { ...sh, pos: 0, col, hit: false, id: s.nextId++ };
  s.belt.push(b);
  s.taps++;
  s.checksum = hashInt(hashInt(s.checksum, s.tick), col);
  emit(s, { type: 'launch', col, id: b.id, color: b.color });
  return true;
}

// ---- step ---------------------------------------------------------------
function moveOne(s: GameState, b: BeltShooter): 'stay' | 'gone' {
  const r = s.rules;
  b.pos++;
  if (b.pos >= r.lap) {
    if (!b.hit) {
      s.backs++;
      s.cols[b.col]!.push({ color: b.color, ammo: b.ammo });
      emit(s, { type: 'back', id: b.id, col: b.col, color: b.color, pos: b.pos });
      return 'gone';
    }
    b.pos = 0;
    b.hit = false;
  }
  const t = targetAt(s, b.pos);
  if (t >= 0 && s.grid[t] === b.color) {
    s.grid[t] = 0;
    s.left--;
    s.cells++;
    s.score += r.cellPoints;
    b.ammo--;
    b.hit = true;
    emit(s, { type: 'shot', id: b.id, color: b.color, pos: b.pos, cx: t % r.gridN, cy: Math.floor(t / r.gridN), left: b.ammo });
    if (b.ammo <= 0) {
      emit(s, { type: 'spent', id: b.id, color: b.color, pos: b.pos });
      return 'gone';
    }
  }
  return 'stay';
}

/** Advance one tick. */
export function step(s: GameState): void {
  if (s.ended) return;
  const r = s.rules;
  s.tick++;
  for (let k = 0; k < r.beltSpeed; k++) {
    const keep: BeltShooter[] = [];
    for (const b of s.belt) if (moveOne(s, b) === 'stay') keep.push(b);
    s.belt = keep;
  }
  if (s.left <= 0) {
    const limit = r.speedBonusSeconds * r.tickHz;
    const bonus = r.picBonus + Math.floor((Math.max(0, limit - (s.tick - s.picStart)) * r.speedBonusPerSec) / r.tickHz);
    s.score += bonus;
    s.pics++;
    s.checksum = hashInt(hashInt(s.checksum, s.tick), s.score);
    emit(s, { type: 'clear', pic: s.picIndex, bonus });
    s.picNo++;
    s.belt = [];
    loadPicture(s);
  }
  if (s.tick >= r.maxRunTicks) {
    s.ended = true;
    s.endCause = 'time';
    s.checksum = hashInt(hashInt(s.checksum, s.score), s.tick);
    emit(s, { type: 'end', cause: 'time' });
  }
}

/** Seconds left in the round (for the HUD). */
export function secondsLeft(s: GameState): number {
  return Math.max(0, Math.ceil((s.rules.maxRunTicks - s.tick) / s.rules.tickHz));
}

export interface Result {
  rulesVersion: string;
  seed: number;
  /** the score */
  score: number;
  /** pictures completed (tie-break) */
  pics: number;
  cells: number;
  taps: number;
  /** shooters sent back after an empty lap */
  backs: number;
  cause: 'time';
  ticks: number;
  checksum: number;
}

export function resultOf(s: GameState): Result {
  return {
    rulesVersion: s.rules.rulesVersion,
    seed: s.seed,
    score: s.score,
    pics: s.pics,
    cells: s.cells,
    taps: s.taps,
    backs: s.backs,
    cause: 'time',
    ticks: s.tick,
    checksum: s.checksum >>> 0,
  };
}

/** Ranking: score, then pictures completed. */
export function compareResults(a: Pick<Result, 'score' | 'pics'>, b: Pick<Result, 'score' | 'pics'>): number {
  return b.score - a.score || b.pics - a.pics;
}

// ---- tap encoding (S8) ---------------------------------------------------
export const TAP_COLS = 4;
export const encodeTap = (tick: number, col: number) => tick * TAP_COLS + col;
export const decodeTap = (v: number) => ({ tick: Math.floor(v / TAP_COLS), col: v % TAP_COLS });
