import { describe, expect, it } from 'vitest';
import {
  addDays,
  difficultyFor,
  generatePuzzle,
  gridNumber,
  isDateKey,
  replay,
  scoreOf,
  scoreRun,
  shareText,
  solve,
  TUTORIAL_PUZZLE,
  tripStrip,
} from './index';
import type { Direction, Puzzle } from './index';

const isDir = (c: string): c is Direction => /^[UDLR]$/.test(c);
const moves = (s: string): Direction[] => s.split('').filter(isDir);

/**
 * 5×1 corridor:  D  A  B  a  b   (A/B pickups, a/b their drop-offs)
 * indices         0  1  2  3  4
 */
const corridor = (capacity: number, fuel = 20): Puzzle => ({
  size: 5,
  buildings: [
    5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24,
  ],
  depot: 0,
  passengers: [
    { id: 0, pickup: 1, dropoff: 3, shape: 'circle', color: 'blue' },
    { id: 1, pickup: 2, dropoff: 4, shape: 'square', color: 'green' },
  ],
  pump: null,
  fuel,
  capacity,
  difficulty: 'easy',
  date: '2026-11-23',
});

describe('move validation', () => {
  it('rejects moving off the grid', () => {
    const r = replay(TUTORIAL_PUZZLE, moves('U'));
    expect(r).toEqual({ ok: false, index: 0, reason: 'edge' });
  });

  it('rejects driving into a building', () => {
    const r = replay(TUTORIAL_PUZZLE, moves('D'));
    expect(r).toMatchObject({ ok: false, index: 0, reason: 'building' });
  });

  it('allows revisiting cells and still charges fuel', () => {
    const r = replay(TUTORIAL_PUZZLE, moves('RLRL'));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.fuel).toBe(TUTORIAL_PUZZLE.fuel - 4);
      expect(r.state.path).toEqual([0, 1, 0, 1, 0]);
    }
  });

  it('solves the tutorial in a straight line', () => {
    const r = replay(TUTORIAL_PUZZLE, moves('RRRDDD'));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.passengers).toEqual(['delivered']);
      expect(scoreRun(r.state).score).toBe(100 + 6 * 5 + 50);
    }
  });
});

describe('fuel', () => {
  it('stops when fuel runs out', () => {
    const r = replay(corridor(2, 2), moves('RRR'));
    expect(r).toMatchObject({ ok: false, index: 2, reason: 'no-fuel' });
  });

  it('pump adds fuel exactly once', () => {
    const p: Puzzle = { ...corridor(2, 3), pump: { cell: 1, amount: 4 } };
    const r = replay(p, moves('RLRL'));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.fuel).toBe(3 - 4 + 4);
      expect(r.state.events.filter((e) => e.kind === 'pump')).toHaveLength(1);
    }
  });
});

describe('capacity', () => {
  it('carries two at once when capacity is 2', () => {
    const r = replay(corridor(2), moves('RRRR'));
    expect(r.ok && r.state.passengers).toEqual(['delivered', 'delivered']);
  });

  it('leaves a passenger waiting when the rickshaw is full', () => {
    const r = replay(corridor(1), moves('RRRR'));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.passengers).toEqual(['delivered', 'waiting']);
      expect(r.state.events.some((e) => e.kind === 'full')).toBe(true);
    }
  });

  it('drops off before picking up on the same cell', () => {
    const p: Puzzle = {
      ...corridor(1),
      passengers: [
        { id: 0, pickup: 1, dropoff: 2, shape: 'circle', color: 'blue' },
        { id: 1, pickup: 2, dropoff: 3, shape: 'square', color: 'green' },
      ],
    };
    const r = replay(p, moves('RRR'));
    expect(r.ok && r.state.passengers).toEqual(['delivered', 'delivered']);
  });
});

describe('scoring', () => {
  it('scores deliveries, fuel and the full-house bonus', () => {
    expect(scoreOf(['delivered', 'waiting'], 7).score).toBe(100 + 35);
    expect(scoreOf(['delivered', 'delivered'], 7).score).toBe(200 + 35 + 50);
    expect(scoreOf(['riding', 'waiting'], 0).score).toBe(0);
  });
});

