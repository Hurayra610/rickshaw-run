import type { Difficulty } from './types';

/** Grid #1 went out on this UTC day. See docs/DECISIONS.md. */
export const EPOCH_DATE = '2026-11-23';

const DAY_MS = 86_400_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isDateKey = (value: unknown): value is string => {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(ms) && toDateKey(new Date(ms)) === value;
};

export const toDateKey = (d: Date): string => d.toISOString().slice(0, 10);

export const todayKey = (now: number = Date.now()): string =>
  toDateKey(new Date(now));

const dateMs = (key: string): number => Date.parse(`${key}T00:00:00Z`);

export const addDays = (key: string, days: number): string =>
  toDateKey(new Date(dateMs(key) + days * DAY_MS));

export const daysBetween = (from: string, to: string): number =>
  Math.round((dateMs(to) - dateMs(from)) / DAY_MS);

export const gridNumber = (key: string): number =>
  daysBetween(EPOCH_DATE, key) + 1;

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const weekdayName = (key: string): string =>
  WEEKDAYS[new Date(dateMs(key)).getUTCDay()] ?? 'Sunday';

/** Mon/Tue easy, Wed/Thu medium, Fri–Sun hard. */
export const difficultyFor = (key: string): Difficulty => {
  const day = new Date(dateMs(key)).getUTCDay();
  if (day === 1 || day === 2) return 'easy';
  if (day === 3 || day === 4) return 'medium';
  return 'hard';
};

export const msUntilNextGrid = (now: number = Date.now()): number => {
  const next = dateMs(todayKey(now)) + DAY_MS;
  return next - now;
};

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** "26 Nov 2026" */
export const prettyDate = (key: string): string => {
  const d = new Date(dateMs(key));
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()] ?? ''} ${d.getUTCFullYear()}`;
};
