# Rickshaw Run: Devpost submission text

> Paste-ready. Everything below describes what the app actually does. Fill in the bracketed links before submitting.

**Tagline:** One city grid a day. Draw a single rickshaw route to pick up every passenger before fuel runs out, then see how all of Reddit drove it on a live heatmap.

**Demo post:** [link to the demo post in the test subreddit]
**Video:** [link]

## Inspiration

Cycle rickshaws in Dhaka are moving art galleries: hand-painted panels of flowers, dotted borders and loud marigold, red and pink. We wanted a daily puzzle that feels like one of those panels and plays like a tiny delivery shift. We also wanted a reason to look at the comments after playing: everyone drove the same streets, so how did everyone else drive them?

## What it does

- Every day at 00:00 UTC a new post goes up with a 7×7 city grid. Everyone gets the same puzzle.
- You draw **one continuous route** from the depot by dragging (or with arrow keys). Solid shapes are passengers waiting. Ringed shapes with the same colour and shape are where they want to go. Shapes as well as colours mean the board works for colourblind players.
- The rickshaw holds **only two passengers at once**, and every step costs fuel. Most of the thinking happens there: who do you pick up first, and is that pump worth the detour?
- Tap **Go!** and watch the rickshaw drive your route. Then you get your score next to **par**, the best possible score, found by an exact solver.
- Then the payoff: a **live heatmap** of every route driven today, with yours on top, your percentile, and toggles for the **most popular route** and the **par route**. None of it is shown before you play.
- **One scored run a day**, unlimited practice afterwards, **streaks**, a countdown to the next grid, and a one-tap **share to comments** that posts a spoiler-free summary (your score and the order of your stops, never the route) after you confirm it.
- Difficulty follows the week: two passengers on Monday, four on the weekend with tight fuel and a pump you can't skip.
- First-time players get a 30-second guided tutorial on a 4×4 grid, which they can skip.

## How we built it

- **Devvit Web** interactive post, with an inline splash in the feed and an expanded game view.
- **React + TypeScript** client. The board is a single SVG and every motif (rosettes, dotted bands, the rickshaw itself) is drawn in code. No image assets, fonts bundled locally.
- A **shared TypeScript engine** used by both client and server. The server never trusts a score: it **replays the submitted moves** and scores them itself.
- **Puzzle generation** is seeded from the date. A breadth-first-search solver over (position, passenger states, pump) finds the exact optimum. Each candidate grid is rejected unless it's solvable, carrying two at once actually helps, the seat limit matters on busier days, and hard days genuinely need the pump. Tests run the generator across 365 days.
- **Redis** holds the cached puzzles, a per-user one-attempt lock (`hSetNX`), the per-cell heatmap, a score histogram for percentiles, popular routes and streaks.
- A **scheduler** job posts the daily grid, and a moderator menu item does the same as a fallback.

## Challenges we ran into

- **Making par meaningful.** A score that mixes deliveries and leftover fuel needs an exact optimum, not a heuristic. Fewer steps to the same state always means more fuel, which made a plain first-visit BFS provably optimal and fast enough to run hundreds of times per generated grid.
- **"Interesting" is harder than "solvable".** Early grids were solvable but dull. The generator now compares the real solution against one-seat and unlimited-seat versions and throws away grids where the two-seat rule doesn't change anything.
- **Undo vs. U-turns.** Dragging back should undo, but picking someone up at a dead end needs a real U-turn. The rule we landed on: backtracking undoes, unless the last step picked up, dropped off or refuelled.
- **Never losing a run.** One attempt a day means a dropped connection can't cost you your score. Unsent routes are kept locally and resubmitted, and the server's lock makes retries idempotent.

## Accomplishments we're proud of

- It looks like rickshaw art, not like a template.
- The heatmap makes a solo puzzle feel like a shared event.
- No spoilers anywhere: the results API refuses to serve the heatmap or par route until you've driven.

## What we learned

Exact solvers are cheap at this size and pay off everywhere: par, difficulty tuning, and rejecting boring grids. A daily game also lives or dies on its failure states (logged out, offline, closed grid, retry), not just the happy path.

## What's next

- A player puzzle editor, with the top-voted community grid becoming Sunday's puzzle.
- Streak reminders once Devvit push notifications are available to us.
- Weekly leaderboards per subreddit.

## Built with

Devvit Web, React, TypeScript, Hono, Redis (Devvit), Vite, Vitest.
