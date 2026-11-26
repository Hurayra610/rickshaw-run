import type { PassengerColor, Shape } from '../shared/engine';

/** Palette from the thumbnail. Keep in sync with styles.css tokens. */
export const C = {
  navy: '#14213D',
  navyDeep: '#0D1730',
  red: '#E8124F',
  marigold: '#FFC93C',
  pink: '#FF2E7E',
  green: '#1FBF8F',
  blue: '#2E86FF',
  orange: '#FF6B2C',
  cream: '#FFF3D6',
  sand: '#F3DFB4',
  line: '#E2C893',
} as const;

export const PASSENGER_FILL: Record<PassengerColor, string> = {
  blue: C.blue,
  green: C.green,
  orange: C.orange,
  marigold: C.marigold,
};

export const PASSENGER_NAME: Record<PassengerColor, string> = {
  blue: 'blue circle',
  green: 'green square',
  orange: 'orange triangle',
  marigold: 'yellow diamond',
};

/** Shape outline centred on (0,0), roughly 56 units across. */
export const shapePath = (shape: Shape, r = 26): string => {
  switch (shape) {
    case 'circle':
      return `M ${-r} 0 a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
    case 'square': {
      const s = r * 0.9;
      return `M ${-s} ${-s} H ${s} V ${s} H ${-s} Z`;
    }
    case 'triangle': {
      const h = r * 1.1;
      return `M 0 ${-h} L ${h} ${h * 0.8} L ${-h} ${h * 0.8} Z`;
    }
    case 'diamond': {
      const d = r * 1.15;
      return `M 0 ${-d} L ${d} 0 L 0 ${d} L ${-d} 0 Z`;
    }
  }
};

type Mark = { shape: Shape; color: PassengerColor };

/** A waiting passenger: a solid chunky shape. */
export const PickupMark = ({
  shape,
  color,
  faded,
}: Mark & { faded?: boolean }) => (
  <g opacity={faded ? 0.18 : 1}>
    <path
      d={shapePath(shape, 27)}
      fill={PASSENGER_FILL[color]}
      stroke={C.navy}
      strokeWidth={7}
      strokeLinejoin="round"
    />
    <circle
      cx={0}
      cy={0}
      r={6}
      fill={C.cream}
      stroke={C.navy}
      strokeWidth={3}
    />
  </g>
);

/** A destination: hollow shape inside a dashed target ring. Fills in once delivered. */
export const DropoffMark = ({
  shape,
  color,
  state,
}: Mark & { state: 'idle' | 'active' | 'done' }) => (
  <g>
    <circle
      r={42}
      fill="none"
      stroke={state === 'active' ? PASSENGER_FILL[color] : C.navy}
      strokeWidth={state === 'active' ? 6 : 4}
      strokeDasharray="7 8"
      className={state === 'active' ? 'rr-spin' : undefined}
      opacity={state === 'done' ? 0.35 : 0.8}
    />
    <path
      d={shapePath(shape, 22)}
      fill={state === 'done' ? PASSENGER_FILL[color] : C.cream}
      stroke={PASSENGER_FILL[color]}
      strokeWidth={9}
      strokeLinejoin="round"
    />
    <path
      d={shapePath(shape, 22)}
      fill="none"
      stroke={C.navy}
      strokeWidth={2.5}
      strokeLinejoin="round"
      transform="scale(1.32)"
    />
    {state === 'done' && (
      <path
        d="M -11 1 L -3 9 L 12 -8"
        fill="none"
        stroke={C.navy}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
  </g>
);

const BUILDING_COLORS = [C.red, C.green, C.blue, C.orange] as const;

/** Eight-petal rosette, the signature rickshaw-panel flower. */
export const Rosette = ({
  petal,
  core,
  rotate = 0,
  scale = 1,
}: {
  petal: string;
  core: string;
  rotate?: number;
  scale?: number;
}) => (
  <g transform={`rotate(${rotate}) scale(${scale})`}>
    {Array.from({ length: 8 }, (_, i) => (
      <ellipse
        key={i}
        cx={0}
        cy={-19}
        rx={8.5}
        ry={15}
        fill={petal}
        stroke={C.navy}
        strokeWidth={3}
        transform={`rotate(${i * 45})`}
      />
    ))}
    <circle r={12} fill={core} stroke={C.navy} strokeWidth={3} />
    <circle r={4.5} fill={petal} />
  </g>
);

export const BuildingTile = ({ cell }: { cell: number }) => {
  const bg = BUILDING_COLORS[(cell * 7 + Math.floor(cell / 3)) % 4] ?? C.red;
  const petal = bg === C.orange ? C.cream : C.marigold;
  const core = bg === C.red ? C.green : C.red;
  return (
    <g>
      <rect
        x={6}
        y={6}
        width={88}
        height={88}
        rx={16}
        fill={bg}
        stroke={C.navy}
        strokeWidth={5}
      />
      {/* dotted inner band */}
      <rect
        x={15}
        y={15}
        width={70}
        height={70}
        rx={10}
        fill="none"
        stroke={C.cream}
        strokeWidth={4}
        strokeDasharray="0.1 9"
        strokeLinecap="round"
        opacity={0.9}
      />
      <g transform="translate(50 50)">
        <Rosette
          petal={petal}
          core={core}
          rotate={(cell * 23) % 45}
          scale={0.92}
        />
      </g>
    </g>
  );
};

/** Depot: a striped awning over a marigold stand. */
export const DepotTile = ({ showLabel = true }: { showLabel?: boolean }) => (
  <g>
    <rect
      x={8}
      y={8}
      width={84}
      height={84}
      rx={14}
      fill={C.marigold}
      stroke={C.navy}
      strokeWidth={5}
    />
    <path
      d="M 8 30 H 92 V 22 Q 92 8 78 8 H 22 Q 8 8 8 22 Z"
      fill={C.red}
      stroke={C.navy}
      strokeWidth={5}
    />
    {[0, 1, 2, 3].map((i) => (
      <path
        key={i}
        d={`M ${16 + i * 20} 30 q 5 9 10 0`}
        fill={C.cream}
        stroke={C.navy}
        strokeWidth={3}
      />
    ))}
    {showLabel && (
      <text
        x={50}
        y={74}
        textAnchor="middle"
        fontFamily="'Archivo Black', sans-serif"
        fontSize={18}
        fill={C.navy}
      >
        START
      </text>
    )}
  </g>
);

export const PumpMark = ({
  amount,
  used,
}: {
  amount: number;
  used: boolean;
}) => (
  <g opacity={used ? 0.3 : 1}>
    <rect
      x={-20}
      y={-24}
      width={34}
      height={46}
      rx={6}
      fill={C.orange}
      stroke={C.navy}
      strokeWidth={5}
    />
    <rect
      x={-13}
      y={-16}
      width={20}
      height={12}
      rx={2}
      fill={C.cream}
      stroke={C.navy}
      strokeWidth={3}
    />
    <path
      d="M 14 -14 h 8 v 22 a 4 4 0 0 0 8 0 v -16"
      fill="none"
      stroke={C.navy}
      strokeWidth={4}
      strokeLinecap="round"
    />
    <g transform="translate(0 38)">
      <rect x={-22} y={-11} width={44} height={22} rx={11} fill={C.navy} />
      <text
        x={0}
        y={6}
        textAnchor="middle"
        fontFamily="Poppins, sans-serif"
        fontWeight={700}
        fontSize={16}
        fill={C.marigold}
      >
        +{amount}
      </text>
    </g>
  </g>
);

/** Side-view rickshaw, about 80 units wide, centred on (0,0). */
export const Rickshaw = ({
  facing = 'right',
}: {
  facing?: 'left' | 'right';
}) => (
  <g transform={facing === 'left' ? 'scale(-1 1)' : undefined}>
    <ellipse cx={0} cy={30} rx={34} ry={6} fill={C.navy} opacity={0.25} />
    {/* canopy */}
    <path
      d="M -30 -4 Q -30 -36 0 -36 L 6 -36 Q 14 -36 14 -26 L 14 -4 Z"
      fill={C.marigold}
      stroke={C.navy}
      strokeWidth={4.5}
      strokeLinejoin="round"
    />
    <path
      d="M -24 -24 Q -14 -32 4 -30"
      fill="none"
      stroke={C.red}
      strokeWidth={4}
      strokeLinecap="round"
    />
    {[-24, -14, -4, 6].map((x) => (
      <circle
        key={x}
        cx={x}
        cy={-4}
        r={3.4}
        fill={C.pink}
        stroke={C.navy}
        strokeWidth={1.8}
      />
    ))}
    {/* body */}
    <path
      d="M -32 -4 H 16 L 22 12 H -30 Z"
      fill={C.red}
      stroke={C.navy}
      strokeWidth={4.5}
      strokeLinejoin="round"
    />
    <circle
      cx={-8}
      cy={5}
      r={4}
      fill={C.marigold}
      stroke={C.navy}
      strokeWidth={2}
    />
    {/* front fork and handlebar */}
    <path
      d="M 18 4 L 32 -14 M 26 -16 H 38"
      stroke={C.navy}
      strokeWidth={4.5}
      strokeLinecap="round"
    />
    <path
      d="M 22 12 L 34 20"
      stroke={C.navy}
      strokeWidth={4.5}
      strokeLinecap="round"
    />
    {/* wheels */}
    <g>
      <circle
        cx={-18}
        cy={20}
        r={12}
        fill={C.cream}
        stroke={C.navy}
        strokeWidth={4.5}
      />
      <circle cx={-18} cy={20} r={3} fill={C.navy} />
      <circle
        cx={34}
        cy={22}
        r={9}
        fill={C.cream}
        stroke={C.navy}
        strokeWidth={4.5}
      />
      <circle cx={34} cy={22} r={2.5} fill={C.navy} />
    </g>
  </g>
);

/** Dotted rickshaw-panel frame around the board. `w`/`h` are the outer size. */
export const BorderBand = ({
  w,
  h,
  pad,
}: {
  w: number;
  h: number;
  pad: number;
}) => {
  const dots: { x: number; y: number; k: number }[] = [];
  const step = 22;
  const inset = pad / 2;
  let k = 0;
  for (let x = inset; x <= w - inset; x += step) {
    dots.push({ x, y: inset, k: k++ });
    dots.push({ x, y: h - inset, k: k++ });
  }
  for (let y = inset + step; y < h - inset; y += step) {
    dots.push({ x: inset, y, k: k++ });
    dots.push({ x: w - inset, y, k: k++ });
  }
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} rx={pad} fill={C.red} />
      <rect
        x={3}
        y={3}
        width={w - 6}
        height={h - 6}
        rx={pad - 3}
        fill="none"
        stroke={C.navy}
        strokeWidth={4}
      />
      {dots.map((d) => (
        <circle
          key={d.k}
          cx={d.x}
          cy={d.y}
          r={d.k % 3 === 0 ? 5 : 3.5}
          fill={d.k % 3 === 0 ? C.marigold : C.cream}
        />
      ))}
      <rect
        x={pad - 4}
        y={pad - 4}
        width={w - 2 * pad + 8}
        height={h - 2 * pad + 8}
        rx={10}
        fill={C.navy}
      />
    </g>
  );
};

/** Inline icons for the HUD. 24×24 viewBox. */
export const FuelIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <rect x={3} y={3} width={12} height={18} rx={2} fill="currentColor" />
    <rect x={5.5} y={6} width={7} height={5} rx={1} fill={C.navy} />
    <path
      d="M15 6h3v11a2 2 0 0 0 3 0V9"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
    />
  </svg>
);

export const FlameIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3-1-4 1-7 1-9z"
      fill={C.orange}
      stroke={C.navy}
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
    <path
      d="M12 13c1 1.5 3 2.5 3 5a3 3 0 0 1-6 0c0-1.5 1-2.5 1.5-3 .2 1 .8 1.5 1.5 1.5-.5-1.5 0-2.5 0-3.5z"
      fill={C.marigold}
    />
  </svg>
);

export const ShapeIcon = ({
  shape,
  color,
  size = 22,
  hollow,
}: Mark & { size?: number; hollow?: boolean }) => (
  <svg width={size} height={size} viewBox="-40 -40 80 80" aria-hidden="true">
    <path
      d={shapePath(shape, 26)}
      fill={hollow ? 'none' : PASSENGER_FILL[color]}
      stroke={hollow ? PASSENGER_FILL[color] : C.navy}
      strokeWidth={hollow ? 9 : 7}
      strokeLinejoin="round"
    />
  </svg>
);
