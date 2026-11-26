/**
 * Redis key layout. Devvit Redis is scoped per installation (subreddit), so
 * keys don't need a subreddit prefix.
 * Docs: devvit-docs/docs/capabilities/server/redis.mdx
 */
export const keys = {
  /** string: PuzzleRecord JSON */
  puzzle: (date: string) => `puzzle:${date}`,
  /** hash userId -> RunResult JSON. hSetNX enforces one scored run. */
  played: (date: string) => `played:${date}`,
  /** hash score -> count */
  dist: (date: string) => `dist:${date}`,
  /** hash cellIndex -> players who drove through it */
  heat: (date: string) => `heat:${date}`,
  /** sorted set routeString -> count */
  routes: (date: string) => `routes:${date}`,
  /** hash userId -> profile fields */
  user: (userId: string) => `user:${userId}`,
  /** string: postId of the daily post */
  post: (date: string) => `post:${date}`,
  /** counter with TTL */
  rate: (userId: string, bucket: number) => `rl:${userId}:${bucket}`,
};
