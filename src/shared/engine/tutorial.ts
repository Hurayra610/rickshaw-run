import type { Puzzle } from './types';

/**
 * 4×4 onboarding grid. One passenger, straight lines, generous fuel.
 *
 *   D . . P      D = depot, P = blue circle pickup
 *   # # . .      X = blue circle drop-off, # = building
 *   . # . .
 *   . # . X
 */
export const TUTORIAL_PUZZLE: Puzzle = {
  size: 4,
  buildings: [4, 5, 9, 13],
  depot: 0,
  passengers: [
    { id: 0, pickup: 3, dropoff: 15, shape: 'circle', color: 'blue' },
  ],
  pump: null,
  fuel: 12,
  capacity: 2,
  difficulty: 'easy',
  date: 'tutorial',
};

export type TutorialStep = 'drag' | 'pickup' | 'dropoff' | 'go';

export const TUTORIAL_HINTS: Record<TutorialStep, string> = {
  drag: 'Drag the rickshaw to start your route',
  pickup: 'Pick up the blue circle',
  dropoff: 'Drop them at the blue circle flag',
  go: 'Delivered! Tap Go to drive it',
};
