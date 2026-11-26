import type { PassengerState, RunState, ScoreBreakdown } from './types';

export const POINTS_PER_DELIVERY = 100;
export const POINTS_PER_FUEL = 5;
export const FULL_HOUSE_BONUS = 50;

export const scoreOf = (
  passengers: readonly PassengerState[],
  fuelLeft: number
): ScoreBreakdown => {
  const deliveries = passengers.filter((p) => p === 'delivered').length;
  const total = passengers.length;
  const allDelivered = total > 0 && deliveries === total;
  return {
    deliveries,
    total,
    fuelLeft,
    allDelivered,
    score:
      deliveries * POINTS_PER_DELIVERY +
      fuelLeft * POINTS_PER_FUEL +
      (allDelivered ? FULL_HOUSE_BONUS : 0),
  };
};

export const scoreRun = (state: RunState): ScoreBreakdown =>
  scoreOf(state.passengers, state.fuel);
