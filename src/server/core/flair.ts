import { context, reddit, settings } from '@devvit/web/server';

const MILESTONES = [30, 7] as const;

/**
 * Optional streak flair. Off unless a moderator turns on the `streakFlair`
 * subreddit setting. Failures never affect the run.
 * API: reddit.setUserFlair (SetUserFlairOptions in @devvit/reddit).
 */
export const maybeAwardFlair = async (
  username: string | undefined,
  streak: number
): Promise<void> => {
  if (!username) return;
  const milestone = MILESTONES.find((m) => streak === m);
  if (!milestone) return;
  try {
    const enabled = await settings.get<boolean>('streakFlair');
    if (!enabled) return;
    await reddit.setUserFlair({
      subredditName: context.subredditName,
      username,
      text: `🛺 ${milestone}-day driver`,
    });
  } catch (err) {
    console.error('flair failed', err);
  }
};
