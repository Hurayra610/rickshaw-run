import { redis } from '@devvit/web/server';
import { addDays, generatePuzzle, todayKey } from '../../shared/engine';
import type { Direction, Puzzle } from '../../shared/engine';
import { keys } from './keys';

export type PuzzleRecord = {
  puzzle: Puzzle;
  par: number;
  optimal: Direction[];
  seed: number;
};

const isRecord = (v: unknown): v is PuzzleRecord =>
  typeof v === 'object' &&
  v !== null &&
  'puzzle' in v &&
  'par' in v &&
  'optimal' in v;

const build = (date: string): PuzzleRecord => {
  const g = generatePuzzle(date);
  return {
    puzzle: g.puzzle,
    par: g.solution.par,
    optimal: g.solution.moves,
    seed: g.seed,
  };
};

/**
 * Cached puzzle for a date. Generation is deterministic, so a cache miss just
 * regenerates the same grid; the cache exists so the daily switch never
 * depends on running the solver under load.
 */
export const getPuzzleRecord = async (date: string): Promise<PuzzleRecord> => {
  const cached = await redis.get(keys.puzzle(date));
  if (cached) {
    try {
      const parsed: unknown = JSON.parse(cached);
      if (isRecord(parsed)) return parsed;
    } catch {
      // fall through and regenerate
    }
  }
  const record = build(date);
  await redis.set(keys.puzzle(date), JSON.stringify(record));
  return record;
};

/** Pre-generate today plus the next `days` grids. */
export const ensureUpcoming = async (days = 7): Promise<string[]> => {
  const today = todayKey();
  const dates = Array.from({ length: days + 1 }, (_, i) => addDays(today, i));
  await Promise.all(dates.map((d) => getPuzzleRecord(d)));
  return dates;
};
