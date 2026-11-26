import { Hono } from 'hono';
import type { Context as HonoContext } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { context, reddit } from '@devvit/web/server';
import {
  addDays,
  gridNumber,
  isDateKey,
  msUntilNextGrid,
  replay,
  shareText,
  todayKey,
  weekdayName,
} from '../../shared/engine';
import type {
  ApiError,
  ApiErrorCode,
  OkResponse,
  ResultsResponse,
  ShareResponse,
  SubmitResponse,
  TodayResponse,
} from '../../shared/api';
import { maybeAwardFlair } from '../core/flair';
import { getPuzzleRecord } from '../core/puzzles';
import { allow } from '../core/ratelimit';
import {
  getResults,
  getRun,
  playerCount,
  recordRun,
  saveRun,
} from '../core/stats';
import { getProfile, liveStreak, markOnboarded } from '../core/users';
import { parseShare, parseSubmit } from '../core/validate';

export const api = new Hono();

/** Runs submitted this long after 00:00 UTC still count for yesterday's grid. */
const MIDNIGHT_GRACE_MS = 10 * 60_000;

const fail = (
  c: HonoContext,
  code: ApiErrorCode,
  message: string,
  status: ContentfulStatusCode
) => c.json<ApiError>({ status: 'error', code, message }, status);

/** The grid this post belongs to. Posts store their date in postData. */
const postDate = (): string => {
  const d = context.postData?.date;
  return isDateKey(d) ? d : todayKey();
};

const acceptsScoredRuns = (date: string, now = Date.now()): boolean => {
  const today = todayKey(now);
  if (date === today) return true;
  const sinceMidnight = now - Date.parse(`${today}T00:00:00Z`);
  return date === addDays(today, -1) && sinceMidnight < MIDNIGHT_GRACE_MS;
};

const readJson = async (c: HonoContext): Promise<unknown> => {
  try {
    return await c.req.json<unknown>();
  } catch {
    return null;
  }
};

api.get('/today', async (c) => {
  try {
    const date = postDate();
    const [record, players] = await Promise.all([
      getPuzzleRecord(date),
      playerCount(date),
    ]);
    const { userId } = context;
    let user: TodayResponse['user'] = {
      loggedIn: false,
      username: null,
      streak: 0,
      best: 0,
      onboarded: false,
      result: null,
    };
    if (userId) {
      const [profile, result, username] = await Promise.all([
        getProfile(userId),
        getRun(date, userId),
        context.username
          ? Promise.resolve(context.username)
          : reddit.getCurrentUsername(),
      ]);
      user = {
        loggedIn: true,
        username: username ?? null,
        streak: liveStreak(profile),
        best: profile.best,
        onboarded: profile.onboarded,
        result,
      };
    }
    return c.json<TodayResponse>({
      status: 'ok',
      date,
      gridNo: gridNumber(date),
      weekday: weekdayName(date),
      isToday: acceptsScoredRuns(date),
      puzzle: record.puzzle,
      players,
      nextGridInMs: msUntilNextGrid(),
      user,
    });
  } catch (err) {
    console.error('today failed', err);
    return fail(c, 'server', 'Could not load today’s grid.', 500);
  }
});

api.post('/submit', async (c) => {
  const { userId } = context;
  if (!userId) return fail(c, 'not-logged-in', 'Log in to record a run.', 401);
  try {
    if (!(await allow(userId, 'submit', 10)))
      return fail(c, 'rate-limited', 'Slow down a little and try again.', 429);
    const body = parseSubmit(await readJson(c));
    if (!body)
      return fail(c, 'bad-request', 'That route could not be read.', 400);
    if (body.date !== postDate())
      return fail(c, 'bad-request', 'This route belongs to another grid.', 400);

    const record = await getPuzzleRecord(body.date);
    const existing = await getRun(body.date, userId);
    if (existing) {
      const results = await getResults(record, existing);
      return c.json<SubmitResponse>({
        status: 'ok',
        replayed: true,
        result: existing,
        results,
      });
    }
    if (!acceptsScoredRuns(body.date))
      return fail(
        c,
        'not-today',
        'This grid has closed. Practice runs only.',
        409
      );

    const r = replay(record.puzzle, body.moves);
    if (!r.ok)
      return fail(
        c,
        'invalid-route',
        `Move ${r.index + 1} is not allowed (${r.reason}).`,
        400
      );

    const outcome = await recordRun(userId, record, r.state);
    if (!outcome.replayed)
      await maybeAwardFlair(context.username, outcome.result.streak);
    const results = await getResults(record, outcome.result);
    return c.json<SubmitResponse>({
      status: 'ok',
      replayed: outcome.replayed,
      result: outcome.result,
      results,
    });
  } catch (err) {
    console.error('submit failed', err);
    return fail(c, 'server', 'Your run was not saved. Try again.', 500);
  }
});

api.get('/results', async (c) => {
  const { userId } = context;
  if (!userId) return fail(c, 'not-logged-in', 'Log in to see results.', 401);
  const date = c.req.query('date');
  if (!isDateKey(date)) return fail(c, 'bad-request', 'Bad date.', 400);
  try {
    const run = await getRun(date, userId);
    if (!run)
      return fail(c, 'not-played', 'Drive this grid first. No spoilers!', 403);
    const record = await getPuzzleRecord(date);
    return c.json<ResultsResponse>(await getResults(record, run));
  } catch (err) {
    console.error('results failed', err);
    return fail(c, 'server', 'Could not load results.', 500);
  }
});

api.post('/onboarded', async (c) => {
  const { userId } = context;
  if (!userId) return c.json<OkResponse>({ status: 'ok' });
  try {
    await markOnboarded(userId);
    return c.json<OkResponse>({ status: 'ok' });
  } catch (err) {
    console.error('onboarded failed', err);
    return fail(c, 'server', 'Could not save.', 500);
  }
});

/**
 * Posts the spoiler-free summary as a comment from the user, only after they
 * confirm in the UI. Until the app is approved, Devvit posts it from the app
 * account for everyone except the app owner.
 * Docs: devvit-docs/docs/capabilities/server/userActions.mdx
 */
api.post('/share', async (c) => {
  const { userId, postId } = context;
  if (!userId) return fail(c, 'not-logged-in', 'Log in to share.', 401);
  if (!postId) return fail(c, 'bad-request', 'No post to comment on.', 400);
  try {
    if (!(await allow(userId, 'share', 3)))
      return fail(c, 'rate-limited', 'Slow down a little and try again.', 429);
    const body = parseShare(await readJson(c));
    if (!body || body.date !== postDate())
      return fail(c, 'bad-request', 'Bad request.', 400);
    const run = await getRun(body.date, userId);
    if (!run) return fail(c, 'not-played', 'Drive this grid first.', 403);
    if (run.shared) return fail(c, 'bad-request', 'Already shared.', 409);
    const record = await getPuzzleRecord(body.date);
    const r = replay(record.puzzle, run.moves);
    if (!r.ok) return fail(c, 'server', 'Could not rebuild your run.', 500);
    const comment = await reddit.submitComment({
      id: postId,
      text: shareText({
        puzzle: record.puzzle,
        events: r.state.events,
        score: run.score,
        par: run.par,
        deliveries: run.deliveries,
        total: run.total,
        fuelLeft: run.fuelLeft,
        streak: run.streak,
      }),
      runAs: 'USER',
    });
    await saveRun(userId, { ...run, shared: true });
    return c.json<ShareResponse>({ status: 'ok', commentId: comment.id });
  } catch (err) {
    console.error('share failed', err);
    return fail(c, 'server', 'Could not post the comment.', 500);
  }
});
