import { RED, GREEN, WHITE, isHonor, isSuited, rankOf, suitOf, tileChar, tileName, type Tile } from '@/engine';

const SUIT_CHAR = ['萬', '筒', '條'];
const NUM_CHAR = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** Ficha dibujada en CSS (provisional, hasta tener el diseño SVG definitivo). */
export default function TileView({ tile, small = false }: { tile: Tile; small?: boolean }) {
  let className = 'tile';
  if (small) className += ' tile--small';
  let content: React.ReactNode;

  if (isSuited(tile)) {
    const s = suitOf(tile);
    className += ` tile--suit${s}`;
    content = (
      <>
        <span className="tile__num">{NUM_CHAR[rankOf(tile) - 1]}</span>
        <span className="tile__suit">{SUIT_CHAR[s]}</span>
      </>
    );
  } else if (isHonor(tile)) {
    if (tile === RED) className += ' tile--red';
    else if (tile === GREEN) className += ' tile--green';
    else if (tile === WHITE) className += ' tile--white';
    else className += ' tile--wind';
    content = <span className="tile__honor">{tile === WHITE ? '' : tileChar(tile)}</span>;
  } else {
    className += ' tile--flower';
    content = <span className="tile__honor">花</span>;
  }

  return (
    <span className={className} title={tileName(tile)} aria-label={tileName(tile)} role="img">
      {content}
    </span>
  );
}
