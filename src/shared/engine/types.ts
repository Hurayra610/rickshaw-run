/** Orthogonal move directions. Single letters keep payloads and route keys short. */
export type Direction = 'U' | 'D' | 'L' | 'R';
export const DIRECTIONS: readonly Direction[] = ['U', 'D', 'L', 'R'];

export type Shape = 'circle' | 'square' | 'triangle' | 'diamond';
export type PassengerColor = 'blue' | 'green' | 'orange' | 'marigold';
export type Difficulty = 'easy' | 'medium' | 'hard';

export type Passenger = {
  id: number;
  pickup: number;
  dropoff: number;
  shape: Shape;
  color: PassengerColor;
};

export type Pump = { cell: number; amount: number };

/**
 * A puzzle as shipped to the client. Cells are indexed `y * size + x`.
 * Contains no solution data.
 */
export type Puzzle = {
  size: number;
  buildings: number[];
  depot: number;
  passengers: Passenger[];
  pump: Pump | null;
  fuel: number;
  capacity: number;
  difficulty: Difficulty;
  /** UTC date key `YYYY-MM-DD`, or `tutorial`. */
  date: string;
};

export type PassengerState = 'waiting' | 'riding' | 'delivered';

export type RunEvent =
  | { kind: 'pickup'; step: number; cell: number; passenger: number }
  | { kind: 'dropoff'; step: number; cell: number; passenger: number }
  | { kind: 'pump'; step: number; cell: number; amount: number }
  | { kind: 'full'; step: number; cell: number; passenger: number };

export type RunState = {
  pos: number;
  fuel: number;
  pumpUsed: boolean;
  passengers: PassengerState[];
  /** Every cell visited, in order, starting with the depot. */
  path: number[];
  moves: Direction[];
  events: RunEvent[];
};

export type ScoreBreakdown = {
  deliveries: number;
  total: number;
  fuelLeft: number;
  allDelivered: boolean;
  score: number;
};
