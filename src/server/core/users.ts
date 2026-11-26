import { redis } from '@devvit/web/server';
import { keys } from './keys';
import { nextStreak } from './streak';
import type { UserProfile } from './streak';

export { liveStreak } from './streak';
export type { UserProfile } from './streak';

const int = (v: string | undefined) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

export const getProfile = async (userId: string): Promise<UserProfile> => {
  const h = await redis.hGetAll(keys.user(userId));
  return {
    streak: int(h.streak),
    best: int(h.best),
    lastDate: h.lastDate ?? null,
    onboarded: h.onboarded === '1',
  };
};

export const recordStreak = async (
  userId: string,
  date: string
): Promise<{ streak: number; best: number }> => {
  const p = await getProfile(userId);
  const next = nextStreak(p, date);
  await redis.hSet(keys.user(userId), {
    streak: String(next.streak),
    best: String(next.best),
    lastDate: date,
  });
  return next;
};

export const markOnboarded = async (userId: string): Promise<void> => {
  await redis.hSet(keys.user(userId), { onboarded: '1' });
};
