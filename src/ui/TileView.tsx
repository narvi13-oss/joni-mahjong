import { RED, GREEN, WHITE, isHonor, isSuited, rankOf, suitOf, tileName, type Tile } from '@/engine';

const SUIT_CHAR = ['萬', '筒', '條'];
const NUM_CHAR = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const HONOR_CHAR = ['東', '南', '西', '北', '中', '發', ''];

export type TileSize = 'xs' | 'sm' | 'md' | 'hand' | 'lg';

interface Props {
  tile?: Tile;
  size?: TileSize;
  faceDown?: boolean;
  selected?: boolean;
  hint?: boolean;
  dim?: boolean;
  onClick?: () => void;
}

/** Ficha dibujada en CSS. Tamaño por clase (variable --tw = ancho). */
export default function TileView({ tile, size = 'md', faceDown = false, selected, hint, dim, onClick }: Props) {
  const cls = ['tile', `t-${size}`];
  if (selected) cls.push('tile--selected');
  if (hint) cls.push('tile--hint');
  if (dim) cls.push('tile--dim');
  if (onClick) cls.push('tile--button');

  if (faceDown || tile === undefined) {
    return <span className={[...cls, 'tile--back'].join(' ')} aria-hidden="true" />;
  }

  let content: React.ReactNode;
  if (isSuited(tile)) {
    const s = suitOf(tile);
    cls.push(`tile--suit${s}`);
    content = (
      <>
        <span className="tile__num">{NUM_CHAR[rankOf(tile) - 1]}</span>
        <span className="tile__suit">{SUIT_CHAR[s]}</span>
      </>
    );
  } else if (isHonor(tile)) {
    cls.push(tile === RED ? 'tile--red' : tile === GREEN ? 'tile--green' : tile === WHITE ? 'tile--white' : 'tile--wind');
    content = <span className="tile__honor">{HONOR_CHAR[tile - 27]}</span>;
  } else {
    cls.push('tile--flower');
    content = <span className="tile__honor">花</span>;
  }

  const label = tileName(tile);
  if (onClick) {
    return (
      <button type="button" className={cls.join(' ')} title={label} aria-label={label} aria-pressed={selected} onClick={onClick}>
        {content}
      </button>
    );
  }
  return <span className={cls.join(' ')} title={label} aria-label={label} role="img">{content}</span>;
}
