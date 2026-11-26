import { difficultyFor } from './date';
import { createRng, hashString } from './rng';
import type { Rng } from './rng';
import { solve, UNLIMITED_FUEL } from './solver';
import type { Solution } from './solver';
import type {
  Difficulty,
  Passenger,
  PassengerColor,
  Puzzle,
  Shape,
} from './types';

export const GRID_SIZE = 7;
export const CAPACITY = 2;

/** Passenger identity is fixed by index so shape and colour always agree. */
export const PASSENGER_LOOKS: readonly {
  shape: Shape;
  color: PassengerColor;
}[] = [
  { shape: 'circle', color: 'blue' },
  { shape: 'square', color: 'green' },
  { shape: 'triangle', color: 'orange' },
  { shape: 'diamond', color: 'marigold' },
];

type Profile = {
  passengers: number;
  buildings: [number, number];
  minRoute: number;
  /** Longest acceptable optimal route: long routes are tedious to draw on a phone. */
  maxRoute: number;
  pump: 'none' | 'optional' | 'required';
  /** Extra fuel above the minimum needed to deliver everyone. */
  slack: [number, number];
};

const PROFILES: Record<Difficulty, Profile> = {
  easy: {
    passengers: 2,
    buildings: [10, 13],
    minRoute: 8,
    maxRoute: 16,
    pump: 'none',
    slack: [5, 7],
  },
  medium: {
    passengers: 3,
    buildings: [12, 15],
    minRoute: 12,
    maxRoute: 24,
    pump: 'optional',
    slack: [2, 4],
  },
  hard: {
    passengers: 4,
    buildings: [12, 15],
    minRoute: 16,
    maxRoute: 30,
    pump: 'required',
    slack: [0, 1],
  },
};

export type GeneratedPuzzle = {
  puzzle: Puzzle;
  solution: Solution;
  seed: number;
  attempts: number;
};

const MAX_ATTEMPTS = 600;
/** After this many rejections, drop the "capacity limit must bind" rule. */
const RELAX_AFTER = 300;

export const seedFor = (date: string): number =>
  hashString(`rickshaw-run:${date}`);

const BLOCK_SHAPES: readonly [number, number][] = [
  [1, 1],
  [1, 1],
  [2, 1],
  [1, 2],
  [2, 2],
];

const roadsConnected = (size: number, blocked: Set<number>): boolean => {
  const roads: number[] = [];
  for (let c = 0; c < size * size; c++) if (!blocked.has(c)) roads.push(c);
  const first = roads[0];
  if (first === undefined) return false;
  const seen = new Set<number>([first]);
  const stack = [first];
  while (stack.length) {
    const c = stack.pop() ?? 0;
    const x = c % size;
    const y = Math.floor(c / size);
    const ns = [
      y > 0 ? c - size : -1,
      y < size - 1 ? c + size : -1,
      x > 0 ? c - 1 : -1,
      x < size - 1 ? c + 1 : -1,
    ];
    for (const n of ns) {
      if (n >= 0 && !blocked.has(n) && !seen.has(n)) {
        seen.add(n);
        stack.push(n);
      }
    }
  }
  return seen.size === roads.length;
};

const makeBuildings = (
  rng: Rng,
  size: number,
  target: number
): Set<number> | null => {
  const blocked = new Set<number>();
  let guard = 0;
  while (blocked.size < target && guard++ < 200) {
    const [w, h] = rng.pick(BLOCK_SHAPES);
    const x = rng.int(0, size - w);
    const y = rng.int(0, size - h);
    const cells: number[] = [];
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++) cells.push((y + dy) * size + x + dx);
    if (cells.some((c) => blocked.has(c))) continue;
    if (blocked.size + cells.length > target + 1) continue;
    for (const c of cells) blocked.add(c);
    if (!roadsConnected(size, blocked))
      for (const c of cells) blocked.delete(c);
  }
  return blocked.size >= target - 1 ? blocked : null;
};

const manhattan = (size: number, a: number, b: number) =>
  Math.abs((a % size) - (b % size)) +
  Math.abs(Math.floor(a / size) - Math.floor(b / size));