describe('solver', () => {
  it('finds the optimal corridor route', () => {
    const s = solve(corridor(2));
    expect(s.par).toBe(200 + 16 * 5 + 50);
    expect(s.moves.join('')).toBe('RRRR');
    expect(s.minStepsAllDelivered).toBe(4);
  });

  it('accounts for capacity 1 (must shuttle)', () => {
    const s = solve(corridor(1));
    // R(pick A) R R(drop A) L(pick B) R R(drop B) = 6 moves
    expect(s.minStepsAllDelivered).toBe(6);
    expect(s.par).toBe(200 + 14 * 5 + 50);
  });

  it('settles for fewer deliveries when fuel is short', () => {
    const s = solve(corridor(1, 3));
    expect(s.deliveries).toBe(1);
    expect(s.par).toBe(100 + 0 * 5);
  });

  it('par route replays to exactly par', () => {
    const g = generatePuzzle('2026-11-27');
    const r = replay(g.puzzle, g.solution.moves);
    expect(r.ok).toBe(true);
    if (r.ok) expect(scoreRun(r.state).score).toBe(g.solution.par);
  });

  it('agrees with brute force on the tutorial', () => {
    const s = solve(TUTORIAL_PUZZLE);
    expect(s.par).toBe(180);
  });
});

describe('dates', () => {
  it('validates date keys', () => {
    expect(isDateKey('2026-11-26')).toBe(true);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('26-11-2026')).toBe(false);
    expect(isDateKey(20261126)).toBe(false);
  });

  it('numbers grids from the epoch', () => {
    expect(gridNumber('2026-11-23')).toBe(1);
    expect(gridNumber('2026-12-08')).toBe(16);
  });

  it('follows the weekly difficulty curve', () => {
    expect(difficultyFor('2026-11-23')).toBe('easy'); // Mon
    expect(difficultyFor('2026-11-24')).toBe('easy'); // Tue
    expect(difficultyFor('2026-11-25')).toBe('medium'); // Wed
    expect(difficultyFor('2026-11-26')).toBe('medium'); // Thu
    expect(difficultyFor('2026-11-27')).toBe('hard'); // Fri
    expect(difficultyFor('2026-11-29')).toBe('hard'); // Sun
  });
});

describe('generator', () => {
  it('is deterministic for a date', () => {
    expect(generatePuzzle('2026-12-01').puzzle).toEqual(
      generatePuzzle('2026-12-01').puzzle
    );
  });

  it('differs between dates', () => {
    expect(generatePuzzle('2026-12-01').puzzle).not.toEqual(
      generatePuzzle('2026-12-02').puzzle
    );
  });

  it('produces solvable, well-formed puzzles for 365 days', () => {
    const counts = { easy: 0, medium: 0, hard: 0 };
    for (let i = 0; i < 365; i++) {
      const date = addDays('2026-11-23', i);
      const { puzzle, solution } = generatePuzzle(date);
      counts[puzzle.difficulty]++;
      const expected = { easy: 2, medium: 3, hard: 4 }[puzzle.difficulty];
      expect(puzzle.passengers).toHaveLength(expected);
      expect(solution.deliveries).toBe(expected);
      expect(puzzle.buildings).not.toContain(puzzle.depot);
      const r = replay(puzzle, solution.moves);
      expect(r.ok && scoreRun(r.state).allDelivered).toBe(true);
      if (puzzle.difficulty === 'hard') {
        expect(puzzle.pump).not.toBeNull();
        const noPump = solve(puzzle, { ignorePump: true });
        expect(noPump.minStepsAllDelivered).toBeNull();
      }
    }
    expect(counts.easy).toBeGreaterThan(90);
    expect(counts.hard).toBeGreaterThan(140);
  }, 120_000);
});

describe('share', () => {
  it('builds a spoiler-free strip without coordinates', () => {
    const r = replay(TUTORIAL_PUZZLE, moves('RRRDDD'));
    if (!r.ok) throw new Error('replay failed');
    expect(tripStrip(TUTORIAL_PUZZLE, r.state.events)).toBe('🔵⬆️ 🔵🏁');
    const text = shareText({
      puzzle: { ...TUTORIAL_PUZZLE, date: '2026-11-26' },
      events: r.state.events,
      score: 180,
      par: 180,
      deliveries: 1,
      total: 1,
      fuelLeft: 6,
      streak: 3,
    });
    expect(text).toContain('Rickshaw Run #4');
    expect(text).toContain('🔥 3-day streak');
    expect(text).not.toMatch(/[RLUD]{3,}/);
  });
});
