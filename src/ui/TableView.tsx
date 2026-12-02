'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  WINDS, seatWind, shanten, tileName, waitingTiles,
  type Action, type Advice, type PlayerMeld, type PlayerView, type Tile,
} from '@/engine';
import TileView, { type TileSize } from './TileView';
import HandResultPanel from './HandResultPanel';

const WIND_CHAR = ['東', '南', '西', '北'];

export interface TableProps {
  view: PlayerView;
  names: string[];
  onAction: (a: Action) => void;
  onNextHand?: () => void;
  onNewGame?: () => void;
  onExit?: () => void;
  /** Consejo del tutor (modo Aprender). */
  advice?: Advice | null;
  /** Manos de las máquinas a la vista (modo Aprender). */
  revealHands?: Tile[][] | null;
  tutorTools?: React.ReactNode;
  /** Valor del punto en euros ficticios (online con apuesta). */
  pointValue?: number;
  disabled?: boolean;
}

function windOf(view: PlayerView, seat: number) {
  return WINDS.indexOf(seatWind(view.hand, seat));
}

function MeldRow({ melds, size }: { melds: PlayerMeld[]; size: TileSize }) {
  if (!melds.length) return null;
  return (
    <div className="melds">
      {melds.map((m, i) => (
        <span key={i} className="meld">
          {m.kind === 'chow' && [m.tile, m.tile + 1, m.tile + 2].map((t, j) => <TileView key={j} tile={t} size={size} />)}
          {m.kind === 'pung' && [0, 1, 2].map((j) => <TileView key={j} tile={m.tile} size={size} />)}
          {m.kind === 'kong' && [0, 1, 2, 3].map((j) => (
            <TileView key={j} tile={m.tile} size={size} faceDown={m.concealed && (j === 0 || j === 3)} />
          ))}
        </span>
      ))}
    </div>
  );
}

function Opponent({ view, seat, name, position, reveal, pointValue }: {
  view: PlayerView; seat: number; name: string; position: 'top' | 'left' | 'right'; reveal: Tile[] | null; pointValue?: number;
}) {
  const h = view.hand;
  const active = h.waitingOn.includes(seat) || (h.phase === 'discard' && h.turn === seat);
  const score = view.scores[seat];
  return (
    <div className={`opp opp--${position} ${active ? 'is-active' : ''}`}>
      <div className="opp__head">
        <span className="wind-badge" title="Viento de asiento">{WIND_CHAR[windOf(view, seat)]}</span>
        <span className="opp__name">{name}</span>
      </div>
      <div className="opp__meta">
        <span>{score > 0 ? '+' : ''}{score}{pointValue ? ` · ${(score * pointValue).toFixed(2)} €` : ''}</span>
        {h.flowers[seat].length > 0 && <span title="Flores">🌸{h.flowers[seat].length}</span>}
      </div>
      <div className="opp__hand">
        {reveal
          ? reveal.map((t, i) => <TileView key={i} tile={t} size="xs" />)
          : <span className="opp__count">🀫 × {h.handCounts[seat]}</span>}
      </div>
      <MeldRow melds={h.melds[seat]} size="xs" />
      <div className="river">
        {h.discards[seat].map((t, i) => (
          <TileView key={i} tile={t} size="xs" hint={h.offered?.by === seat && i === h.discards[seat].length - 1 && h.phase !== 'discard'} />
        ))}
      </div>
    </div>
  );
}

