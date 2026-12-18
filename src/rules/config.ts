import raw from './config.json';

export type RawConfig = typeof raw;

/** Parameters already converted to ticks. */
export interface Rules extends RawConfig {
  dt: number;
  /** length of a round in ticks: the game ends there */
  maxRunTicks: number;
  /** sub steps in one belt lap */
  lap: number;
}

export const RULES_VERSION = raw.rulesVersion;

export function makeRules(overrides: Partial<RawConfig> = {}): Rules {
  const c = { ...raw, ...overrides } as RawConfig;
  return {
    ...c,
    dt: 1 / c.tickHz,
    maxRunTicks: Math.round(c.roundSeconds * c.tickHz),
    lap: 4 * (c.gridN + 1) * c.sub,
  };
}

/** Official rules: the only ones valid for the Daily and challenges. */
export const RULES: Rules = makeRules();

/** Tick cap of an official run. */
export function maxTicks(r: Rules): number {
  return r.maxRunTicks;
}
