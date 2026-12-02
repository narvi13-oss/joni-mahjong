import { isFlower, isHonor, isSuited, rankOf, suitOf, type Tile } from '@/engine';

/**
 * Caras de las fichas en SVG, al estilo del juego clásico de fichas blancas:
 * bambú verde y rojo con el pájaro en el 1, círculos verdes y rojos (el 8 en azul oscuro),
 * caracteres con el número en negro y 萬 en rojo, 中 rojo, 發 verde y 白 con doble marco.
 * viewBox 60 × 80.
 */

const GREEN = '#2f6b2a';
const RED = '#d32030';
const NAVY = '#26304a';
const INK = '#1b1b1b';
const SERIF = "'Noto Serif SC','Noto Serif TC','Songti SC','STSong','SimSun','PMingLiU',serif";

// ---------- círculos (筒) ----------

function Ring({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#fff" stroke={color} strokeWidth={r * 0.24} />
      <circle cx={cx} cy={cy} r={r * 0.52} fill="none" stroke={color} strokeWidth={r * 0.16} />
      <circle cx={cx} cy={cy} r={r * 0.2} fill={color} />
    </g>
  );
}

function OneCircle() {
  const petals = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return <circle key={i} cx={30 + Math.cos(a) * 17} cy={40 + Math.sin(a) * 17} r={3.2} fill={GREEN} />;
  });
  return (
    <g>
      <circle cx={30} cy={40} r={24} fill="#fff" stroke={GREEN} strokeWidth={2.5} />
      {petals}
      <circle cx={30} cy={40} r={12} fill="#fff" stroke={GREEN} strokeWidth={2} />
      <circle cx={30} cy={40} r={7.5} fill={RED} />
      <path d="M30 35.5v9M25.5 40h9" stroke="#fff" strokeWidth={1.8} />
    </g>
  );
}

function circles(rank: number) {
  const g = GREEN, r = RED;
  const layouts: [number, number, number, string][][] = [
    [],
    [],
    [[30, 22, 12, g], [30, 58, 12, r]],
    [[45, 16, 9.5, g], [30, 40, 9.5, r], [15, 64, 9.5, g]],
    [[18, 22, 10, g], [42, 22, 10, g], [18, 58, 10, g], [42, 58, 10, g]],
    [[16, 17, 9, g], [44, 17, 9, g], [30, 40, 9, r], [16, 63, 9, g], [44, 63, 9, g]],
    [[19, 15, 8.5, g], [41, 15, 8.5, g], [19, 42, 8.5, r], [41, 42, 8.5, r], [19, 65, 8.5, r], [41, 65, 8.5, r]],
    [[13, 11, 7, g], [30, 19, 7, g], [47, 27, 7, g], [19, 47, 8, r], [41, 47, 8, r], [19, 67, 8, r], [41, 67, 8, r]],
    [19, 41].flatMap((x) => [11, 30, 50, 69].map((y) => [x, y, 7.5, NAVY] as [number, number, number, string])),
    [[13, 14, 7.5, g], [30, 14, 7.5, g], [47, 14, 7.5, g], [13, 40, 7.5, r], [30, 40, 7.5, r], [47, 40, 7.5, r], [13, 66, 7.5, g], [30, 66, 7.5, g], [47, 66, 7.5, g]],
  ];
  if (rank === 1) return <OneCircle />;
  return <g>{layouts[rank].map(([cx, cy, rr, c], i) => <Ring key={i} cx={cx} cy={cy} r={rr} color={c} />)}</g>;
}

// ---------- bambú (條) ----------

function Stick({ x, y, h, color, rotate = 0 }: { x: number; y: number; h: number; color: string; rotate?: number }) {
  const w = 6.6;
  return (
    <g transform={rotate ? `rotate(${rotate} ${x} ${y + h / 2})` : undefined}>
      <rect x={x - w / 2} y={y} width={w} height={h} rx={w / 2} fill={color} />
      <rect x={x - 0.6} y={y + 2} width={1.2} height={h - 4} rx={0.6} fill="#fff" opacity={0.55} />
      <rect x={x - w / 2 - 0.8} y={y + h / 2 - 1.1} width={w + 1.6} height={2.2} rx={1.1} fill={color} />
      <rect x={x - w / 2 - 0.4} y={y - 0.6} width={w + 0.8} height={1.6} rx={0.8} fill={color} />
      <rect x={x - w / 2 - 0.4} y={y + h - 1} width={w + 0.8} height={1.6} rx={0.8} fill={color} />
    </g>
  );
}

function Bird() {
  // Pájaro sencillo, verde con cola y cresta rojas
  return (
    <g>
      <path d="M14 58 Q8 44 18 40 Q12 52 22 54Z" fill={RED} />
      <path d="M11 64 Q6 50 16 46 Q10 58 20 60Z" fill={RED} opacity={0.85} />
      <ellipse cx={32} cy={46} rx={15} ry={11} fill={GREEN} />
      <path d="M22 44 Q32 36 42 44 Q32 52 22 44Z" fill="#fff" opacity={0.35} />
      <circle cx={45} cy={30} r={8} fill={GREEN} />
      <circle cx={47} cy={28.5} r={2.6} fill="#fff" />
      <circle cx={47.6} cy={28.5} r={1.3} fill={INK} />
      <path d="M52 30 L58 32 L52 34Z" fill={RED} />
      <path d="M42 22 Q44 14 48 20 Q50 13 52 21" fill="none" stroke={RED} strokeWidth={2} strokeLinecap="round" />
      <path d="M28 56 L26 66 M34 57 L35 66" stroke={RED} strokeWidth={2} strokeLinecap="round" />
    </g>
  );
}

