import './fonts';
import './styles.css';

import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  prettyDate,
  replay,
  scoreRun,
  TUTORIAL_HINTS,
  TUTORIAL_PUZZLE,
} from '../shared/engine';
import type { Direction, RunState } from '../shared/engine';
import type { ResultsResponse, RunResult, TodayResponse } from '../shared/api';
import { api, local, pending } from './api';
import type { Result } from './api';
import { Board } from './Board';
import { DriveView } from './DriveView';
import { showLoginPrompt, showToast } from './platform';
import { PlayView } from './PlayView';
import type { Hint } from './PlayView';
import { ResultView } from './ResultView';
import { ErrorCard, Spinner, Streak } from './ui';

type Mode = 'scored' | 'practice' | 'tutorial';

type Phase =
  | { k: 'loading' }
  | { k: 'error'; message: string }
  | { k: 'locked' }
  | { k: 'tutorial' }
  | { k: 'tutorialDone' }
  | { k: 'play'; mode: Mode; restore?: Direction[] }
  | { k: 'drive'; mode: Mode; run: RunState }
  | { k: 'result' }
  | { k: 'practiceDone'; run: RunState };

const tutorialHint = (s: RunState): Hint => {
  const p = TUTORIAL_PUZZLE.passengers[0];
  if (!p) return null;
  const st = s.passengers[0];
  if (st === 'delivered') return { cell: null, text: TUTORIAL_HINTS.go };
  if (st === 'riding') return { cell: p.dropoff, text: TUTORIAL_HINTS.dropoff };
  if (s.moves.length === 0)
    return { cell: TUTORIAL_PUZZLE.depot, text: TUTORIAL_HINTS.drag };
  return { cell: p.pickup, text: TUTORIAL_HINTS.pickup };
};

const Header = ({
  today,
  badge,
}: {
  today: TodayResponse | null;
  badge?: string | undefined;
}) => (
  <header className="rr-header">
    <span className="rr-logo">Rickshaw Run</span>
    {today && (
      <span className="rr-header__meta">
        #{today.gridNo} · {today.weekday.slice(0, 3)}{' '}
        {prettyDate(today.date).replace(/ \d{4}$/, '')}
      </span>
    )}
    {badge && <span className="rr-badge">{badge}</span>}
  </header>
);

