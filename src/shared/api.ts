import type { Direction, Puzzle } from './engine/types';

export type ApiErrorCode =
  | 'not-logged-in'
  | 'bad-request'
  | 'not-today'
  | 'invalid-route'
  | 'rate-limited'
  | 'not-played'
  | 'not-found'
  | 'server';

export type ApiError = {
  status: 'error';
  code: ApiErrorCode;
  message: string;
};

export type RunResult = {
  date: string;
  score: number;
  par: number;
  deliveries: number;
  total: number;
  fuelLeft: number;
  allDelivered: boolean;
  moves: Direction[];
  /** Streak after this run. */
  streak: number;
  best: number;
  submittedAt: number;
  shared: boolean;
};

export type UserStatus = {
  loggedIn: boolean;
  username: string | null;
  streak: number;
  best: number;
  onboarded: boolean;
  /** This grid's scored run, if any. */
  result: RunResult | null;
};

export type TodayResponse = {
  status: 'ok';
  date: string;
  gridNo: number;
  weekday: string;
  /** Only today's grid accepts scored runs. Older posts are practice-only. */
  isToday: boolean;
  puzzle: Puzzle;
  players: number;
  nextGridInMs: number;
  user: UserStatus;
};

export type SubmitRequest = {
  date: string;
  moves: Direction[];
};

export type RouteStat = { moves: Direction[]; count: number; score: number };

export type ResultsResponse = {
  status: 'ok';
  date: string;
  players: number;
  /** Visit counts per cell, `size * size` entries. */
  heat: number[];
  /** Score histogram, ascending by score. */
  distribution: { score: number; count: number }[];
  /** Percentage of other drivers you beat; null when you are the only one. */
  percentile: number | null;
  par: number;
  optimal: Direction[];
  popular: RouteStat | null;
  you: RunResult;
};

export type SubmitResponse = {
  status: 'ok';
  /** True when this was a retry of an already-recorded run. */
  replayed: boolean;
  result: RunResult;
  results: ResultsResponse;
};

export type ShareRequest = { date: string };
export type ShareResponse = { status: 'ok'; commentId: string };

export type OkResponse = { status: 'ok' };

export type ApiResponse<T> = T | ApiError;
