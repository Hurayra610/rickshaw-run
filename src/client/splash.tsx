import './fonts';
import './styles.css';

import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { prettyDate } from '../shared/engine';
import type { TodayResponse } from '../shared/api';
import { api } from './api';
import type { Result } from './api';
import { C, Rickshaw, Rosette } from './art';
import { Board } from './Board';
import { requestExpandedMode } from './platform';
import { ErrorCard, Spinner, Streak } from './ui';

/** Inline feed view: title, date, grid number, players, streak, Play. */
export const Splash = () => {
  const [today, setToday] = useState<TodayResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((r: Result<TodayResponse>) => {
    if (r.ok) setToday(r.data);
    else setError(r.error.message);
  }, []);
  const load = useCallback(() => {
    setError(null);
    void api.today().then(apply);
  }, [apply]);

  useEffect(() => {
    void api.today().then(apply);
  }, [apply]);

  const played = today?.user.result ?? null;

  return (
    <main className="rr-splash">
      <div className="rr-splash__flowers" aria-hidden="true">
        <svg
          viewBox="-50 -50 100 100"
          className="rr-splash__flower rr-splash__flower--l"
        >
          <Rosette petal={C.marigold} core={C.red} />
        </svg>
        <svg
          viewBox="-50 -50 100 100"
          className="rr-splash__flower rr-splash__flower--r"
        >
          <Rosette petal={C.pink} core={C.green} rotate={22} />
        </svg>
      </div>
      <h1 className="rr-title">
        Rickshaw
        <br />
        Run
      </h1>
      {error && <ErrorCard message={error} onRetry={load} />}
      {!today && !error && <Spinner label="Loading…" />}
      {today && (
        <>
          <p className="rr-splash__meta">
            <span className="rr-chip">Grid #{today.gridNo}</span>
            <span>
              {today.weekday} · {prettyDate(today.date)}
            </span>
          </p>
          <div className="rr-splash__preview" aria-hidden="true">
            <Board
              puzzle={today.puzzle}
              path={[today.puzzle.depot]}
              passengers={[]}
              pumpUsed={false}
              rickshaw={null}
              label="Today’s city grid"
            />
            <svg viewBox="-50 -45 100 90" className="rr-splash__rickshaw">
              <Rickshaw />
            </svg>
          </div>
          <p className="rr-splash__stats">
            <span>
              <strong>{today.players}</strong> driver
              {today.players === 1 ? '' : 's'} today
            </span>
            {played && (
              <span>
                · you scored <strong>{played.score}</strong>
              </span>
            )}
            {today.user.streak > 0 && <Streak n={today.user.streak} />}
          </p>
          <button
            type="button"
            className="rr-btn rr-btn--primary rr-btn--play"
            onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          >
            {played
              ? 'See today’s map'
              : today.isToday
                ? 'Play'
                : 'Practice this grid'}
          </button>
        </>
      )}
    </main>
  );
};

createRoot(document.getElementById('root') ?? document.body).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
