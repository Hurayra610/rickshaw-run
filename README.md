# Rickshaw Run

**One city grid a day. Draw a single rickshaw route to pick up every passenger before fuel runs out, then see how all of Reddit drove it on a live heatmap.**

Rickshaw Run is a daily route puzzle that lives inside a Reddit post, built on Devvit Web for Reddit's Game of the Day hackathon. Its look comes from Bangladeshi rickshaw art: rosette panels, dotted borders, marigold and rickshaw red.

## How to play

1. Tap **Play** on today's post.
2. Drag from the rickshaw (or use arrow keys / WASD) to draw one route along the roads.
3. Drive over a **solid shape** to pick that passenger up. Drive over the **ringed shape** with the same colour and shape to drop them off.
4. The rickshaw seats **two passengers at a time**. A third passenger waits until a seat is free.
5. Every step costs 1 fuel. Revisiting a cell is allowed and still costs fuel. A **fuel pump** (+N) can be used once.
6. Drag back along your route to undo, or press **Undo** / Backspace. Tap **Go!** to drive it.

**Score** = deliveries × 100 + fuel left × 5, plus 50 if everyone is delivered. **Par** is the best possible score, computed by an exact solver. You only see it after your run.

You get **one scored run per day**. After that you can practise as much as you like; practice runs are never recorded.

## Daily and community mechanics

- **Same puzzle for everyone.** Each UTC day gets a 7×7 grid generated from a seed based on the date. A scheduled job posts it at 00:00 UTC as `Rickshaw Run #N: {Weekday} {date}`.
- **Weekly difficulty curve.** Mon/Tue: 2 passengers and generous fuel. Wed/Thu: 3 passengers. Fri–Sun: 4 passengers, tight fuel, and the pump detour is required.
- **Live heatmap.** After your scored run, every road cell is tinted by how many drivers passed through it today, with your route on top. Switch layers to see the **most popular route** and the **par route**.
- **Percentile, player count, streaks.** "You beat 72% of 128 drivers", with ties counted honestly. Streaks count consecutive days with a scored run.
- **No spoilers.** The heatmap, popular route and par route are only served to players who already have a scored run for that grid.
- **Share to comments.** One button posts a spoiler-free summary (score vs par, and the order of pickups and drop-offs, never the route) as a comment, only after you confirm a preview.
- **Optional streak flair** at 7 and 30 days, if a moderator enables it in the app's subreddit settings.

## Tech stack

- **Devvit Web** (`@devvit/web` 0.15.6), interactive post with two entrypoints: `splash.html` (inline in the feed) and `game.html` (expanded).
- **Client:** React 19 + TypeScript. The board is a single SVG; all art is drawn in code. Fonts (Archivo Black, Poppins; SIL OFL) are bundled from `@fontsource`. No CDN, no image assets.
- **Server:** Hono on the Devvit Node runtime. Redis stores puzzles, runs, the heatmap, the score histogram, popular routes and user streaks.
- **Shared engine** (`src/shared/engine`): pure TypeScript rules, PRNG, generator and solver, imported by both client and server. The server **replays every submitted move** with the same engine and computes the score itself.
- **Solver:** breadth-first search over (position, each passenger waiting/riding/delivered, pump used). For a given state the first visit has the most fuel left, so a first-visit BFS is exactly optimal for the scoring rule. It explores at most about 8,000 states.
- **Generator:** builds building blocks with a connected road network, places depot, passengers and pump, then rejects layouts that are unsolvable or uninteresting (carrying two at once must beat one at a time; on 3+ passenger days the two-seat limit must cost something; hard days must need the pump). Unit tests check 365 consecutive days.

```
src/shared/engine   rules, solver, generator, dates, share text (+ tests)
src/shared/api.ts   request/response types
src/server          Hono app: /api/* (player) and /internal/* (scheduler, menu, trigger)
src/client          splash.tsx (inline), game.tsx (expanded), Board.tsx (SVG), art.tsx
tools/preview       local browser preview: Devvit client mock + in-memory API
```

### API

| Endpoint                           | Purpose                                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------------- |
| `GET /api/today`                   | This post's puzzle (no solution), grid number, player count, your status and streak               |
| `POST /api/submit` `{date, moves}` | Validates and replays the moves, stores one scored run per user per day, returns result + results |
| `GET /api/results?date=`           | Heatmap, score histogram, percentile, popular and par routes. 403 until you've played             |
| `POST /api/share` `{date}`         | Posts the spoiler-free summary as your comment                                                    |
| `POST /api/onboarded`              | Remembers that the tutorial is done                                                               |

### Redis keys

`puzzle:{date}` puzzle + par + optimal route · `played:{date}` hash user → run (written with `hSetNX`, the one-attempt lock) · `dist:{date}` hash score → count · `heat:{date}` hash cell → drivers · `routes:{date}` sorted set route → count · `user:{id}` streak, best, lastDate, onboarded · `post:{date}` daily post id · `rl:*` rate-limit counters.

## Run it locally

Requires Node 24+.

```bash
npm install
npm test               # engine + server unit tests (Vitest)
npm run test:types     # strict TypeScript, all projects
npm run lint
npm run preview:local  # browser preview with a mock API: http://localhost:5199/splash.html
```

Preview URL options: `?fresh=1` resets your run, `?user=out` shows the logged-out view, `?drivers=N` changes the number of simulated drivers, `?fail=submit` simulates a failed save, `?date=YYYY-MM-DD` picks a grid.

To run on Reddit (needs a Devvit account and a test subreddit):

```bash
npm run login          # devvit login
npm run dev            # devvit playtest in your test subreddit
npm run deploy         # types + lint + tests, then devvit upload
```

Moderators get a subreddit menu item, **Create today's Rickshaw Run post**, as a manual fallback for the scheduler.

## License

BSD-3-Clause (app code). Fonts: SIL Open Font License, via @fontsource.
