import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { PassengerState, Puzzle } from '../shared/engine';
import { C, FlameIcon, FuelIcon, ShapeIcon } from './art';

export const Hud = ({
  puzzle,
  fuel,
  passengers,
}: {
  puzzle: Puzzle;
  fuel: number;
  passengers: readonly PassengerState[];
}) => {
  const riding = puzzle.passengers.filter((p) => passengers[p.id] === 'riding');
  const delivered = passengers.filter((s) => s === 'delivered').length;
  const seats = Array.from(
    { length: puzzle.capacity },
    (_, i) => riding[i] ?? null
  );
  const low = fuel <= 3;
  return (
    <div className="rr-hud" role="group" aria-label="Trip status">
      <div
        className={`rr-hud__cell${low ? ' rr-hud__cell--low' : ''}`}
        aria-label={`${fuel} fuel left`}
      >
        <FuelIcon />
        <span className="rr-hud__num">{fuel}</span>
        <span className="rr-hud__lbl">fuel</span>
      </div>
      <div
        className="rr-hud__cell"
        aria-label={`Seats: ${riding.length} of ${puzzle.capacity} taken`}
      >
        <span className="rr-seats">
          {seats.map((p, i) =>
            p ? (
              <span key={i} className="rr-seat rr-seat--full">
                <ShapeIcon shape={p.shape} color={p.color} size={20} />
              </span>
            ) : (
              <span key={i} className="rr-seat" />
            )
          )}
        </span>
        <span className="rr-hud__lbl">seats</span>
      </div>
      <div
        className="rr-hud__cell"
        aria-label={`${delivered} of ${puzzle.passengers.length} delivered`}
      >
        <span className="rr-riders">
          {puzzle.passengers.map((p) => (
            <span
              key={p.id}
              className={`rr-rider rr-rider--${passengers[p.id] ?? 'waiting'}`}
            >
              <ShapeIcon
                shape={p.shape}
                color={p.color}
                size={18}
                hollow={passengers[p.id] !== 'delivered'}
              />
            </span>
          ))}
        </span>
        <span className="rr-hud__lbl">
          {delivered}/{puzzle.passengers.length} delivered
        </span>
      </div>
    </div>
  );
};

export const Streak = ({ n }: { n: number }) => (
  <span className="rr-chip" aria-label={`${n}-day streak`}>
    <FlameIcon /> {n}
  </span>
);

export const Spinner = ({ label }: { label: string }) => (
  <div className="rr-center" role="status" aria-live="polite">
    <svg
      width={64}
      height={64}
      viewBox="-40 -40 80 80"
      className="rr-spinner"
      aria-hidden="true"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <ellipse
          key={i}
          cx={0}
          cy={-20}
          rx={8}
          ry={15}
          fill={i % 2 ? C.marigold : C.red}
          stroke={C.navy}
          strokeWidth={3}
          transform={`rotate(${i * 45})`}
        />
      ))}
      <circle r={11} fill={C.green} stroke={C.navy} strokeWidth={3} />
    </svg>
    <p>{label}</p>
  </div>
);

export const ErrorCard = ({
  message,
  onRetry,
  retryLabel = 'Try again',
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) => (
  <div className="rr-card rr-card--error" role="alert">
    <p>{message}</p>
    {onRetry && (
      <button
        type="button"
        className="rr-btn rr-btn--primary"
        onClick={onRetry}
      >
        {retryLabel}
      </button>
    )}
  </div>
);

/** Accessible modal sheet: focus moves in, Escape closes, focus returns. */
export const Sheet = ({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector<HTMLElement>('button, [tabindex]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (prev instanceof HTMLElement) prev.focus();
    };
  }, [onClose]);
  return (
    <div className="rr-scrim" onClick={onClose}>
      <div
        ref={ref}
        className="rr-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="rr-sheet__title">{title}</h2>
        {children}
      </div>
    </div>
  );
};
