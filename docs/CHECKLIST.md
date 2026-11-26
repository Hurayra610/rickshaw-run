# Judging criteria → features

## Delightful UX

- Understandable in 10 seconds: one action (drag a line), solid shape = passenger, ringed shape = destination, a live status line ("Picked up the blue circle", "Rickshaw's full…").
- Fat-finger-friendly drawing: tap or drag from the rickshaw. Fast drags fill in skipped cells. Dragging back undoes, but U-turns at pickups still work.
- The drive animation is a reward (about 2 s, skippable, and skipped automatically under `prefers-reduced-motion`).
- Confirmation before using your one scored run with passengers still waiting.
- Guided 4×4 tutorial on first play, skippable, remembered on the server.
- Every async state is handled: loading, error with retry, logged out, closed grid, offline submit (kept locally and resubmitted).

## Polish

- Hand-made visual identity drawn in SVG: rosette building panels, dotted border band, a red-and-marigold rickshaw, chunky outlined shapes, a pink route with a navy outline.
- Self-hosted Archivo Black + Poppins; no CDN, no image assets.
- Fits a 375 px phone with no scrolling (checked at 375×667 expanded and 375×512 inline); centred column on desktop.
- Strict TypeScript, no `any`, no casts; ESLint has no errors (6 warnings from the template's `react-refresh` rule); Prettier; 37 unit tests including a 365-day generator sweep.
- Small bundle: about 76 KB gzipped JS (mostly React), 3 KB CSS, about 42 KB of fonts.

## Reddit-y (community, not Reddit-themed)

- Everyone plays the same city each day.
- Live heatmap of every route driven today, your percentile, player count.
- Most popular route vs the par route, revealed only after you play (the API enforces this).
- One-tap, confirmed, spoiler-free **Share result to comments** that sparks conversation in the thread.
- Daily post by scheduler, plus a mod menu fallback. Optional mod-enabled streak flair.
- No Snoo, karma or Reddit theming: the identity is rickshaw art.

## Daily content

- Deterministic date-seeded generator with a guaranteed-solvable, non-trivial check.
- Weekly difficulty curve (easy Mon/Tue, medium Wed/Thu, hard Fri–Sun with a required pump).
- Next 7 days pre-generated and cached. Grid number, weekday and date in every post title.
- Streaks and best streak, plus a countdown to the next grid on the result card.

## Hackathon rules

- Devvit Web interactive post: yes.
- `devvit publish` never run, and the template's publish script was removed: yes.
- README in the app root: yes.
- Uploaded and playtested in the test subreddit: **not yet**, needs `devvit login` and the subreddit name (milestone 7).