export const App = () => {
  const [today, setToday] = useState<TodayResponse | null>(null);
  const [phase, setPhase] = useState<Phase>({ k: 'loading' });
  const [result, setResult] = useState<RunResult | null>(null);
  const [results, setResults] = useState<ResultsResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastScored, setLastScored] = useState<RunState | null>(null);
  const driveDone = useRef(false);

  const submit = useCallback(async (date: string, moves: Direction[]) => {
    setSaving(true);
    setSaveError(null);
    pending.save(date, moves);
    const r = await api.submit({ date, moves });
    setSaving(false);
    if (r.ok) {
      pending.clear(date);
      setResult(r.data.result);
      setResults(r.data.results);
      setToday((t) =>
        t
          ? {
              ...t,
              players: r.data.results.players,
              user: {
                ...t.user,
                result: r.data.result,
                streak: r.data.result.streak,
              },
            }
          : t
      );
      return;
    }
    if (
      r.error.code === 'invalid-route' ||
      r.error.code === 'not-today' ||
      r.error.code === 'bad-request'
    ) {
      pending.clear(date);
    }
    setSaveError(r.error.message);
  }, []);

  const apply = useCallback(
    async (r: Result<TodayResponse>) => {
      if (!r.ok) {
        setPhase({ k: 'error', message: r.error.message });
        return;
      }
      const t = r.data;
      setToday(t);
      const { user } = t;
      if (user.result) {
        setResult(user.result);
        setPhase({ k: 'result' });
        const res = await api.results(t.date);
        if (res.ok) setResults(res.data);
        return;
      }
      if (!user.loggedIn) {
        setPhase({ k: 'locked' });
        return;
      }
      const saved = t.isToday ? pending.load(t.date) : null;
      if (saved) {
        const rp = replay(
          t.puzzle,
          saved.filter((m): m is Direction => /^[UDLR]$/.test(m))
        );
        if (rp.ok) {
          setLastScored(rp.state);
          setPhase({ k: 'result' });
          void submit(t.date, rp.state.moves);
          return;
        }
      }
      const onboarded = user.onboarded || local.get('onboarded') === '1';
      setPhase(
        onboarded
          ? { k: 'play', mode: t.isToday ? 'scored' : 'practice' }
          : { k: 'tutorial' }
      );
    },
    [submit]
  );

  const load = useCallback(() => {
    setPhase({ k: 'loading' });
    void api.today().then(apply);
  }, [apply]);

  useEffect(() => {
    void api.today().then(apply);
  }, [apply]);

  const finishTutorial = useCallback(() => {
    local.set('onboarded', '1');
    void api.onboarded();
  }, []);

  if (phase.k === 'loading')
    return (
      <div className="rr-screen">
        <Header today={null} />
        <Spinner label="Loading today’s city…" />
      </div>
    );
  if (phase.k === 'error' || !today)
    return (
      <div className="rr-screen">
        <Header today={null} />
        <ErrorCard
          message={
            phase.k === 'error' ? phase.message : 'Something went wrong.'
          }
          onRetry={load}
        />
      </div>
    );

  const { puzzle } = today;
  const scoredMode: Mode =
    today.isToday && !today.user.result ? 'scored' : 'practice';

  switch (phase.k) {
    case 'locked':
      return (
        <div className="rr-screen">
          <Header today={today} />
          <p className="rr-status">
            Log in to drive today’s grid. Everyone gets the same city.
          </p>
          <div className="rr-board-wrap">
            <Board
              puzzle={puzzle}
              path={[puzzle.depot]}
              passengers={[]}
              pumpUsed={false}
              rickshaw={{
                x: puzzle.depot % puzzle.size,
                y: Math.floor(puzzle.depot / puzzle.size),
                facing: 'right',
              }}
              label="Today’s city grid"
            />
          </div>
          <div className="rr-actions">
            <button
              type="button"
              className="rr-btn rr-btn--primary rr-btn--wide"
              onClick={() => showLoginPrompt()}
            >
              Log in to play
            </button>
          </div>
        </div>
      );

    case 'tutorial':
      return (
        <PlayView
          key="tutorial"
          puzzle={TUTORIAL_PUZZLE}
          header={
            <header className="rr-header">
              <span className="rr-logo">How to drive</span>
              <button
                type="button"
                className="rr-link"
                onClick={() => {
                  finishTutorial();
                  setPhase({ k: 'play', mode: scoredMode });
                }}
              >
                Skip
              </button>
            </header>
          }
          intro={TUTORIAL_HINTS.drag}
          goLabel="Go!"
          confirmIncomplete={false}
          hint={tutorialHint}
          onGo={(run) => setPhase({ k: 'drive', mode: 'tutorial', run })}
        />
      );

    case 'tutorialDone':
      return (
        <div className="rr-screen">
          <Header today={today} />
          <div className="rr-card rr-card--hero">
            <h1 className="rr-display">You’re ready!</h1>
            <p>
              Today’s city has{' '}
              <strong>{puzzle.passengers.length} passengers</strong> and room
              for <strong>2 at a time</strong>. You get one scored run.
            </p>
            <button
              type="button"
              className="rr-btn rr-btn--primary rr-btn--wide"
              autoFocus
              onClick={() => setPhase({ k: 'play', mode: scoredMode })}
            >
              {scoredMode === 'scored'
                ? 'Drive today’s grid'
                : 'Practice this grid'}
            </button>
          </div>
        </div>
      );

    case 'play': {
      const scored = phase.mode === 'scored';
      return (
        <PlayView
          key={`play-${phase.mode}`}
          puzzle={puzzle}
          header={
            <Header today={today} badge={scored ? undefined : 'Practice'} />
          }
          intro={
            scored
              ? `Drag from START. Deliver all ${puzzle.passengers.length}, max 2 aboard.`
              : today.isToday
                ? 'Practice run: not scored'
                : 'This grid has closed. Practice run: not scored'
          }
          goLabel={scored ? 'Go!' : 'Drive'}
          confirmIncomplete={scored}
          initialMoves={phase.restore}
          onGo={(run) => {
            driveDone.current = false;
            if (scored) {
              setLastScored(run);
              void submit(today.date, run.moves);
            }
            setPhase({ k: 'drive', mode: phase.mode, run });
          }}
          footer={
            scored && today.user.streak > 0 ? (
              <p className="rr-foot">
                <Streak n={today.user.streak} /> Keep your streak alive
              </p>
            ) : undefined
          }
        />
      );
    }

    case 'drive': {
      const p = phase.mode === 'tutorial' ? TUTORIAL_PUZZLE : puzzle;
      return (
        <DriveView
          key="drive"
          puzzle={p}
          run={phase.run}
          header={<Header today={phase.mode === 'tutorial' ? null : today} />}
          onDone={() => {
            if (driveDone.current) return;
            driveDone.current = true;
            if (phase.mode === 'tutorial') {
              finishTutorial();
              setPhase({ k: 'tutorialDone' });
            } else if (phase.mode === 'scored') setPhase({ k: 'result' });
            else setPhase({ k: 'practiceDone', run: phase.run });
          }}
        />
      );
    }

    case 'practiceDone': {
      const s = scoreRun(phase.run);
      return (
        <div className="rr-screen">
          <Header today={today} badge="Practice" />
          <div className="rr-card rr-card--hero">
            <p className="rr-eyebrow">Practice score</p>
            <p className="rr-score__big">{s.score}</p>
            <p>
              {s.deliveries}/{s.total} delivered · {s.fuelLeft} fuel left
              {result ? ` · your scored run: ${result.score}` : ''}
            </p>
            <div className="rr-row">
              <button
                type="button"
                className="rr-btn rr-btn--ghost"
                onClick={() => setPhase({ k: 'play', mode: 'practice' })}
              >
                Practice again
              </button>
              {result ? (
                <button
                  type="button"
                  className="rr-btn rr-btn--primary"
                  onClick={() => setPhase({ k: 'result' })}
                >
                  Back to results
                </button>
              ) : (
                today.isToday && (
                  <button
                    type="button"
                    className="rr-btn rr-btn--primary"
                    onClick={() => setPhase({ k: 'play', mode: scoredMode })}
                  >
                    Scored run
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      );
    }

    case 'result': {
      const run = lastScored;
      const fromRun = run ? scoreRun(run) : null;
      const localScore = {
        score: result?.score ?? fromRun?.score ?? 0,
        deliveries: result?.deliveries ?? fromRun?.deliveries ?? 0,
        total: result?.total ?? puzzle.passengers.length,
        fuelLeft: result?.fuelLeft ?? fromRun?.fuelLeft ?? 0,
        moves: result?.moves ?? run?.moves ?? [],
      };
      return (
        <ResultView
          puzzle={puzzle}
          header={<Header today={today} />}
          local={localScore}
          result={result}
          results={results}
          saving={saving}
          error={saveError}
          onRetry={() => {
            if (run) void submit(today.date, run.moves);
          }}
          onPractice={() => setPhase({ k: 'play', mode: 'practice' })}
          onShare={async () => {
            const r = await api.share(today.date);
            if (r.ok) {
              setResult((cur) => (cur ? { ...cur, shared: true } : cur));
              showToast('Posted to the comments');
              return true;
            }
            showToast(r.error.message);
            return false;
          }}
        />
      );
    }
  }
};

createRoot(document.getElementById('root') ?? document.body).render(
  <StrictMode>
    <App />
  </StrictMode>
);