const candidate = (
  rng: Rng,
  date: string,
  difficulty: Difficulty
): Puzzle | null => {
  const prof = PROFILES[difficulty];
  const size = GRID_SIZE;
  const blocked = makeBuildings(rng, size, rng.int(...prof.buildings));
  if (!blocked) return null;
  const roads = rng.shuffle(
    [...Array(size * size).keys()].filter((c) => !blocked.has(c))
  );
  const taken = new Set<number>();
  const take = (pred: (c: number) => boolean): number | null => {
    const c = roads.find((r) => !taken.has(r) && pred(r));
    if (c === undefined) return null;
    taken.add(c);
    return c;
  };
  const depot = take(() => true);
  if (depot === null) return null;
  const passengers: Passenger[] = [];
  for (let i = 0; i < prof.passengers; i++) {
    const pickup = take((c) => manhattan(size, c, depot) >= 2);
    if (pickup === null) return null;
    const dropoff = take((c) => manhattan(size, c, pickup) >= 3);
    if (dropoff === null) return null;
    const look = PASSENGER_LOOKS[i] ?? PASSENGER_LOOKS[0];
    if (!look) return null;
    passengers.push({ id: i, pickup, dropoff, ...look });
  }
  const wantPump =
    prof.pump === 'required' || (prof.pump === 'optional' && rng.next() < 0.5);
  let pump: Puzzle['pump'] = null;
  if (wantPump) {
    const cell = take((c) => manhattan(size, c, depot) >= 3);
    if (cell === null) return null;
    pump = { cell, amount: prof.pump === 'required' ? rng.int(5, 7) : 4 };
  }
  return {
    size,
    buildings: [...blocked].sort((a, b) => a - b),
    depot,
    passengers,
    pump,
    fuel: UNLIMITED_FUEL,
    capacity: CAPACITY,
    difficulty,
    date,
  };
};

/** Returns a puzzle with its fuel set, or null if the layout is rejected. */
const tune = (
  rng: Rng,
  draft: Puzzle,
  relaxed: boolean
): GeneratedPuzzle['puzzle'] | null => {
  const prof = PROFILES[draft.difficulty];
  const free = solve(draft, { fuel: UNLIMITED_FUEL, ignorePump: true });
  const base = free.minStepsAllDelivered;
  if (base === null || base < prof.minRoute || base > prof.maxRoute)
    return null;

  // Carrying two at once must beat ferrying one at a time.
  const single = solve(draft, {
    fuel: UNLIMITED_FUEL,
    ignorePump: true,
    capacity: 1,
  });
  if (
    single.minStepsAllDelivered === null ||
    single.minStepsAllDelivered <= base
  )
    return null;

  // With 3+ passengers, the 2-seat limit itself should cost something.
  if (!relaxed && prof.passengers > CAPACITY) {
    const roomy = solve(draft, {
      fuel: UNLIMITED_FUEL,
      ignorePump: true,
      capacity: prof.passengers,
    });
    if (
      roomy.minStepsAllDelivered === null ||
      roomy.minStepsAllDelivered >= base
    )
      return null;
  }

  if (prof.pump !== 'required') {
    return { ...draft, fuel: base + rng.int(...prof.slack) };
  }

  // Hard: fuel too short to deliver everyone without the pump.
  let lowest: number | null = null;
  for (let f = base - 1; f >= 1; f--) {
    const r = solve({ ...draft, fuel: f });
    if (r.minStepsAllDelivered === null) break;
    lowest = f;
  }
  if (lowest === null) return null;
  return {
    ...draft,
    fuel: Math.min(base - 1, lowest + rng.int(...prof.slack)),
  };
};

export const generatePuzzle = (date: string): GeneratedPuzzle => {
  const difficulty = difficultyFor(date);
  const base = seedFor(date);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const seed = (base + attempt) >>> 0;
    const rng = createRng(seed);
    const draft = candidate(rng, date, difficulty);
    if (!draft) continue;
    const puzzle = tune(rng, draft, attempt >= RELAX_AFTER);
    if (!puzzle) continue;
    const solution = solve(puzzle);
    if (solution.deliveries !== puzzle.passengers.length) continue;
    if (difficulty === 'hard' && !solution.usesPump) continue;
    return { puzzle, solution, seed, attempts: attempt + 1 };
  }
  throw new Error(`No valid puzzle for ${date} after ${MAX_ATTEMPTS} attempts`);
};
