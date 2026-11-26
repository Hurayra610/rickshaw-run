import { isDateKey, MAX_MOVES } from '../../shared/engine';
import type { Direction } from '../../shared/engine';
import type { ShareRequest, SubmitRequest } from '../../shared/api';

const DIR = new Set<string>(['U', 'D', 'L', 'R']);

const isDirection = (v: unknown): v is Direction =>
  typeof v === 'string' && DIR.has(v);

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export const parseSubmit = (body: unknown): SubmitRequest | null => {
  if (!isObject(body)) return null;
  const { date, moves } = body;
  if (!isDateKey(date)) return null;
  if (!Array.isArray(moves) || moves.length > MAX_MOVES) return null;
  const out: Direction[] = [];
  for (const m of moves) {
    if (!isDirection(m)) return null;
    out.push(m);
  }
  return { date, moves: out };
};

export const parseShare = (body: unknown): ShareRequest | null => {
  if (!isObject(body) || !isDateKey(body.date)) return null;
  return { date: body.date };
};

export const parseRoute = (member: string): Direction[] | null => {
  const out: Direction[] = [];
  for (const ch of member) {
    if (!isDirection(ch)) return null;
    out.push(ch);
  }
  return out;
};
