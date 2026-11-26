import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { replay, shareText } from '../shared/engine';
import type { Direction, Puzzle } from '../shared/engine';
import type { ResultsResponse, RunResult } from '../shared/api';
import { C } from './art';
import { Board, heatColor } from './Board';
import type { Overlay } from './Board';
import { facingFor, useCountdown } from './hooks';
import { ErrorCard, Sheet, Streak } from './ui';

const cellsOf = (puzzle: Puzzle, moves: readonly Direction[]): number[] => {
  const r = replay(puzzle, moves);
  return r.ok ? r.state.path.slice(1) : [];
};

type View = 'heat' | 'popular' | 'par';

const rankText = (r: ResultsResponse): string => {
  if (r.percentile === null) return 'You’re the first driver today!';
  const tied =
    (r.distribution.find((d) => d.score === r.you.score)?.count ?? 1) - 1;
  const others = r.players - 1;
  if (tied === others)
    return `Tied with all ${others} other driver${others === 1 ? '' : 's'}`;
  return `You beat ${r.percentile}% of ${others} driver${others === 1 ? '' : 's'}${tied > 0 ? ` · ${tied} tied with you` : ''}`;
};

type Props = {
  puzzle: Puzzle;
  header: ReactNode;
  /** Score computed locally; shown while the server confirms. */
  local: {
    score: number;
    deliveries: number;
    total: number;
    fuelLeft: number;
    moves: Direction[];
  };
  result: RunResult | null;
  results: ResultsResponse | null;
  saving: boolean;
  error: string | null;
  onRetry: () => void;
  onPractice: () => void;
  onShare: () => Promise<boolean>;
};

export const ResultView = ({
  puzzle,
  header,
  local,
  result,
  results,
  saving,
  error,
  onRetry,
  onPractice,
  onShare,
}: Props) => {
  const countdown = useCountdown();
  const [view, setView] = useState<View>('heat');
  const [sharing, setSharing] = useState<'closed' | 'open' | 'posting'>(
    'closed'
  );

  const run = result ?? null;
  const score = run?.score ?? local.score;
  const moves = run?.moves ?? local.moves;
  const yourPath = useMemo(() => {
    const r = replay(puzzle, moves);
    return r.ok ? r.state : null;
  }, [moves, puzzle]);

  const overlays: Overlay[] = [];
  if (results && view === 'popular' && results.popular)
    overlays.push({
      id: 'popular',
      cells: cellsOf(puzzle, results.popular.moves),
      color: C.blue,
    });
  if (results && view === 'par')
    overlays.push({
      id: 'par',
      cells: cellsOf(puzzle, results.optimal),
      color: C.green,
    });

  const diff = run ? run.score - run.par : null;
  const preview =
    run && yourPath
      ? shareText({
          puzzle,
          events: yourPath.events,
          score: run.score,
          par: run.par,
          deliveries: run.deliveries,
          total: run.total,
          fuelLeft: run.fuelLeft,
          streak: run.streak,
        })
      : '';

  return (
    <div className="rr-screen rr-screen--result">
      {header}
      <section className="rr-score" aria-label="Your result">
        <div className="rr-score__main">
          <span className="rr-score__big">{score}</span>
          <span className="rr-score__par">
            {run ? (
              diff === 0 ? (
                <strong>Par! Perfect route</strong>
              ) : (
                <>
                  par <strong>{run.par}</strong>
                </>
              )
            ) : saving ? (
              'saving…'
            ) : (
              ' '
            )}
          </span>
        </div>
        <ul className="rr-score__facts">
          <li>
            <strong>
              {run?.deliveries ?? local.deliveries}/{run?.total ?? local.total}
            </strong>{' '}
            delivered
          </li>
          <li>
            <strong>{run?.fuelLeft ?? local.fuelLeft}</strong> fuel left
          </li>
          {run && run.streak > 0 && (
            <li>
              <Streak n={run.streak} /> day{run.streak === 1 ? '' : 's'}
            </li>
          )}
        </ul>
        <p className="rr-score__rank">{results ? rankText(results) : ' '}</p>
      </section>

      {error && (
        <ErrorCard
          message={error}
          onRetry={onRetry}
          retryLabel="Retry saving"
        />
      )}

      <div className="rr-tabs" role="tablist" aria-label="Map layers">
        {(
          [
            ['heat', 'Everyone'],
            ['popular', 'Most popular'],
            ['par', 'Par route'],
          ] as const
        ).map(([id, text]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            className="rr-tab"
            disabled={!results}
            onClick={() => setView(id)}
          >
            {text}
          </button>
        ))}
      </div>

      <div className="rr-board-wrap rr-board-wrap--result">
        <Board
          puzzle={puzzle}
          path={yourPath?.path ?? [puzzle.depot]}
          passengers={yourPath?.passengers ?? []}
          pumpUsed={yourPath?.pumpUsed ?? false}
          rickshaw={
            yourPath
              ? {
                  x: yourPath.pos % puzzle.size,
                  y: Math.floor(yourPath.pos / puzzle.size),
                  facing: facingFor(puzzle.size, yourPath.path),
                }
              : null
          }
          heat={view === 'heat' ? (results?.heat ?? null) : null}
          overlays={overlays}
          hideRoute={view !== 'heat'}
          label={
            results
              ? `Heatmap of ${results.players} drivers' routes with your route on top`
              : 'Your route'
          }
        />
      </div>

      <p className="rr-legend" aria-live="polite">
        {view === 'heat' && results && (
          <>
            <span
              className="rr-legend__bar"
              aria-hidden="true"
              style={{
                background: `linear-gradient(90deg, ${heatColor(0)}, ${heatColor(0.5)}, ${heatColor(1)})`,
              }}
            />
            fewer → more drivers · <span className="rr-key rr-key--you" /> you
          </>
        )}
        {view === 'popular' &&
          (results?.popular
            ? `${results.popular.count} driver${results.popular.count === 1 ? '' : 's'} took this route · ${results.popular.score} pts`
            : 'No popular route yet')}
        {view === 'par' &&
          results &&
          `The best possible route · ${results.par} pts`}
        {!results && (saving ? 'Loading everyone’s routes…' : ' ')}
      </p>

      <div className="rr-actions rr-actions--stack">
        <button
          type="button"
          className="rr-btn rr-btn--primary rr-btn--wide"
          disabled={!run || run.shared}
          onClick={() => setSharing('open')}
        >
          {run?.shared ? 'Shared to comments ✓' : 'Share result to comments'}
        </button>
        <div className="rr-row">
          <button
            type="button"
            className="rr-btn rr-btn--ghost"
            onClick={onPractice}
          >
            Practice again
          </button>
          <span
            className="rr-countdown"
            aria-label={`Next grid in ${countdown}`}
          >
            Next grid <strong>{countdown}</strong>
          </span>
        </div>
      </div>

      {sharing !== 'closed' && (
        <Sheet title="Post this comment?" onClose={() => setSharing('closed')}>
          <p className="rr-sheet__note">
            This posts a comment from your account on this post. It shows your
            score and the order of your stops, but not your route.
          </p>
          <pre className="rr-preview">{preview}</pre>
          <div className="rr-row">
            <button
              type="button"
              className="rr-btn rr-btn--ghost"
              onClick={() => setSharing('closed')}
            >
              Cancel
            </button>
            <button
              type="button"
              className="rr-btn rr-btn--primary"
              disabled={sharing === 'posting'}
              onClick={() => {
                setSharing('posting');
                void onShare().then((ok) => setSharing(ok ? 'closed' : 'open'));
              }}
            >
              {sharing === 'posting' ? 'Posting…' : 'Post comment'}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
};
