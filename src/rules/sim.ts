/**
 * The game. Fixed 1/60 s steps (ticks). The only input is "tapped cell (x, y) at
 * tick N", encoded as tick * 64 + y * 8 + x, so a run is (seed, taps). The phone
 * plays it and the server replays it with this same file.
 *
 * Rules:
 * - An ice floe of n x n cells holds penguins (1 cell) and seals (2 cells). Each
 *   faces a direction; a seal faces along its body.
 * - Tap a piece: if nothing is between its head and the edge in its direction, it
 *   dives into the sea (penguin 10, seal 20). Otherwise it bonks and stays: the round
 *   ends 3 s earlier.
 * - Empty floe: +50 and the next, bigger floe comes in. Round: 60 s minus crashes.
 * - Floes are built in reverse removal order, so every floe can be emptied.
 *
 * Integers only: identical in every JavaScript engine.
 */
import type { Rules } from './config.ts';
import { mix, mulberry32, type Rng } from './rng.ts';

export type Dir = 0 | 1 | 2 | 3; // 0 up, 1 right, 2 down, 3 left
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;

export interface Piece {
  id: number;
  kind: 'penguin' | 'seal';
  /** head cell (the end that leads) */
  x: number;
  y: number;
  dir: Dir;
  /** 1 or 2: the tail is behind the head */
  len: number;
}

export type SimEvent =
  | { type: 'dive'; piece: Piece; points: number; n: number }
  | { type: 'bonk'; piece: Piece; dist: number; blocker: number }
  | { type: 'clear'; floe: number; bonus: number }
  | { type: 'floe'; floe: number; n: number }
  | { type: 'end'; cause: 'time' };

export interface GameState {
  readonly rules: Rules;
  readonly seed: number;
  tick: number;
  /** index of the current floe (0-based) */
  floeNo: number;
  n: number;
  pieces: Piece[];
  /** cell → piece id (0 = empty), n x n */
  board: number[];
  endTick: number;
  score: number;
  floes: number;
  animals: number;
  crashes: number;
  taps: number;
  nextId: number;
  ended: boolean;
  endCause: 'time' | null;
  checksum: number;
  /** null = do not keep events (server) */
  events: SimEvent[] | null;
}

function hashInt(h: number, v: number): number {
  h = Math.imul(h ^ (v & 0xff), 16777619);
  h = Math.imul(h ^ ((v >>> 8) & 0xff), 16777619);
  h = Math.imul(h ^ ((v >>> 16) & 0xff), 16777619);
  return Math.imul(h ^ (v >>> 24), 16777619) >>> 0;
}

function emit(s: GameState, e: SimEvent) {
  if (s.events) s.events.push(e);
}

/** Cells of a piece, head first. */
export function cellsOf(p: Piece): [number, number][] {
  const out: [number, number][] = [[p.x, p.y]];
  for (let i = 1; i < p.len; i++) out.push([p.x - DX[p.dir] * i, p.y - DY[p.dir] * i]);
  return out;
}

/** Cells from the head to the edge (exclusive of the piece). */
export function pathOf(p: Piece, n: number): [number, number][] {
  const out: [number, number][] = [];
  let x = p.x + DX[p.dir], y = p.y + DY[p.dir];
  while (x >= 0 && y >= 0 && x < n && y < n) { out.push([x, y]); x += DX[p.dir]; y += DY[p.dir]; }
  return out;
}

export interface FloeSpec { n: number; pieces: number; seals: number }

export function specFor(floeNo: number, r: Rules): FloeSpec {
  return r.floes[Math.min(floeNo, r.floes.length - 1)]!;
}

/**
 * Builds a floe in reverse removal order: each new piece's path to the edge avoids all
 * pieces placed before it (those leave after it), so removing them newest-first always
 * works. Placements that block earlier pieces' paths are preferred, to make chains.
 */
export function makeFloe(spec: FloeSpec, rnd: Rng, firstId: number): Piece[] {
  const n = spec.n;
  const occ = new Array<number>(n * n).fill(0);
  const placed: Piece[] = [];
  const paths: Set<number>[] = [];
  let seals = spec.seals;
  for (let k = 0; k < spec.pieces; k++) {
    const wantSeal = seals > 0 && rnd() < seals / (spec.pieces - k);
    let best: Piece | null = null, bestScore = -1;
    for (let tries = 0; tries < 40; tries++) {
      const len = wantSeal ? 2 : 1;
      const dir = Math.floor(rnd() * 4) as Dir;
      const x = Math.floor(rnd() * n), y = Math.floor(rnd() * n);
      const p: Piece = { id: firstId + k, kind: len === 2 ? 'seal' : 'penguin', x, y, dir, len };
      const cells = cellsOf(p);
      if (cells.some(([cx, cy]) => cx < 0 || cy < 0 || cx >= n || cy >= n || occ[cy * n + cx])) continue;
      if (pathOf(p, n).some(([cx, cy]) => occ[cy * n + cx])) continue;
      let blocks = 0;
      for (const ps of paths) if (cells.some(([cx, cy]) => ps.has(cy * n + cx))) blocks++;
      const score = blocks * 4 + Math.floor(rnd() * 3);
      if (score > bestScore) { best = p; bestScore = score; }
    }
    if (!best) continue;
    if (best.len === 2) seals--;
    for (const [cx, cy] of cellsOf(best)) occ[cy * n + cx] = best.id;
    placed.push(best);
    paths.push(new Set(pathOf(best, n).map(([cx, cy]) => cy * n + cx)));
  }
  // shuffle ids so the build order does not show in the array order
  return placed.sort((a, b) => ((mix(a.id, 7) >>> 0) - (mix(b.id, 7) >>> 0)));
}

