import type {
  Direction,
  PassengerState,
  Puzzle,
  RunEvent,
  RunState,
} from './types';

export const MAX_MOVES = 400;

export const neighbor = (
  size: number,
  cell: number,
  dir: Direction
): number | null => {
  const x = cell % size;
  const y = Math.floor(cell / size);
  switch (dir) {
    case 'U':
      return y > 0 ? cell - size : null;
    case 'D':
      return y < size - 1 ? cell + size : null;
    case 'L':
      return x > 0 ? cell - 1 : null;
    case 'R':
      return x < size - 1 ? cell + 1 : null;
  }
};

/** Direction from `a` to orthogonally adjacent `b`, or null if not adjacent. */
export const directionBetween = (
  size: number,
  a: number,
  b: number
): Direction | null => {
  const ax = a % size;
  const ay = Math.floor(a / size);
  const bx = b % size;
  const by = Math.floor(b / size);
  if (ax === bx && by === ay - 1) return 'U';
  if (ax === bx && by === ay + 1) return 'D';
  if (ay === by && bx === ax - 1) return 'L';
  if (ay === by && bx === ax + 1) return 'R';
  return null;
};

export const buildingSet = (puzzle: Puzzle): Set<number> =>
  new Set(puzzle.buildings);

export const isRoad = (puzzle: Puzzle, cell: number): boolean =>
  cell >= 0 &&
  cell < puzzle.size * puzzle.size &&
  !puzzle.buildings.includes(cell);

export type ArrivalResult = {
  passengers: PassengerState[];
  pumpUsed: boolean;
  fuelGain: number;
  events: RunEvent[];
};

/**
 * The single source of truth for what happens when the rickshaw enters a cell.
 * Drop-offs happen before pickups, so a full rickshaw that delivers someone
 * here can immediately take a waiting passenger from the same cell.
 * Used by the simulator, the solver and the generator.
 */
export const arrive = (
  puzzle: Puzzle,
  cell: number,
  passengers: readonly PassengerState[],
  pumpUsed: boolean,
  step: number
): ArrivalResult => {
  const next = [...passengers];
  const events: RunEvent[] = [];
  for (const p of puzzle.passengers) {
    if (next[p.id] === 'riding' && p.dropoff === cell) {
      next[p.id] = 'delivered';
      events.push({ kind: 'dropoff', step, cell, passenger: p.id });
    }
  }
  let riding = next.filter((s) => s === 'riding').length;
  for (const p of puzzle.passengers) {
    if (next[p.id] === 'waiting' && p.pickup === cell) {
      if (riding < puzzle.capacity) {
        next[p.id] = 'riding';
        riding++;
        events.push({ kind: 'pickup', step, cell, passenger: p.id });
      } else {
        events.push({ kind: 'full', step, cell, passenger: p.id });
      }
    }
  }
  let fuelGain = 0;
  let used = pumpUsed;
  if (puzzle.pump && !pumpUsed && puzzle.pump.cell === cell) {
    used = true;
    fuelGain = puzzle.pump.amount;
    events.push({ kind: 'pump', step, cell, amount: fuelGain });
  }
  return { passengers: next, pumpUsed: used, fuelGain, events };
};

export const initialState = (puzzle: Puzzle): RunState => ({
  pos: puzzle.depot,
  fuel: puzzle.fuel,
  pumpUsed: false,
  passengers: puzzle.passengers.map(() => 'waiting'),
  path: [puzzle.depot],
  moves: [],
  events: [],
});

export type StepError = 'edge' | 'building' | 'no-fuel' | 'too-long';

export type StepResult =
  | { ok: true; state: RunState; events: RunEvent[] }
  | { ok: false; reason: StepError };

export const step = (
  puzzle: Puzzle,
  state: RunState,
  dir: Direction
): StepResult => {
  if (state.moves.length >= MAX_MOVES) return { ok: false, reason: 'too-long' };
  if (state.fuel <= 0) return { ok: false, reason: 'no-fuel' };
  const target = neighbor(puzzle.size, state.pos, dir);
  if (target === null) return { ok: false, reason: 'edge' };
  if (puzzle.buildings.includes(target))
    return { ok: false, reason: 'building' };
  const stepNo = state.moves.length + 1;
  const a = arrive(puzzle, target, state.passengers, state.pumpUsed, stepNo);
  return {
    ok: true,
    events: a.events,
    state: {
      pos: target,
      fuel: state.fuel - 1 + a.fuelGain,
      pumpUsed: a.pumpUsed,
      passengers: a.passengers,
      path: [...state.path, target],
      moves: [...state.moves, dir],
      events: [...state.events, ...a.events],
    },
  };
};

export type ReplayResult =
  | { ok: true; state: RunState }
  | { ok: false; index: number; reason: StepError };

/** Replays a full move list. The server uses this to validate submissions. */
export const replay = (
  puzzle: Puzzle,
  moves: readonly Direction[]
): ReplayResult => {
  let state = initialState(puzzle);
  for (let i = 0; i < moves.length; i++) {
    const dir = moves[i];
    if (dir === undefined) return { ok: false, index: i, reason: 'edge' };
    const r = step(puzzle, state, dir);
    if (!r.ok) return { ok: false, index: i, reason: r.reason };
    state = r.state;
  }
  return { ok: true, state };
};

/** Cells the rickshaw passed through, each counted once. */
export const distinctCells = (path: readonly number[]): number[] =>
  [...new Set(path)].sort((a, b) => a - b);
