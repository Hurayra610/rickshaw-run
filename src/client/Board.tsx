import { useCallback, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { PassengerState, Puzzle } from '../shared/engine';
import {
  BorderBand,
  BuildingTile,
  C,
  DepotTile,
  DropoffMark,
  PickupMark,
  PumpMark,
  Rickshaw,
} from './art';

export const CELL = 100;
export const PAD = 30;

export type Overlay = {
  id: string;
  cells: number[];
  color: string;
  dashed?: boolean;
};

export type RickshawPose = { x: number; y: number; facing: 'left' | 'right' };

type Props = {
  puzzle: Puzzle;
  path: readonly number[];
  passengers: readonly PassengerState[];
  pumpUsed: boolean;
  rickshaw: RickshawPose | null;
  heat?: readonly number[] | null;
  overlays?: readonly Overlay[];
  /** Pulsing hint ring on this cell. */
  hint?: number | null;
  /** Hide the player's own route line (e.g. while showing other overlays only). */
  hideRoute?: boolean;
  shake?: boolean;
  label: string;
  onCellDown?: (cell: number) => void;
  onCellEnter?: (cell: number) => void;
  onRelease?: () => void;
  children?: ReactNode;
};

const center = (size: number, cell: number) => ({
  x: PAD + (cell % size) * CELL + CELL / 2,
  y: PAD + Math.floor(cell / size) * CELL + CELL / 2,
});

const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
const mix = (from: string, to: string, t: number) => {
  const f = [1, 3, 5].map((i) => parseInt(from.slice(i, i + 2), 16));
  const g = [1, 3, 5].map((i) => parseInt(to.slice(i, i + 2), 16));
  return `rgb(${f.map((v, i) => lerp(v, g[i] ?? v, t)).join(',')})`;
};

/** cream → orange → red. */
export const heatColor = (t: number): string =>
  t <= 0.5
    ? mix(C.cream, C.orange, t * 2)
    : mix(C.orange, C.red, (t - 0.5) * 2);

const routePoints = (size: number, cells: readonly number[]) =>
  cells
    .map((c) => {
      const p = center(size, c);
      return `${p.x},${p.y}`;
    })
    .join(' ');

export const Board = ({
  puzzle,
  path,
  passengers,
  pumpUsed,
  rickshaw,
  heat,
  overlays = [],
  hint,
  hideRoute,
  shake,
  label,
  onCellDown,
  onCellEnter,
  onRelease,
  children,
}: Props) => {
  const { size } = puzzle;
  const full = size * CELL + PAD * 2;
  const svgRef = useRef<SVGSVGElement>(null);
  const lastCell = useRef<number | null>(null);
  const buildings = new Set(puzzle.buildings);
  const interactive = Boolean(onCellDown);
  const maxHeat = heat ? Math.max(1, ...heat) : 1;

  const cellAt = useCallback(
    (clientX: number, clientY: number): number | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const r = svg.getBoundingClientRect();
      const scale = full / r.width;
      const x = Math.floor(((clientX - r.left) * scale - PAD) / CELL);
      const y = Math.floor(((clientY - r.top) * scale - PAD) / CELL);
      if (x < 0 || y < 0 || x >= size || y >= size) return null;
      return y * size + x;
    },
    [full, size]
  );

  const down = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!onCellDown) return;
    const cell = cellAt(e.clientX, e.clientY);
    if (cell === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastCell.current = cell;
    onCellDown(cell);
  };
  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!onCellEnter || lastCell.current === null) return;
    const cell = cellAt(e.clientX, e.clientY);
    if (cell === null || cell === lastCell.current) return;
    lastCell.current = cell;
    onCellEnter(cell);
  };
  const up = () => {
    lastCell.current = null;
    onRelease?.();
  };

  const tiles: ReactNode[] = [];
  for (let cell = 0; cell < size * size; cell++) {
    const x = PAD + (cell % size) * CELL;
    const y = PAD + Math.floor(cell / size) * CELL;
    const isBuilding = buildings.has(cell);
    const t = heat && !isBuilding ? ((heat[cell] ?? 0) / maxHeat) * 0.85 : 0;
    tiles.push(
      <g key={cell} transform={`translate(${x} ${y})`}>
        {isBuilding ? (
          <>
            <rect width={CELL} height={CELL} fill={C.navy} />
            <BuildingTile cell={cell} />
          </>
        ) : (
          <>
            <rect
              width={CELL}
              height={CELL}
              fill={
                heat
                  ? heatColor(t)
                  : (cell + Math.floor(cell / size)) % 2
                    ? C.sand
                    : C.cream
              }
              stroke={C.line}
              strokeWidth={1.5}
            />
            {heat && (heat[cell] ?? 0) > 0 && (
              <text
                x={88}
                y={20}
                textAnchor="end"
                fontFamily="Poppins, sans-serif"
                fontWeight={700}
                fontSize={15}
                fill={t > 0.5 ? C.cream : C.navy}
                opacity={0.85}
              >
                {heat[cell]}
              </text>
            )}
          </>
        )}
        {cell === puzzle.depot && (
          <DepotTile
            showLabel={
              !rickshaw ||
              Math.round(rickshaw.x) + Math.round(rickshaw.y) * size !== cell
            }
          />
        )}
      </g>
    );
  }

  const marks: ReactNode[] = [];
  if (puzzle.pump) {
    const p = center(size, puzzle.pump.cell);
    marks.push(
      <g key="pump" transform={`translate(${p.x} ${p.y - 8})`}>
        <PumpMark amount={puzzle.pump.amount} used={pumpUsed} />
      </g>
    );
  }
  for (const pa of puzzle.passengers) {
    const st = passengers[pa.id] ?? 'waiting';
    const d = center(size, pa.dropoff);
    const pk = center(size, pa.pickup);
    marks.push(
      <g key={`d${pa.id}`} transform={`translate(${d.x} ${d.y})`}>
        <DropoffMark
          shape={pa.shape}
          color={pa.color}
          state={
            st === 'delivered' ? 'done' : st === 'riding' ? 'active' : 'idle'
          }
        />
      </g>,
      <g key={`p${pa.id}`} transform={`translate(${pk.x} ${pk.y})`}>
        <PickupMark
          shape={pa.shape}
          color={pa.color}
          faded={st !== 'waiting'}
        />
      </g>
    );
  }

  const start = center(size, puzzle.depot);

  return (
    <svg
      ref={svgRef}
      className={`rr-board${shake ? ' rr-shake' : ''}${interactive ? ' rr-board--live' : ''}`}
      viewBox={`0 0 ${full} ${full}`}
      role="img"
      aria-label={label}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <BorderBand w={full} h={full} pad={PAD} />
      {tiles}
      {overlays.map((o) => (
        <g key={o.id}>
          <polyline
            points={routePoints(size, [puzzle.depot, ...o.cells])}
            fill="none"
            stroke={C.navy}
            strokeWidth={30}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={routePoints(size, [puzzle.depot, ...o.cells])}
            fill="none"
            stroke={o.color}
            strokeWidth={18}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={o.dashed ? '2 22' : undefined}
          />
        </g>
      ))}
      {!hideRoute && path.length > 1 && (
        <g>
          <polyline
            points={routePoints(size, path)}
            fill="none"
            stroke={C.navy}
            strokeWidth={32}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={routePoints(size, path)}
            fill="none"
            stroke={C.pink}
            strokeWidth={19}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={routePoints(size, path)}
            fill="none"
            stroke={C.cream}
            strokeWidth={3}
            strokeDasharray="1 16"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.8}
          />
        </g>
      )}
      <circle cx={start.x} cy={start.y + 4} r={9} fill={C.navy} />
      {marks}
      {hint !== null && hint !== undefined && (
        <g
          transform={`translate(${center(size, hint).x} ${center(size, hint).y})`}
        >
          <circle
            r={46}
            fill="none"
            stroke={C.pink}
            strokeWidth={7}
            className="rr-pulse"
          />
        </g>
      )}
      {rickshaw && (
        <g
          transform={`translate(${PAD + rickshaw.x * CELL + CELL / 2} ${PAD + rickshaw.y * CELL + CELL / 2 - 6}) scale(0.82)`}
        >
          <Rickshaw facing={rickshaw.facing} />
        </g>
      )}
      {children}
    </svg>
  );
};

export const cellToXY = (size: number, cell: number) => ({
  x: cell % size,
  y: Math.floor(cell / size),
});