function bamboo(rank: number) {
  const g = GREEN, r = RED;
  if (rank === 1) return <Bird />;
  const S = (x: number, y: number, h: number, c = g, rot = 0) => ({ x, y, h, c, rot });
  const layouts: ReturnType<typeof S>[][] = [
    [], [],
    [S(30, 8, 28), S(30, 44, 28)],
    [S(30, 8, 28), S(19, 44, 28), S(41, 44, 28)],
    [S(20, 8, 28), S(40, 8, 28), S(20, 44, 28), S(40, 44, 28)],
    [S(15, 6, 28), S(45, 6, 28), S(30, 26, 28, r), S(15, 46, 28), S(45, 46, 28)],
    [S(15, 8, 28), S(30, 8, 28), S(45, 8, 28), S(15, 44, 28), S(30, 44, 28), S(45, 44, 28)],
    [S(30, 3, 21, r), S(15, 29, 21), S(30, 29, 21), S(45, 29, 21), S(15, 55, 21), S(30, 55, 21), S(45, 55, 21)],
    [S(13, 8, 26, g, 22), S(24, 8, 26, g, -22), S(36, 8, 26, g, 22), S(47, 8, 26, g, -22),
      S(13, 46, 26, g, -22), S(24, 46, 26, g, 22), S(36, 46, 26, g, -22), S(47, 46, 26, g, 22)],
    [S(14, 3, 21), S(30, 3, 21, r), S(46, 3, 21), S(14, 29, 21), S(30, 29, 21, r), S(46, 29, 21), S(14, 55, 21), S(30, 55, 21, r), S(46, 55, 21)],
  ];
  return <g>{layouts[rank].map((s, i) => <Stick key={i} x={s.x} y={s.y} h={s.h} color={s.c} rotate={s.rot} />)}</g>;
}

// ---------- caracteres (萬) ----------

const NUMERALS = ['一', '二', '三', '四', '伍', '六', '七', '八', '九'];

function characters(rank: number) {
  return (
    <g fontFamily={SERIF} fontWeight={700} textAnchor="middle">
      <text x={30} y={31} fontSize={25} fill={INK}>{NUMERALS[rank - 1]}</text>
      <text x={30} y={70} fontSize={31} fill={RED}>萬</text>
    </g>
  );
}

// ---------- honores y flores ----------

function honor(tile: Tile) {
  if (tile === 33) {
    return (
      <g fill="none" stroke={NAVY}>
        <rect x={9} y={11} width={42} height={58} rx={3} strokeWidth={3} />
        <rect x={15} y={17} width={30} height={46} rx={1.5} strokeWidth={1.6} />
        <path d="M9 11l6 6M51 11l-6 6M9 69l6-6M51 69l-6-6" strokeWidth={1.6} />
      </g>
    );
  }
  const ch = ['東', '南', '西', '北', '中', '發'][tile - 27];
  const color = tile === 31 ? RED : tile === 32 ? GREEN : INK;
  return <text x={30} y={55} fontFamily={SERIF} fontWeight={700} fontSize={42} textAnchor="middle" fill={color}>{ch}</text>;
}

const FLOWER_CHARS = ['梅', '蘭', '菊', '竹', '春', '夏', '秋', '冬'];

function flower(tile: Tile) {
  const i = tile - 34;
  const season = i >= 4;
  const petals = Array.from({ length: 5 }, (_, k) => {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    return <circle key={k} cx={27 + Math.cos(a) * 6} cy={46 + Math.sin(a) * 6} r={4.6} fill={season ? '#e05a7a' : RED} />;
  });
  return (
    <g>
      <path d="M27 70 Q24 58 27 50" stroke={GREEN} strokeWidth={2} fill="none" />
      <path d="M26 62 Q16 60 13 52 Q22 54 26 60Z" fill={GREEN} />
      <path d="M28 58 Q38 56 42 48 Q32 50 28 56Z" fill={GREEN} />
      {petals}
      <circle cx={27} cy={46} r={3} fill="#f6c94a" />
      <text x={46} y={22} fontFamily={SERIF} fontWeight={700} fontSize={15} textAnchor="middle" fill={season ? GREEN : RED}>{FLOWER_CHARS[i]}</text>
      <text x={12} y={20} fontFamily="system-ui,sans-serif" fontWeight={700} fontSize={12} textAnchor="middle" fill={season ? RED : GREEN}>{(i % 4) + 1}</text>
    </g>
  );
}

export default function TileFace({ tile }: { tile: Tile }) {
  let body: React.ReactNode;
  if (isSuited(tile)) {
    const s = suitOf(tile), r = rankOf(tile);
    body = s === 0 ? characters(r) : s === 1 ? circles(r) : bamboo(r);
  } else if (isHonor(tile)) body = honor(tile);
  else if (isFlower(tile)) body = flower(tile);
  return (
    <svg className="tile__face" viewBox="0 0 60 80" aria-hidden="true" focusable="false">
      {body}
    </svg>
  );
}
