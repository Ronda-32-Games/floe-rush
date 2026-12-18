import type { GameState } from '../rules/index.ts';

/** Colours of the cells a shooter could hit right now (first filled cell of each row/column from each side). */
export function exposedColors(s: GameState): Set<number> {
  const N = s.rules.gridN, g = s.grid, out = new Set<number>();
  for (let i = 0; i < N; i++) {
    for (let y = 0; y < N; y++) if (g[y * N + i]) { out.add(g[y * N + i]!); break; }
    for (let y = N - 1; y >= 0; y--) if (g[y * N + i]) { out.add(g[y * N + i]!); break; }
    for (let x = 0; x < N; x++) if (g[i * N + x]) { out.add(g[i * N + x]!); break; }
    for (let x = N - 1; x >= 0; x--) if (g[i * N + x]) { out.add(g[i * N + x]!); break; }
  }
  return out;
}