function loadFloe(s: GameState) {
  const spec = specFor(s.floeNo, s.rules);
  const rnd = mulberry32(mix(s.seed, s.floeNo + 1));
  s.n = spec.n;
  s.pieces = makeFloe(spec, rnd, s.nextId);
  s.nextId += spec.pieces;
  s.board = new Array<number>(s.n * s.n).fill(0);
  for (const p of s.pieces) for (const [x, y] of cellsOf(p)) s.board[y * s.n + x] = p.id;
  emit(s, { type: 'floe', floe: s.floeNo, n: s.n });
}

export function newGame(seed: number, rules: Rules, withEvents = false): GameState {
  const s: GameState = {
    rules, seed: seed >>> 0, tick: 0, floeNo: 0, n: 0, pieces: [], board: [],
    endTick: rules.maxRunTicks, score: 0, floes: 0, animals: 0, crashes: 0, taps: 0, nextId: 1,
    ended: false, endCause: null, checksum: hashInt(0x811c9dc5, seed >>> 0),
    events: withEvents ? [] : null,
  };
  loadFloe(s);
  return s;
}

/** Piece at a cell, or null. */
export function pieceAt(s: GameState, x: number, y: number): Piece | null {
  if (x < 0 || y < 0 || x >= s.n || y >= s.n) return null;
  const id = s.board[y * s.n + x]!;
  return id ? s.pieces.find(p => p.id === id) ?? null : null;
}

/** Distance to the first blocker on the path (cells), or -1 if the path is clear. */
export function blockedAt(s: GameState, p: Piece): { dist: number; blocker: number } | null {
  let d = 0;
  for (const [x, y] of pathOf(p, s.n)) {
    d++;
    const id = s.board[y * s.n + x]!;
    if (id) return { dist: d - 1, blocker: id };
  }
  return null;
}

/** Tap a cell (x, y). false = no effect (empty cell or ended). */
export function tap(s: GameState, x: number, y: number): boolean {
  if (s.ended) return false;
  const p = pieceAt(s, x, y);
  if (!p) return false;
  const r = s.rules;
  s.taps++;
  s.checksum = hashInt(hashInt(s.checksum, s.tick), y * 8 + x);
  const block = blockedAt(s, p);
  if (block) {
    s.crashes++;
    s.endTick -= r.crashTicks;
    emit(s, { type: 'bonk', piece: { ...p }, dist: block.dist, blocker: block.blocker });
    if (s.tick >= s.endTick) finish(s);
    return true;
  }
  const points = p.kind === 'seal' ? r.sealPoints : r.penguinPoints;
  for (const [cx, cy] of cellsOf(p)) s.board[cy * s.n + cx] = 0;
  s.pieces = s.pieces.filter(q => q.id !== p.id);
  s.score += points;
  s.animals++;
  emit(s, { type: 'dive', piece: { ...p }, points, n: s.n });
  if (!s.pieces.length) {
    s.score += r.floeBonus;
    s.floes++;
    s.checksum = hashInt(hashInt(s.checksum, s.tick), s.score);
    emit(s, { type: 'clear', floe: s.floeNo, bonus: r.floeBonus });
    s.floeNo++;
    loadFloe(s);
  }
  return true;
}

function finish(s: GameState) {
  s.ended = true;
  s.endCause = 'time';
  s.checksum = hashInt(hashInt(s.checksum, s.score), s.tick);
  emit(s, { type: 'end', cause: 'time' });
}

/** Advance one tick. */
export function step(s: GameState): void {
  if (s.ended) return;
  s.tick++;
  if (s.tick >= s.endTick) finish(s);
}

/** Seconds left in the round (for the HUD). */
export function secondsLeft(s: GameState): number {
  return Math.max(0, Math.ceil((s.endTick - s.tick) / s.rules.tickHz));
}

export interface Result {
  rulesVersion: string;
  seed: number;
  /** the score */
  score: number;
  /** floes emptied (tie-break) */
  floes: number;
  animals: number;
  crashes: number;
  taps: number;
  cause: 'time';
  ticks: number;
  checksum: number;
}

export function resultOf(s: GameState): Result {
  return {
    rulesVersion: s.rules.rulesVersion, seed: s.seed, score: s.score, floes: s.floes, animals: s.animals,
    crashes: s.crashes, taps: s.taps, cause: 'time', ticks: s.tick, checksum: s.checksum >>> 0,
  };
}

/** Ranking: score, then floes emptied. */
export function compareResults(a: Pick<Result, 'score' | 'floes'>, b: Pick<Result, 'score' | 'floes'>): number {
  return b.score - a.score || b.floes - a.floes;
}

// ---- tap encoding (S8) ---------------------------------------------------
export const TAP_CELLS = 64;
export const encodeTap = (tick: number, x: number, y: number) => tick * TAP_CELLS + y * 8 + x;
export const decodeTap = (v: number) => ({ tick: Math.floor(v / TAP_CELLS), x: v % 8, y: Math.floor((v % TAP_CELLS) / 8) });

/** Pieces that can dive right now. */
export function freePieces(s: GameState): Piece[] {
  return s.pieces.filter(p => !blockedAt(s, p));
}
