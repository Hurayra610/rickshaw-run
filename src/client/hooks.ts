import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  directionBetween,
  initialState,
  msUntilNextGrid,
  step,
} from '../shared/engine';
import type {
  Direction,
  Puzzle,
  RunEvent,
  RunState,
  StepError,
} from '../shared/engine';
import type { RickshawPose } from './Board';

export type Feedback =
  | { kind: 'moved'; events: RunEvent[] }
  | { kind: 'undo' }
  | { kind: 'blocked'; reason: StepError | 'not-adjacent' };

/** Events that make an immediate U-turn meaningful. */
const meaningful = (events: readonly RunEvent[]) =>
  events.some((e) => e.kind !== 'full');

/**
 * Route editing state. Rules:
 * - Moves extend the route from its head.
 * - Moving back onto the previous cell undoes the last step, unless that step
 *   picked someone up, dropped them off or filled up (then it's a real U-turn).
 * - `undo()` always steps back one move.
 */
export const useRoute = (puzzle: Puzzle) => {
  const [history, setHistory] = useState<RunState[]>(() => [
    initialState(puzzle),
  ]);
  const [stepEvents, setStepEvents] = useState<RunEvent[][]>([]);
  const state = history[history.length - 1] ?? initialState(puzzle);

  const historyRef = useRef(history);
  const eventsRef = useRef(stepEvents);

  // Callers key this hook's component by puzzle, so state never outlives a puzzle.

  const undo = useCallback((): Feedback => {
    if (historyRef.current.length <= 1)
      return { kind: 'blocked', reason: 'edge' };
    const h = historyRef.current.slice(0, -1);
    const ev = eventsRef.current.slice(0, -1);
    historyRef.current = h;
    eventsRef.current = ev;
    setHistory(h);
    setStepEvents(ev);
    return { kind: 'undo' };
  }, []);

  const move = useCallback(
    (dir: Direction): Feedback => {
      const h = historyRef.current;
      const cur = h[h.length - 1];
      if (!cur) return { kind: 'blocked', reason: 'edge' };
      const r = step(puzzle, cur, dir);
      if (!r.ok) return { kind: 'blocked', reason: r.reason };
      const nh = [...h, r.state];
      const ne = [...eventsRef.current, r.events];
      historyRef.current = nh;
      eventsRef.current = ne;
      setHistory(nh);
      setStepEvents(ne);
      return { kind: 'moved', events: r.events };
    },
    [puzzle]
  );

  /** Drag/tap onto an adjacent cell: extend, or undo if it backtracks. */
  const toward = useCallback(
    (cell: number): Feedback => {
      const h = historyRef.current;
      const cur = h[h.length - 1];
      if (!cur) return { kind: 'blocked', reason: 'edge' };
      const prev = cur.path[cur.path.length - 2];
      const lastEvents = eventsRef.current[eventsRef.current.length - 1] ?? [];
      if (cell === prev && !meaningful(lastEvents)) return undo();
      const dir = directionBetween(puzzle.size, cur.pos, cell);
      if (!dir) return { kind: 'blocked', reason: 'not-adjacent' };
      return move(dir);
    },
    [move, puzzle.size, undo]
  );

  /** Walk toward a far cell one orthogonal step at a time (fast drags skip cells). */
  const dragTo = useCallback(
    (cell: number): Feedback[] => {
      const out: Feedback[] = [];
      for (let guard = 0; guard < 4; guard++) {
        const cur = historyRef.current[historyRef.current.length - 1];
        if (!cur || cur.pos === cell) break;
        const s = puzzle.size;
        const dx = (cell % s) - (cur.pos % s);
        const dy = Math.floor(cell / s) - Math.floor(cur.pos / s);
        const next =
          Math.abs(dx) >= Math.abs(dy)
            ? cur.pos + Math.sign(dx)
            : cur.pos + Math.sign(dy) * s;
        const f = toward(next);
        out.push(f);
        if (f.kind === 'blocked') break;
      }
      return out;
    },
    [puzzle.size, toward]
  );

  const reset = useCallback(() => {
    const h = [initialState(puzzle)];
    historyRef.current = h;
    eventsRef.current = [];
    setHistory(h);
    setStepEvents([]);
  }, [puzzle]);

  return { state, move, toward, dragTo, undo, reset };
};

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * Animates the rickshaw along `path` in about 2 s (faster for short routes).
 * Returns the current pose and how many cells have been reached.
 */
export const useDrive = (
  size: number,
  path: readonly number[] | null,
  onDone: () => void
) => {
  const [progress, setProgress] = useState(0);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);
  const skipRef = useRef(false);

  useEffect(() => {
    if (!path) return;
    const steps = path.length - 1;
    skipRef.current = false;
    const duration =
      steps <= 0 || prefersReducedMotion()
        ? 0
        : Math.min(2000, Math.max(700, steps * 110));
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t =
        skipRef.current || duration === 0
          ? 1
          : Math.min(1, (now - t0) / duration);
      // ease-in-out so the rickshaw pulls away and brakes
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      setProgress(e * steps);
      if (t < 1) raf = requestAnimationFrame(tick);
      else doneRef.current();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [path]);

  const pose = useMemo((): RickshawPose | null => {
    if (!path || path.length === 0) return null;
    const i = Math.min(Math.floor(progress), path.length - 1);
    const a = path[i] ?? 0;
    const b = path[Math.min(i + 1, path.length - 1)] ?? a;
    const f = progress - i;
    const ax = a % size;
    const ay = Math.floor(a / size);
    const bx = b % size;
    const by = Math.floor(b / size);
    let facing: 'left' | 'right' = 'right';
    for (let j = Math.min(i + 1, path.length - 1); j > 0; j--) {
      const dx = ((path[j] ?? 0) % size) - ((path[j - 1] ?? 0) % size);
      if (dx !== 0) {
        facing = dx < 0 ? 'left' : 'right';
        break;
      }
    }
    return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, facing };
  }, [path, progress, size]);

  const skip = useCallback(() => {
    skipRef.current = true;
  }, []);

  return { pose, reached: Math.floor(progress), skip };
};

/** Facing for a static rickshaw at the end of a route. */
export const facingFor = (
  size: number,
  path: readonly number[]
): 'left' | 'right' => {
  for (let j = path.length - 1; j > 0; j--) {
    const dx = ((path[j] ?? 0) % size) - ((path[j - 1] ?? 0) % size);
    if (dx !== 0) return dx < 0 ? 'left' : 'right';
  }
  return 'right';
};

export const useCountdown = (): string => {
  const [ms, setMs] = useState(() => msUntilNextGrid());
  useEffect(() => {
    const id = setInterval(() => setMs(msUntilNextGrid()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
