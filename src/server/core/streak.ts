import { addDays, todayKey } from '../../shared/engine';

export type UserProfile = {
  streak: number;
  best: number;
  lastDate: string | null;
  onboarded: boolean;
};

/** A streak survives until the end of the day after the last scored run. */
export const liveStreak = (p: UserProfile, today = todayKey()): number =>
  p.lastDate === today || p.lastDate === addDays(today, -1) ? p.streak : 0;

/** Pure streak transition, exported for tests. */
export const nextStreak = (
  p: UserProfile,
  date: string
): { streak: number; best: number } => {
  let streak: number;
  if (p.lastDate === date) streak = p.streak;
  else if (p.lastDate === addDays(date, -1)) streak = p.streak + 1;
  else streak = 1;
  return { streak, best: Math.max(p.best, streak) };
};
