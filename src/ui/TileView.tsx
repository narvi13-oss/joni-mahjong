import { tileName, type Tile } from '@/engine';
import TileFace from './TileFace';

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

/** Ficha: cuerpo blanco en CSS y cara en SVG. Tamaño por clase (variable --tw = ancho). */
export default function TileView({ tile, size = 'md', faceDown = false, selected, hint, dim, onClick }: Props) {
  const cls = ['tile', `t-${size}`];
  if (selected) cls.push('tile--selected');
  if (hint) cls.push('tile--hint');
  if (dim) cls.push('tile--dim');
  if (onClick) cls.push('tile--button');

  if (faceDown || tile === undefined) {
    return <span className={[...cls, 'tile--back'].join(' ')} aria-hidden="true" />;
  }

  const label = tileName(tile);
  const face = <TileFace tile={tile} />;
  if (onClick) {
    return (
      <button type="button" className={cls.join(' ')} title={label} aria-label={label} aria-pressed={selected} onClick={onClick}>
        {face}
      </button>
    );
  }
  return <span className={cls.join(' ')} title={label} aria-label={label} role="img">{face}</span>;
}