export default function TableView(p: TableProps) {
  const { view, names } = p;
  const h = view.hand;
  const me = view.seat;
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => setSelected(null), [h.myHand.length, h.phase, h.turn]);

  const myTurn = h.phase === 'discard' && h.turn === me;
  const canDiscard = myTurn && view.legal.some((a) => a.type === 'discard') && !p.disabled;

  // Mano: la ficha robada aparte, a la derecha
  const { rest, drawnTile } = useMemo(() => {
    const hand = [...h.myHand];
    if (myTurn && h.drawn !== null) {
      const i = hand.lastIndexOf(h.drawn);
      if (i >= 0) { hand.splice(i, 1); return { rest: hand, drawnTile: h.drawn as Tile | null }; }
    }
    return { rest: hand, drawnTile: null as Tile | null };
  }, [h.myHand, h.drawn, myTurn]);

  const hintTile = p.advice?.action.type === 'discard' ? p.advice.action.tile : null;

  const tapTile = (t: Tile, key: number) => {
    if (!canDiscard) return;
    if (selected === key) { p.onAction({ type: 'discard', tile: t }); setSelected(null); }
    else setSelected(key);
  };

  const status = useMemo(() => {
    const meldCount = h.melds[me].length;
    if (h.myHand.length % 3 === 1) {
      const s = shanten(h.myHand, meldCount);
      if (s === 0) {
        const w = waitingTiles(h.myHand, h.melds[me]);
        return w.length ? `En espera de: ${w.map(tileName).join(', ')}` : 'A una ficha';
      }
      return s === 1 ? "Te falta 1 para estar a una ficha" : `Te faltan ${s} para estar a una ficha`;
    }
    return null;
  }, [h.myHand, h.melds, me]);

  const claimButtons = (h.phase === 'claims' || h.phase === 'robKong') && h.myOptions && !p.disabled;
  const special = myTurn && !p.disabled
    ? view.legal.filter((a) => a.type === 'selfWin' || a.type === 'concealedKong' || a.type === 'addKong')
    : [];

  const opp = (n: number) => (me + n) % 4;

  return (
    <div className="gt">
      <header className="gt__bar">
        {p.onExit && <button className="back" onClick={p.onExit}>← Salir</button>}
        <span>Mano {Math.min(view.handsPlayed + (h.phase === 'ended' ? 0 : 1), view.options.totalHands)}/{view.options.totalHands}</span>
        <span>Ronda {WIND_CHAR[WINDS.indexOf(h.prevalentWind)]}</span>
        <span>Muro {h.wallCount}</span>
      </header>

      <Opponent view={view} seat={opp(2)} name={names[opp(2)]} position="top" reveal={p.revealHands?.[opp(2)] ?? h.revealed?.[opp(2)] ?? null} pointValue={p.pointValue} />
      <div className="gt__middle">
        <Opponent view={view} seat={opp(3)} name={names[opp(3)]} position="left" reveal={p.revealHands?.[opp(3)] ?? h.revealed?.[opp(3)] ?? null} pointValue={p.pointValue} />
        <div className="gt__center">
          {h.offered && h.phase !== 'discard' && h.phase !== 'ended' && (
            <div className="offered">
              <TileView tile={h.offered.tile} size="lg" />
              <small>{h.offered.by === me ? 'Tu descarte' : `Descarta ${names[h.offered.by]}`}</small>
            </div>
          )}
          {h.phase === 'discard' && (
            <div className="turn-note">{h.turn === me ? 'Tu turno' : `Turno de ${names[h.turn]}`}</div>
          )}
          <div className="river river--mine">
            {h.discards[me].map((t, i) => <TileView key={i} tile={t} size="xs" />)}
          </div>
        </div>
        <Opponent view={view} seat={opp(1)} name={names[opp(1)]} position="right" reveal={p.revealHands?.[opp(1)] ?? h.revealed?.[opp(1)] ?? null} pointValue={p.pointValue} />
      </div>

      <section className={`me ${myTurn || h.waitingOn.includes(me) ? 'is-active' : ''}`}>
        <div className="me__meta">
          <span className="wind-badge">{WIND_CHAR[windOf(view, me)]}</span>
          <strong>{names[me]}</strong>
          <span>{view.scores[me] > 0 ? '+' : ''}{view.scores[me]}{p.pointValue ? ` · ${(view.scores[me] * p.pointValue).toFixed(2)} €` : ''}</span>
          {h.flowers[me].length > 0 && <span>🌸{h.flowers[me].length}</span>}
          {status && <span className="me__status">{status}</span>}
        </div>
        <MeldRow melds={h.melds[me]} size="sm" />
        <div className="hand hand--mine">
          {rest.map((t, i) => (
            <TileView key={i} tile={t} size="hand" selected={selected === i} hint={hintTile === t && drawnTile !== t}
              onClick={canDiscard ? () => tapTile(t, i) : undefined} />
          ))}
          {drawnTile !== null && (
            <span className="drawn">
              <TileView tile={drawnTile} size="hand" selected={selected === 99} hint={hintTile === drawnTile}
                onClick={canDiscard ? () => tapTile(drawnTile, 99) : undefined} />
            </span>
          )}
        </div>
        {canDiscard && <p className="me__help">Toca una ficha para elegirla y otra vez para descartarla.</p>}
      </section>

      {p.advice && h.phase !== 'ended' && (myTurn || claimButtons) && (
        <div className="advice" role="note">💡 {p.advice.reason}</div>
      )}

      <div className="actions">
        {special.map((a, i) => (
          <button key={i} className={`btn ${a.type === 'selfWin' ? 'btn--win' : ''}`} onClick={() => p.onAction(a)}>
            {a.type === 'selfWin' ? '¡Mahjong!' : `Kong ${tileName(a.tile)}`}
          </button>
        ))}
        {claimButtons && h.myOptions!.map((a, i) => (
          <button key={i} className={`btn ${a.type === 'win' ? 'btn--win' : a.type === 'pass' ? 'btn--ghost' : ''}`} onClick={() => p.onAction(a)}>
            {a.type === 'win' ? '¡Mahjong!' : a.type === 'pung' ? 'Pung' : a.type === 'kong' ? 'Kong' : a.type === 'pass' ? 'Pasar' : `Chow ${[a.start, a.start + 1, a.start + 2].map((t) => (t % 9) + 1).join('-')}`}
          </button>
        ))}
        {p.tutorTools}
      </div>

      {h.phase === 'ended' && h.result && (
        <HandResultPanel view={view} names={names} pointValue={p.pointValue} onNextHand={p.onNextHand} onNewGame={p.onNewGame} onExit={p.onExit} />
      )}
    </div>
  );
}
