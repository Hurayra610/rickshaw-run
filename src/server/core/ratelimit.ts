import { redis } from '@devvit/web/server';
import { keys } from './keys';

/**
 * Fixed-window limiter: at most `limit` calls per user per minute.
 * Returns true if the call is allowed.
 */
export const allow = async (
  userId: string,
  action: string,
  limit: number
): Promise<boolean> => {
  const bucket = Math.floor(Date.now() / 60_000);
  const key = keys.rate(`${userId}:${action}`, bucket);
  const count = await redis.incrBy(key, 1);
  if (count === 1) await redis.expire(key, 120);
  return count <= limit;
};
