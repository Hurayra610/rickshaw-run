/**
 * In-memory mock of the server API for local browser previews.
 * Uses the real shared engine so routes, scores and par behave exactly as in
 * production. Query params: ?user=out (logged out), ?fresh=1 (reset you),
 * ?drivers=N (number of simulated drivers, default 37), ?date=YYYY-MM-DD.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import {
  addDays,
  createRng,
  distinctCells,
  generatePuzzle,
  gridNumber,
  isDateKey,
  msUntilNextGrid,
  neighbor,
  replay,
  scoreRun,
  todayKey,
  weekdayName,
} from '../../src/shared/engine';
import type { Direction } from '../../src/shared/engine';
import type { ResultsResponse, RunResult } from '../../src/shared/api';

type Day = {
  played: Map<string, RunResult>;
  heat: number[];
  dist: Map<number, number>;
  routes: Map<string, number>;
};

const days = new Map<string, Day>();
const profile = { streak: 3, best: 5, lastDate: '', onboarded: false };

const record = (
  day: Day,
  user: string,
  moves: Direction[],
  date: string,
  par: number
) => {
  const g = generatePuzzle(date);
  const r = replay(g.puzzle, moves);
  if (!r.ok) return null;
  const s = scoreRun(r.state);
  const run: RunResult = {
    date,
    score: s.score,
    par,
    deliveries: s.deliveries,
    total: s.total,
    fuelLeft: s.fuelLeft,
    allDelivered: s.allDelivered,
    moves,
    streak: 1,
    best: 1,
    submittedAt: Date.now(),
    shared: false,
  };
  day.played.set(user, run);
  day.dist.set(s.score, (day.dist.get(s.score) ?? 0) + 1);
  for (const c of distinctCells(r.state.path))
    day.heat[c] = (day.heat[c] ?? 0) + 1;
  const key = moves.join('');
  day.routes.set(key, (day.routes.get(key) ?? 0) + 1);
  return run;
};

/** Simulated drivers: mostly near-optimal, some with detours, some giving up early. */
const seedDay = (date: string, drivers: number): Day => {
  const g = generatePuzzle(date);
  const day: Day = {
    played: new Map(),
    heat: Array(g.puzzle.size ** 2).fill(0),
    dist: new Map(),
    routes: new Map(),
  };
  const rng = createRng(42);
  const dirs: Direction[] = ['U', 'D', 'L', 'R'];
  const back: Record<Direction, Direction> = { U: 'D', D: 'U', L: 'R', R: 'L' };
  for (let i = 0; i < drivers; i++) {
    let moves = [...g.solution.moves];
    const roll = rng.next();
    if (roll < 0.45) {
      // detour: wander 1–3 cells somewhere and come back
      const at = rng.int(0, moves.length);
      const r = replay(g.puzzle, moves.slice(0, at));
      if (r.ok) {
        const out: Direction[] = [];
        let pos = r.state.pos;
        for (let k = 0; k < rng.int(1, 3); k++) {
          const d = rng.pick(dirs);
          const n = neighbor(g.puzzle.size, pos, d);
          if (n === null || g.puzzle.buildings.includes(n)) continue;
          out.push(d);
          pos = n;
        }
        const ret = [...out].reverse().map((d) => back[d]);
        moves = [...moves.slice(0, at), ...out, ...ret, ...moves.slice(at)];
      }
    } else if (roll < 0.6) {
      moves = moves.slice(
        0,
        rng.int(Math.floor(moves.length / 3), moves.length - 1)
      );
    }
    if (!replay(g.puzzle, moves).ok) moves = [...g.solution.moves];
    record(day, `bot${i}`, moves, date, g.solution.par);
  }
  return day;
};

const getDay = (date: string, drivers: number) => {
  let d = days.get(date);
  if (!d) {
    d = seedDay(date, drivers);
    days.set(date, d);
  }
  return d;
};

const results = (date: string, you: RunResult, day: Day): ResultsResponse => {
  const g = generatePuzzle(date);
  const distribution = [...day.dist.entries()]
    .map(([score, count]) => ({ score, count }))
    .sort((a, b) => a.score - b.score);
  const others = day.played.size - 1;
  const below = distribution
    .filter((d) => d.score < you.score)
    .reduce((n, d) => n + d.count, 0);
  const top = [...day.routes.entries()].sort((a, b) => b[1] - a[1])[0];
  const popMoves = (top?.[0].split('') ?? []).filter((m): m is Direction =>
    /^[UDLR]$/.test(m)
  );
  const pr = replay(g.puzzle, popMoves);
  return {
    status: 'ok',
    date,
    players: day.played.size,
    heat: day.heat,
    distribution,
    percentile: others > 0 ? Math.round((below / others) * 100) : null,
    par: g.solution.par,
    optimal: g.solution.moves,
    popular:
      top && pr.ok
        ? { moves: popMoves, count: top[1], score: scoreRun(pr.state).score }
        : null,
    you,
  };
};

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};

