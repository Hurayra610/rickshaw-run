import { Hono } from 'hono';
import type { TaskResponse } from '@devvit/web/server';
import type { TriggerResponse, UiResponse } from '@devvit/web/shared';
import { createDailyPost, postUrl } from '../core/posts';
import { ensureUpcoming } from '../core/puzzles';

/**
 * Internal endpoints wired in devvit.json: scheduler task, mod menu item and
 * install trigger. Docs: devvit-docs/docs/capabilities/server/scheduler.mdx,
 * docs/capabilities/client/menu-actions.mdx, docs/capabilities/server/triggers.
 */
export const internal = new Hono();

internal.post('/scheduler/daily-post', async (c) => {
  try {
    const post = await createDailyPost();
    console.log(
      `daily-post ${post.date}: ${post.created ? 'created' : 'exists'} ${post.postId}`
    );
    return c.json<TaskResponse>({ status: 'ok' }, 200);
  } catch (err) {
    console.error('daily-post failed', err);
    return c.json<TaskResponse>({ status: 'error' }, 500);
  }
});

internal.post('/scheduler/pregenerate', async (c) => {
  try {
    await ensureUpcoming(7);
    return c.json<TaskResponse>({ status: 'ok' }, 200);
  } catch (err) {
    console.error('pregenerate failed', err);
    return c.json<TaskResponse>({ status: 'error' }, 500);
  }
});

internal.post('/menu/create-today', async (c) => {
  try {
    const post = await createDailyPost();
    return c.json<UiResponse>({
      showToast: post.created
        ? 'Today’s grid is live!'
        : 'Today’s grid already exists, taking you there.',
      navigateTo: postUrl(post.postId),
    });
  } catch (err) {
    console.error('menu create failed', err);
    return c.json<UiResponse>(
      { showToast: 'Could not create the post. Try again.' },
      400
    );
  }
});

internal.post('/triggers/on-app-install', async (c) => {
  try {
    const post = await createDailyPost();
    return c.json<TriggerResponse>(
      { status: 'success', message: `post ${post.postId}` },
      200
    );
  } catch (err) {
    console.error('install trigger failed', err);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Failed to create post' },
      400
    );
  }
});
