import { describe, expect, it } from 'vitest';
import { liveStreak, nextStreak } from './streak';
import type { UserProfile } from './streak';
import { parseRoute, parseShare, parseSubmit } from './validate';

const profile = (p: Partial<UserProfile>): UserProfile => ({
  streak: 0,
  best: 0,
  lastDate: null,
  onboarded: false,
  ...p,
});

describe('streaks', () => {
  it('starts at 1', () => {
    expect(nextStreak(profile({}), '2026-11-26')).toEqual({
      streak: 1,
      best: 1,
    });
  });
  it('extends on consecutive days', () => {
    const p = profile({ streak: 4, best: 4, lastDate: '2026-11-25' });
    expect(nextStreak(p, '2026-11-26')).toEqual({ streak: 5, best: 5 });
  });
  it('resets after a missed day but keeps best', () => {
    const p = profile({ streak: 4, best: 9, lastDate: '2026-11-23' });
    expect(nextStreak(p, '2026-11-26')).toEqual({ streak: 1, best: 9 });
  });
  it('shows a broken streak as 0', () => {
    const p = profile({ streak: 4, lastDate: '2026-11-23' });
    expect(liveStreak(p, '2026-11-26')).toBe(0);
    expect(liveStreak({ ...p, lastDate: '2026-11-25' }, '2026-11-26')).toBe(4);
  });
});

describe('input validation', () => {
  it('accepts a well-formed submission', () => {
    expect(parseSubmit({ date: '2026-11-26', moves: ['U', 'R'] })).toEqual({
      date: '2026-11-26',
      moves: ['U', 'R'],
    });
  });
  it.each([
    null,
    'x',
    [],
    { date: '2026-11-26' },
    { date: 'today', moves: [] },
    { date: '2026-11-26', moves: ['X'] },
    { date: '2026-11-26', moves: 'UR' },
    { date: '2026-11-26', moves: Array(401).fill('U') },
    { date: '2026-11-26', moves: [{ dir: 'U' }] },
  ])('rejects %j', (body) => {
    expect(parseSubmit(body)).toBeNull();
  });
  it('validates share requests and stored routes', () => {
    expect(parseShare({ date: '2026-11-26' })).toEqual({ date: '2026-11-26' });
    expect(parseShare({ date: 5 })).toBeNull();
    expect(parseRoute('UDLR')).toEqual(['U', 'D', 'L', 'R']);
    expect(parseRoute('UDX')).toBeNull();
  });
});
