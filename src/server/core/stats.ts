import { redis } from '@devvit/web/server';
import { distinctCells, replay, scoreRun } from '../../shared/engine';
import type { RunState } from '../../shared/engine';
import type { ResultsResponse, RouteStat, RunResult } from '../../shared/api';
import { keys } from './keys';
import type { PuzzleRecord } from './puzzles';
import { recordStreak } from './users';
import { parseRoute } from './validate';

const isRunResult = (v: unknown): v is RunResult => {
  if (typeof v !== 'object' || v === null) return false;
  const r: Record<string, unknown> = { ...v };
  return (
    typeof r.date === 'string' &&
    typeof r.score === 'number' &&
    typeof r.par === 'number' &&
    typeof r.deliveries === 'number' &&
    typeof r.total === 'number' &&
    typeof r.fuelLeft === 'number' &&
    typeof r.allDelivered === 'boolean' &&
    Array.isArray(r.moves) &&
    typeof r.streak === 'number' &&
    typeof r.best === 'number' &&
    typeof r.submittedAt === 'number' &&
    typeof r.shared === 'boolean'
  );
};

const parseResult = (raw: string | undefined): RunResult | null => {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (isRunResult(v)) return v;
  } catch {
    // corrupted entry: treat as missing
  }
  return null;
};

export const getRun = async (
  date: string,
  userId: string
): Promise<RunResult | null> =>
  parseResult(await redis.hGet(keys.played(date), userId));

export const saveRun = async (
  userId: string,
  run: RunResult
): Promise<void> => {
  await redis.hSet(keys.played(run.date), { [userId]: JSON.stringify(run) });
};

export const playerCount = async (date: string): Promise<number> =>
  redis.hLen(keys.played(date));

export type RecordOutcome = { replayed: boolean; result: RunResult };

/**
 * Records a validated run. The hSetNX on `played:{date}` is the one-attempt
 * lock: if a run already exists (for example the client retried after a
 * network error), the stored result is returned unchanged.
 */
export const recordRun = async (
  userId: string,
  record: PuzzleRecord,
  state: RunState
): Promise<RecordOutcome> => {
  const date = record.puzzle.date;
  const s = scoreRun(state);
  const draft: RunResult = {
    date,
    score: s.score,
    par: record.par,
    deliveries: s.deliveries,
    total: s.total,
    fuelLeft: s.fuelLeft,
    allDelivered: s.allDelivered,
    moves: state.moves,
    streak: 0,
    best: 0,
    submittedAt: Date.now(),
    shared: false,
  };
  const won = await redis.hSetNX(
    keys.played(date),
    userId,
    JSON.stringify(draft)
  );
  if (won === 0) {
    const existing = await getRun(date, userId);
    if (existing) return { replayed: true, result: existing };
  }

  const streak = await recordStreak(userId, date);
  const result: RunResult = { ...draft, ...streak };
  await saveRun(userId, result);

  await Promise.all([
    redis.hIncrBy(keys.dist(date), String(result.score), 1),
    ...distinctCells(state.path).map((c) =>
      redis.hIncrBy(keys.heat(date), String(c), 1)
    ),
    redis.zIncrBy(keys.routes(date), state.moves.join(''), 1),
  ]);
  return { replayed: false, result };
};

const toInt = (v: string | undefined) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const getResults = async (
  record: PuzzleRecord,
  you: RunResult
): Promise<ResultsResponse> => {
  const date = record.puzzle.date;
  const cells = record.puzzle.size * record.puzzle.size;
  const [heatRaw, distRaw, top, players] = await Promise.all([
    redis.hGetAll(keys.heat(date)),
    redis.hGetAll(keys.dist(date)),
    redis.zRange(keys.routes(date), 0, 0, { by: 'rank', reverse: true }),
    playerCount(date),
  ]);

  const heat = Array.from({ length: cells }, (_, i) =>
    toInt(heatRaw[String(i)])
  );
  const distribution = Object.entries(distRaw)
    .map(([score, count]) => ({ score: toInt(score), count: toInt(count) }))
    .filter((d) => d.count > 0)
    .sort((a, b) => a.score - b.score);

  const others = distribution.reduce((n, d) => n + d.count, 0) - 1;
  const below = distribution
    .filter((d) => d.score < you.score)
    .reduce((n, d) => n + d.count, 0);
  const percentile = others > 0 ? Math.round((below / others) * 100) : null;

  let popular: RouteStat | null = null;
  const first = top[0];
  if (first) {
    const moves = parseRoute(first.member);
    const r = moves ? replay(record.puzzle, moves) : null;
    if (moves && r?.ok) {
      popular = { moves, count: first.score, score: scoreRun(r.state).score };
    }
  }

  return {
    status: 'ok',
    date,
    players,
    heat,
    distribution,
    percentile,
    par: record.par,
    optimal: record.optimal,
    popular,
    you,
  };
};
