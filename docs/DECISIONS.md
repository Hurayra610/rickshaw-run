# Decisions

Choices made while building, so they can be revisited.

## Platform and tooling

- **Docs source.** The developers.reddit.com host can't be fetched from the build environment. APIs were checked against the `reddit/devvit-docs` repository, the `@devvit/*@0.15.6` type definitions, the `devvit.json` JSON schema, and the official `reddit/devvit-template-react` (Nov 2026).
- **Template changes.** Kept the template's client/server/shared layout, tsconfig projects, ESLint and Prettier. Removed the template's `launch` script because it runs `devvit publish`. Added Vitest. Dropped Tailwind: the art direction is bespoke, and plain CSS with tokens is smaller and clearer here.
- **Plain Hono, no tRPC.** The template's code already uses plain Hono routes. Input validation is hand-written (`src/server/core/validate.ts`) to avoid a schema library.

## Game rules

- **Drop-off before pickup** on the same cell, so a full rickshaw can deliver and pick up in one move.
- **Undo by dragging back, with one exception.** Dragging onto the previous cell undoes the last step, _unless_ that step picked someone up, dropped someone off or used the pump. Then it's a real U-turn. A U-turn with no event is always wasted fuel, so this loses nothing, and it makes dead-end pickups drawable. Undo button and Backspace always step back.
- **Empty routes are allowed** (score = fuel × 5), but the Go button stays disabled until there's at least one move, and scored runs with undelivered passengers ask for confirmation.
- **Max route length** of 400 moves, enforced client and server side.
- **Optimal-route caps** per difficulty (16 / 24 / 30 moves) so routes stay comfortable to draw on a phone.
- **Hard-day fuel** is set just above the minimum that makes full delivery possible _with_ the pump, and below what it takes without it.

## Daily content

- **Grid numbering.** Grid #1 = 2026-11-23 (`EPOCH_DATE` in `src/shared/engine/date.ts`), so test posts already have positive numbers.
- **Each post stores its date** in `postData`. Old posts keep showing their own grid. They become practice-only, and their results stay visible to people who played them.
- **Midnight grace.** A run submitted up to 10 minutes after 00:00 UTC still counts for yesterday's grid, so someone mid-route at midnight isn't locked out.
- **Pre-generation.** Puzzles are deterministic and cached in Redis. Today plus the next 7 days are generated when the daily post is created, and again by a midday cron as a safety net. A cache miss just regenerates the same grid.
- **Idempotent post creation.** Cron, install trigger and mod menu all call one function guarded by `post:{date}` plus a short NX lock.

## Community and data

- **One-attempt lock** is `hSetNX played:{date} userId`. If a client retries after a network error, the server returns the stored result instead of rejecting it, so a run is never lost or double-counted.
- **Unsent scored routes** are kept in `localStorage` and resubmitted automatically on the next load.
- **Percentile** = share of _other_ drivers with a strictly lower score. Ties are shown separately ("· 19 tied with you"), so a par run doesn't read as "beat 49%".
- **Score histogram instead of a sorted set** for percentiles: Devvit Redis has no `ZCOUNT`, and scores are a small bounded set.
- **Heatmap** counts each driver once per cell, however many times they passed through it.
- **Rate limits:** 10 submissions and 3 shares per user per minute.

## Share to comments

- **Trip strip instead of a route-shape grid.** A grid of the route shape would give the solution away to anyone reading the comments before playing. The comment shows score vs par, delivered count, fuel left, streak, and the _order_ of stops as emoji (`🔵⬆️ 🟢⬆️ 🔵🏁 ⛽ 🟢🏁`).
- **Plain text, no markdown**, so the confirmation preview matches what gets posted exactly.
- **Posting as the user.** Uses `runAs: 'USER'` with `permissions.reddit.asUser: ["SUBMIT_COMMENT"]`. Per the Devvit docs, until an app version is approved, which requires publishing, comments come from the app account for everyone except the app owner. The app is never published for this hackathon, so testers' shares appear as the app account. The UI always shows the exact text and asks before posting, and sharing never gates anything (Devvit user-action rules).

## Flair

- `reddit.setUserFlair` exists and is wired up for 7- and 30-day streaks, but it's **off by default** behind the `streakFlair` subreddit setting, because changing someone's flair should be a moderator's call.

## Not built

- The stretch goal (player puzzle editor, top-voted puzzle as Sunday's grid) is not built.
- Push notifications for streaks are a Devvit beta that needs an application, so they're skipped.
