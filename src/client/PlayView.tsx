import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Direction, Puzzle, RunEvent, RunState } from '../shared/engine';
import { PASSENGER_NAME } from './art';
import { Board } from './Board';
import { facingFor, useRoute } from './hooks';
import type { Feedback } from './hooks';
import { Hud } from './ui';

export type Hint = { cell: number | null; text: string } | null;

type Props = {
  puzzle: Puzzle;
  header: ReactNode;
  intro: string;
  goLabel: string;
  /** Ask before driving with undelivered passengers (scored runs). */
  confirmIncomplete: boolean;
  hint?: (s: RunState) => Hint;
  onGo: (s: RunState) => void;
  footer?: ReactNode;
  /** Restore a route (e.g. returning from a failed submit). */
  initialMoves?: readonly Direction[] | undefined;
};

const KEY_DIR: Record<string, Direction> = {
  ArrowUp: 'U',
  ArrowDown: 'D',
  ArrowLeft: 'L',
  ArrowRight: 'R',
  w: 'U',
  s: 'D',
  a: 'L',
  d: 'R',
  W: 'U',
  S: 'D',
  A: 'L',
  D: 'R',
};

const describe = (puzzle: Puzzle, e: RunEvent): string => {
  if (e.kind === 'pump') return `Filled up! +${e.amount} fuel`;
  const p = puzzle.passengers[e.passenger];
  const name = p ? PASSENGER_NAME[p.color] : 'passenger';
  if (e.kind === 'pickup') return `Picked up the ${name}`;
  if (e.kind === 'dropoff') return `Delivered the ${name}! +100`;
  return `Rickshaw’s full: drop someone off before picking up the ${name}`;
};

const blockedText: Record<string, string> = {
  building: 'That’s a building. Roads only!',
  edge: 'End of the map',
  'no-fuel': 'Out of fuel. Undo, or tap Go',
  'too-long': 'That route is too long',
  'not-adjacent': 'Keep the route connected',
};

export const PlayView = ({
  puzzle,
  header,
  intro,
  goLabel,
  confirmIncomplete,
  hint,
  onGo,
  footer,
  initialMoves,
}: Props) => {
  const route = useRoute(puzzle);
  const { state } = route;
  const [status, setStatus] = useState(intro);
  const [shake, setShake] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const dragging = useRef(false);
  const restored = useRef(false);

  useEffect(() => {
    if (restored.current || !initialMoves?.length) return;
    restored.current = true;
    for (const m of initialMoves) route.move(m);
  }, [initialMoves, route]);

  const react = useCallback(
    (fs: readonly Feedback[]) => {
      const last = fs[fs.length - 1];
      if (!last) return;
      setConfirming(false);
      if (last.kind === 'blocked') {
        setStatus(blockedText[last.reason] ?? 'Can’t go there');
        if (last.reason !== 'not-adjacent') {
          setShake(true);
          window.setTimeout(() => setShake(false), 320);
        }
        return;
      }
      const events = fs.flatMap((f) => (f.kind === 'moved' ? f.events : []));
      const e = events[events.length - 1];
      if (e) {
        setStatus(describe(puzzle, e));
        if (e.kind !== 'full') navigator.vibrate?.(12);
      } else if (last.kind === 'undo') setStatus('Stepped back');
      else setStatus(intro);
    },
    [intro, puzzle]
  );

  const onCellDown = (cell: number) => {
    if (cell === state.pos) {
      dragging.current = true;
      return;
    }
    const f = route.toward(cell);
    if (f.kind === 'blocked' && f.reason === 'not-adjacent') {
      dragging.current = false;
      setStatus('Start dragging from the rickshaw');
      return;
    }
    dragging.current = f.kind !== 'blocked';
    react([f]);
  };
  const onCellEnter = (cell: number) => {
    if (!dragging.current) return;
    react(route.dragTo(cell));
  };
  const onRelease = () => {
    dragging.current = false;
  };

  const delivered = state.passengers.every((p) => p === 'delivered');

  const go = useCallback(() => {
    if (state.moves.length === 0) {
      setStatus('Draw a route first');
      return;
    }
    if (confirmIncomplete && !delivered && !confirming) {
      setConfirming(true);
      const left = state.passengers.filter((p) => p !== 'delivered').length;
      setStatus(
        `${left} passenger${left === 1 ? '' : 's'} still waiting. Tap again to drive anyway`
      );
      return;
    }
    onGo(state);
  }, [confirmIncomplete, confirming, delivered, onGo, state]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('input, textarea, [role=dialog]')
      )
        return;
      const dir = KEY_DIR[e.key];
      if (dir) {
        e.preventDefault();
        const cur = state;
        const prevCell = cur.path[cur.path.length - 2];
        // Arrow keys follow the same backtrack rule as dragging.
        const target =
          dir === 'U'
            ? cur.pos - puzzle.size
            : dir === 'D'
              ? cur.pos + puzzle.size
              : dir === 'L'
                ? cur.pos - 1
                : cur.pos + 1;
        react([target === prevCell ? route.toward(target) : route.move(dir)]);
      } else if (e.key === 'Backspace' || e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        react([route.undo()]);
      } else if (
        e.key === 'Enter' &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        go();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, puzzle.size, react, route, state]);

  const h = hint?.(state) ?? null;
  const pos = {
    x: state.pos % puzzle.size,
    y: Math.floor(state.pos / puzzle.size),
  };

  return (
    <div className="rr-screen">
      {header}
      <p className="rr-status" aria-live="polite">
        {h?.text ?? status}
      </p>
      <div className="rr-board-wrap">
        <Board
          puzzle={puzzle}
          path={state.path}
          passengers={state.passengers}
          pumpUsed={state.pumpUsed}
          rickshaw={{ ...pos, facing: facingFor(puzzle.size, state.path) }}
          hint={h?.cell ?? null}
          shake={shake}
          label={`City grid, ${puzzle.size} by ${puzzle.size}. Use arrow keys or WASD to drive, Backspace to undo, Enter to go.`}
          onCellDown={onCellDown}
          onCellEnter={onCellEnter}
          onRelease={onRelease}
        />
      </div>
      <Hud puzzle={puzzle} fuel={state.fuel} passengers={state.passengers} />
      <div className="rr-actions">
        <button
          type="button"
          className="rr-btn rr-btn--ghost"
          onClick={() => react([route.undo()])}
          disabled={state.moves.length === 0}
          aria-label="Undo last move"
        >
          Undo
        </button>
        <button
          type="button"
          className="rr-btn rr-btn--ghost"
          onClick={() => {
            route.reset();
            setStatus(intro);
            setConfirming(false);
          }}
          disabled={state.moves.length === 0}
        >
          Clear
        </button>
        <button
          type="button"
          className={`rr-btn rr-btn--primary rr-btn--go${confirming ? ' rr-btn--warn' : ''}`}
          onClick={go}
          disabled={state.moves.length === 0}
        >
          {confirming ? 'Drive anyway' : goLabel}
        </button>
      </div>
      {footer}
    </div>
  );
};
