import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { replay } from '../shared/engine';
import type { Puzzle, RunState } from '../shared/engine';
import { Board } from './Board';
import { useDrive } from './hooks';
import { Hud } from './ui';

/** Plays back the drawn route. Tap anywhere (or press a key) to skip. */
export const DriveView = ({
  puzzle,
  run,
  header,
  onDone,
}: {
  puzzle: Puzzle;
  run: RunState;
  header: ReactNode;
  onDone: () => void;
}) => {
  const { pose, reached, skip } = useDrive(puzzle.size, run.path, onDone);
  const shown = useMemo(() => {
    const r = replay(puzzle, run.moves.slice(0, reached));
    return r.ok ? r.state : run;
  }, [puzzle, reached, run]);

  return (
    <div
      className="rr-screen"
      onPointerDown={skip}
      onKeyDown={skip}
      role="presentation"
    >
      {header}
      <p className="rr-status" aria-live="polite">
        Driving…
      </p>
      <div className="rr-board-wrap">
        <Board
          puzzle={puzzle}
          path={run.path.slice(0, reached + 1)}
          passengers={shown.passengers}
          pumpUsed={shown.pumpUsed}
          rickshaw={pose}
          label="Your rickshaw driving the route"
        />
      </div>
      <Hud puzzle={puzzle} fuel={shown.fuel} passengers={shown.passengers} />
      <div className="rr-actions">
        <button
          type="button"
          className="rr-btn rr-btn--ghost rr-btn--wide"
          onClick={skip}
          autoFocus
        >
          Skip
        </button>
      </div>
    </div>
  );
};
