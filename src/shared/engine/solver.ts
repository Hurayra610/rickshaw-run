import { arrive, neighbor } from './simulate';
import { scoreOf } from './score';
import { DIRECTIONS } from './types';
import type { Direction, PassengerState, Puzzle } from './types';

export type SolveOptions = {
  /** Override the rickshaw capacity (used by the generator's "is it interesting" checks). */
  capacity?: number;
  /** Override starting fuel. Use `UNLIMITED_FUEL` to measure pure distances. */
  fuel?: number;
  /** Pretend the pump does not exist. */
  ignorePump?: boolean;
};

export const UNLIMITED_FUEL = 10_000;

export type Solution = {
  /** Best achievable score. */
  par: number;
  /** One move list that achieves `par`. */
  moves: Direction[];
  deliveries: number;
  fuelLeft: number;
  /** Fewest moves that deliver everyone, or null if impossible. */
  minStepsAllDelivered: number | null;
  /** Whether the pump is used on the `par` route. */
  usesPump: boolean;
  statesExplored: number;
};

const STATE_CODE: Record<PassengerState, number> = {
  waiting: 0,
  riding: 1,
  delivered: 2,
};
const CODE_STATE: readonly PassengerState[] = [
  'waiting',
  'riding',
  'delivered',
];

/**
 * Exact solver. Breadth-first search over (pos, passenger states, pump used).
 * Each step costs 1 fuel, so for a given state the first visit has the fewest
 * steps and therefore the most fuel left. That makes a first-visit BFS optimal
 * for score = deliveries * 100 + fuelLeft * 5 (+50 if everyone is delivered).
 */
export const solve = (puzzle: Puzzle, opts: SolveOptions = {}): Solution => {
  const p: Puzzle = {
    ...puzzle,
    capacity: opts.capacity ?? puzzle.capacity,
    pump: opts.ignorePump ? null : puzzle.pump,
  };
  const startFuel = opts.fuel ?? puzzle.fuel;
  const cells = p.size * p.size;
  const k = p.passengers.length;
  const pStates = 3 ** k;
  const total = cells * pStates * 2;
  const blocked = new Uint8Array(cells);
  for (const b of p.buildings) blocked[b] = 1;

  const steps = new Int32Array(total).fill(-1);
  const parent = new Int32Array(total).fill(-1);
  const parentDir = new Int8Array(total).fill(-1);

  const encodeP = (ps: readonly PassengerState[]) => {
    let code = 0;
    for (let i = k - 1; i >= 0; i--)
      code = code * 3 + STATE_CODE[ps[i] ?? 'waiting'];
    return code;
  };
  const decodeP = (code: number): PassengerState[] => {
    const out: PassengerState[] = [];
    for (let i = 0; i < k; i++) {
      out.push(CODE_STATE[code % 3] ?? 'waiting');
      code = Math.floor(code / 3);
    }
    return out;
  };
  const key = (pos: number, pc: number, pump: number) =>
    (pos * pStates + pc) * 2 + pump;

  const startPassengers: PassengerState[] = p.passengers.map(() => 'waiting');
  const startKey = key(p.depot, encodeP(startPassengers), 0);
  steps[startKey] = 0;
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  queue[tail++] = startKey;

  let bestKey = startKey;
  let bestScore = scoreOf(startPassengers, startFuel).score;
  let minAll: number | null = k === 0 ? 0 : null;
  const pumpAmount = p.pump?.amount ?? 0;

  while (head < tail) {
    const cur = queue[head++] ?? 0;
    const pump = cur % 2;
    const pc = Math.floor(cur / 2) % pStates;
    const pos = Math.floor(cur / 2 / pStates);
    const s = steps[cur] ?? 0;
    const fuel = startFuel - s + (pump ? pumpAmount : 0);
    if (fuel <= 0) continue;
    const ps = decodeP(pc);
    for (let d = 0; d < 4; d++) {
      const dir: Direction = DIRECTIONS[d] ?? 'U';
      const nxt = neighbor(p.size, pos, dir);
      if (nxt === null || blocked[nxt]) continue;
      const a = arrive(p, nxt, ps, pump === 1, s + 1);
      const nk = key(nxt, encodeP(a.passengers), a.pumpUsed ? 1 : 0);
      if ((steps[nk] ?? 0) !== -1) continue;
      steps[nk] = s + 1;
      parent[nk] = cur;
      parentDir[nk] = d;
      queue[tail++] = nk;
      const nFuel = fuel - 1 + a.fuelGain;
      const sc = scoreOf(a.passengers, nFuel);
      if (sc.score > bestScore) {
        bestScore = sc.score;
        bestKey = nk;
      }
      if (sc.allDelivered && minAll === null) minAll = s + 1;
    }
  }

  const moves: Direction[] = [];
  for (let c = bestKey; c !== startKey; c = parent[c] ?? startKey) {
    moves.push(DIRECTIONS[parentDir[c] ?? 0] ?? 'U');
  }
  moves.reverse();
  const bestPump = bestKey % 2;
  const bestP = decodeP(Math.floor(bestKey / 2) % pStates);
  const bestFuel =
    startFuel - (steps[bestKey] ?? 0) + (bestPump ? pumpAmount : 0);
  const sc = scoreOf(bestP, bestFuel);
  return {
    par: sc.score,
    moves,
    deliveries: sc.deliveries,
    fuelLeft: bestFuel,
    minStepsAllDelivered: minAll,
    usesPump: bestPump === 1,
    statesExplored: tail,
  };
};
