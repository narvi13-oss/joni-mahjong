'use client';

import type { PlayerView } from '@/engine';
import TileView from './TileView';

interface Props {
  view: PlayerView;
  names: string[];
  pointValue?: number;
  onNextHand?: () => void;
  onNewGame?: () => void;
  onExit?: () => void;
}

const euros = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(2)} €`;

export default function HandResultPanel({ view, names, pointValue, onNextHand, onNewGame, onExit }: Props) {
  const r = view.hand.result!;
  const winnerHand = r.winner !== null ? view.hand.revealed?.[r.winner] ?? [] : [];
  const order = [0, 1, 2, 3].sort((a, b) => view.scores[b] - view.scores[a]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Resultado de la mano">
      <div className="modal__card">
        {r.winner === null ? (
          <h2>Mano nula</h2>
        ) : (
          <>
            <h2>{r.winner === view.seat ? '¡Has ganado! 🎉' : `Gana ${names[r.winner]}`}</h2>
            <p className="muted">
              {r.selfDrawn ? 'Mahjong por autorobo' : `Con el descarte de ${names[r.discarder!]}`}
            </p>
            <div className="hand hand--result">
              {winnerHand.map((t, i) => <TileView key={i} tile={t} size="sm" hint={t === r.winningTile} />)}
            </div>
            {view.hand.melds[r.winner].length > 0 && (
              <div className="hand hand--result">
                {view.hand.melds[r.winner].flatMap((m, i) =>
                  (m.kind === 'chow' ? [m.tile, m.tile + 1, m.tile + 2] : new Array(m.kind === 'kong' ? 4 : 3).fill(m.tile))
                    .map((t: number, j: number) => <TileView key={`${i}-${j}`} tile={t} size="sm" />),
                )}
              </div>
            )}
            <table className="fans">
              <tbody>
                {r.score!.fans.map((f) => (
                  <tr key={f.id}>
                    <td>{f.name}{f.count > 1 ? ` ×${f.count}` : ''}</td>
                    <td className="zh">{f.zh}</td>
                    <td className="num">{f.points * f.count}</td>
                  </tr>
                ))}
                <tr className="fans__total">
                  <td>Total</td><td />
                  <td className="num">{r.score!.total}</td>
                </tr>
              </tbody>
            </table>
          </>
        )}

        <h3>Pagos de esta mano</h3>
        <table className="fans">
          <tbody>
            {[0, 1, 2, 3].map((s) => (
              <tr key={s}>
                <td>{names[s]}</td>
                <td className="num">{r.deltas[s] > 0 ? '+' : ''}{r.deltas[s]}</td>
                {pointValue ? <td className="num">{euros(r.deltas[s] * pointValue)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>

        {view.finished ? (
          <>
            <h3>Fin de la partida</h3>
            <ol className="ranking">
              {order.map((s) => (
                <li key={s}>
                  {names[s]}: {view.scores[s] > 0 ? '+' : ''}{view.scores[s]}
                  {pointValue ? ` (${euros(view.scores[s] * pointValue)})` : ''}
                </li>
              ))}
            </ol>
            <div className="modal__actions">
              {onNewGame && <button className="btn" onClick={onNewGame}>Nueva partida</button>}
              {onExit && <button className="btn btn--ghost" onClick={onExit}>Salir</button>}
            </div>
          </>
        ) : (
          <div className="modal__actions">
            {onNextHand ? <button className="btn" onClick={onNextHand}>Siguiente mano</button> : <p className="muted">Esperando a la siguiente mano…</p>}
          </div>
        )}
      </div>
    </div>
  );
}