const readBody = (req: IncomingMessage) =>
  new Promise<unknown>((resolve) => {
    let raw = '';
    req.on('data', (c: Buffer) => (raw += c.toString()));
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(null);
      }
    });
  });

export const mockApi = (): Plugin => ({
  name: 'rickshaw-mock-api',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      void (async () => {
        if (!req.url?.startsWith('/api/')) return next();
        const url = new URL(req.url, 'http://local');
        const ref = new URL(req.headers.referer ?? 'http://local/');
        const q = (k: string) =>
          url.searchParams.get(k) ?? ref.searchParams.get(k);
        const loggedIn = q('user') !== 'out';
        const date = isDateKey(q('date'))
          ? (q('date') ?? todayKey())
          : todayKey();
        const drivers = Number(q('drivers') ?? 37);
        const day = getDay(date, drivers);
        if (
          q('fresh') === '1' &&
          url.pathname === '/api/today' &&
          !ref.searchParams.has('kept')
        ) {
          day.played.delete('you');
          profile.onboarded = false;
        }
        await new Promise((r) => setTimeout(r, 250)); // pretend network
        const g = generatePuzzle(date);

        if (url.pathname === '/api/today') {
          return send(res, 200, {
            status: 'ok',
            date,
            gridNo: gridNumber(date),
            weekday: weekdayName(date),
            isToday: date === todayKey(),
            puzzle: g.puzzle,
            players: day.played.size,
            nextGridInMs: msUntilNextGrid(),
            user: {
              loggedIn,
              username: loggedIn ? 'preview_driver' : null,
              streak: loggedIn ? profile.streak : 0,
              best: profile.best,
              onboarded: profile.onboarded,
              result: loggedIn ? (day.played.get('you') ?? null) : null,
            },
          });
        }
        if (!loggedIn)
          return send(res, 401, {
            status: 'error',
            code: 'not-logged-in',
            message: 'Log in.',
          });
        if (url.pathname === '/api/onboarded') {
          profile.onboarded = true;
          return send(res, 200, { status: 'ok' });
        }
        if (url.pathname === '/api/submit') {
          if (q('fail') === 'submit')
            return send(res, 500, {
              status: 'error',
              code: 'server',
              message: 'Your run was not saved. Try again.',
            });
          const body = await readBody(req);
          const moves =
            typeof body === 'object' &&
            body !== null &&
            'moves' in body &&
            Array.isArray(body.moves)
              ? body.moves.filter(
                  (m: unknown): m is Direction =>
                    typeof m === 'string' && /^[UDLR]$/.test(m)
                )
              : [];
          const existing = day.played.get('you');
          if (existing)
            return send(res, 200, {
              status: 'ok',
              replayed: true,
              result: existing,
              results: results(date, existing, day),
            });
          const run = record(day, 'you', moves, date, g.solution.par);
          if (!run)
            return send(res, 400, {
              status: 'error',
              code: 'invalid-route',
              message: 'Invalid route.',
            });
          profile.streak =
            profile.lastDate === addDays(date, -1) || profile.lastDate === ''
              ? profile.streak + 1
              : 1;
          profile.lastDate = date;
          const final = {
            ...run,
            streak: profile.streak,
            best: Math.max(profile.best, profile.streak),
          };
          day.played.set('you', final);
          return send(res, 200, {
            status: 'ok',
            replayed: false,
            result: final,
            results: results(date, final, day),
          });
        }
        if (url.pathname === '/api/results') {
          const you = day.played.get('you');
          if (!you)
            return send(res, 403, {
              status: 'error',
              code: 'not-played',
              message: 'No spoilers.',
            });
          return send(res, 200, results(date, you, day));
        }
        if (url.pathname === '/api/share') {
          const you = day.played.get('you');
          if (you) day.played.set('you', { ...you, shared: true });
          return send(res, 200, { status: 'ok', commentId: 't1_preview' });
        }
        return send(res, 404, {
          status: 'error',
          code: 'not-found',
          message: 'Not found',
        });
      })();
    });
  },
});
