import { gridNumber } from './date';
import type { Puzzle, RunEvent } from './types';

const COLOR_EMOJI: Record<string, string> = {
  blue: '🔵',
  green: '🟢',
  orange: '🟠',
  marigold: '🟡',
};

/**
 * Spoiler-free trip strip: the order of pickups, drop-offs and the pump, with
 * no positions. Example: `🔵⬆️ 🟢⬆️ 🔵🏁 ⛽ 🟢🏁`
 */
export const tripStrip = (
  puzzle: Puzzle,
  events: readonly RunEvent[]
): string => {
  const parts: string[] = [];
  for (const e of events) {
    if (e.kind === 'pump') parts.push('⛽');
    if (e.kind !== 'pickup' && e.kind !== 'dropoff') continue;
    const p = puzzle.passengers[e.passenger];
    const dot = COLOR_EMOJI[p?.color ?? 'blue'] ?? '🔵';
    parts.push(`${dot}${e.kind === 'pickup' ? '⬆️' : '🏁'}`);
  }
  return parts.length ? parts.join(' ') : '🛺💤';
};

export type ShareInput = {
  puzzle: Puzzle;
  events: readonly RunEvent[];
  score: number;
  par: number;
  deliveries: number;
  total: number;
  fuelLeft: number;
  streak: number;
};

/** Markdown body for the "Share result to comments" action. */
export const shareText = (s: ShareInput): string => {
  const grid = gridNumber(s.puzzle.date);
  const lines = [
    `🛺 Rickshaw Run #${grid}: ${s.score} pts (par ${s.par})`,
    '',
    tripStrip(s.puzzle, s.events),
    '',
    `${s.deliveries}/${s.total} delivered · ⛽ ${s.fuelLeft} left${s.streak > 1 ? ` · 🔥 ${s.streak}-day streak` : ''}`,
  ];
  return lines.join('\n');
};
