import { context, reddit, redis } from '@devvit/web/server';
import {
  gridNumber,
  prettyDate,
  todayKey,
  weekdayName,
} from '../../shared/engine';
import { keys } from './keys';
import { ensureUpcoming } from './puzzles';

export type DailyPost = { postId: string; created: boolean; date: string };

export const postTitle = (date: string): string =>
  `Rickshaw Run #${gridNumber(date)}: ${weekdayName(date)} ${prettyDate(date)}`;

/**
 * Creates the daily post once per date. Safe to call from the cron job, the
 * install trigger and the mod menu at the same time: a short NX lock stops
 * double posts, and `post:{date}` remembers the winner.
 * API: reddit.submitCustomPost, devvit-docs/docs/capabilities/server/reddit-api.mdx
 */
export const createDailyPost = async (
  date = todayKey()
): Promise<DailyPost> => {
  const existing = await redis.get(keys.post(date));
  if (existing) return { postId: existing, created: false, date };

  const lock = await redis.set(`${keys.post(date)}:lock`, '1', {
    nx: true,
    expiration: new Date(Date.now() + 60_000),
  });
  if (!lock) {
    const winner = await redis.get(keys.post(date));
    if (winner) return { postId: winner, created: false, date };
    throw new Error(
      'Another request is creating this post; try again shortly.'
    );
  }

  await ensureUpcoming(7);
  const post = await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title: postTitle(date),
    entry: 'default',
    postData: { date },
    textFallback: {
      text: `Rickshaw Run #${gridNumber(date)}: today's city grid. Open this post in the Reddit app or on new Reddit to play.`,
    },
  });
  await redis.set(keys.post(date), post.id);
  return { postId: post.id, created: true, date };
};

export const postUrl = (postId: string): string =>
  `https://www.reddit.com/r/${context.subredditName}/comments/${postId.replace(/^t3_/, '')}`;
