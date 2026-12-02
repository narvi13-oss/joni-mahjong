'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  applyAction, decide, newGame, nextHand, pendingSeats, playerView,
  type Action, type BotLevel, type GameState,
} from '@/engine';
import TableView from './TableView';

export interface LocalSettings {
  levels: BotLevel[]; // máquinas en asientos 1, 2, 3
  totalHands: number;
  minPoints: number;
  withFlowers: boolean;
  /** Velocidad de las máquinas en ms. */
  speed: number;
}

const HUMAN = 0;
const LEVEL_NAME: Record<BotLevel, string> = { facil: 'fácil', medio: 'medio', dificil: 'difícil' };
const BOT_NAMES = ['Bambú', 'Loto', 'Dragón'];

interface Props {
  settings: LocalSettings;
  tutor?: boolean;
  onExit: () => void;
}

export default function LocalGame({ settings, tutor = false, onExit }: Props) {
  // La partida se crea en el navegador (semilla aleatoria) para no chocar con el render del servidor.
  const [game, setGame] = useState<GameState | null>(null);
  useEffect(() => {
    setGame(newGame({
      seed: Math.floor(Math.random() * 2 ** 31),
      totalHands: settings.totalHands,
      minPoints: settings.minPoints,
      withFlowers: settings.withFlowers,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [undoStack, setUndoStack] = useState<GameState[]>([]);
  const [showHints, setShowHints] = useState(tutor);
  const [showHands, setShowHands] = useState(false);
  const [minPoints, setMinPoints] = useState(settings.minPoints);

  const names = useMemo(
    () => ['Tú', ...settings.levels.map((l, i) => `${BOT_NAMES[i]} (${LEVEL_NAME[l]})`)],
    [settings.levels],
  );
  const levelOf = (seat: number): BotLevel => settings.levels[seat - 1];

  // Turnos de las máquinas
  useEffect(() => {
    if (!game || game.hand.phase === 'ended') return;
    const bots = pendingSeats(game).filter((s) => s !== HUMAN);
    if (bots.length === 0) return;
    const delay = game.hand.phase === 'discard' ? settings.speed : Math.min(250, settings.speed);
    const timer = setTimeout(() => {
      setGame((cur) => {
        if (!cur) return cur;
        let g = cur;
        for (const s of pendingSeats(cur).filter((x) => x !== HUMAN)) {
          if (g.hand.phase === 'ended' || !pendingSeats(g).includes(s)) continue;
          g = applyAction(g, s, decide(playerView(g, s), levelOf(s), Date.now() + s).action);
        }
        return g;
      });
    }, delay);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  const view = game ? playerView(game, HUMAN) : null;
  const advice = useMemo(() => {
    if (!view || !showHints || view.legal.length === 0) return null;
    try { return decide(view, 'dificil', 1); } catch { return null; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, showHints]);

  const act = (a: Action) => {
    if (!game) return;
    try {
      if (tutor) setUndoStack((s) => [...s.slice(-30), game]);
      setGame(applyAction(game, HUMAN, a));
    } catch (e) {
      console.error(e);
    }
  };

  const restart = () => {
    setUndoStack([]);
    setGame(newGame({
      seed: Math.floor(Math.random() * 2 ** 31),
      totalHands: settings.totalHands,
      minPoints,
      withFlowers: settings.withFlowers,
    }));
  };

  const tutorTools = tutor ? (
    <div className="tutor-tools">
      <button className="btn btn--ghost btn--small" onClick={() => setShowHints((x) => !x)}>
        {showHints ? 'Ocultar consejos' : 'Ver consejos'}
      </button>
      <button className="btn btn--ghost btn--small" onClick={() => setShowHands((x) => !x)}>
        {showHands ? 'Ocultar manos' : 'Ver manos'}
      </button>
      <button className="btn btn--ghost btn--small" disabled={undoStack.length === 0}
        onClick={() => { const prev = undoStack[undoStack.length - 1]; setUndoStack((s) => s.slice(0, -1)); setGame(prev); }}>
        Deshacer
      </button>
      <button className="btn btn--ghost btn--small" onClick={() => {
        const nm = minPoints === 0 ? 8 : 0;
        setMinPoints(nm);
        setGame((g) => (g ? { ...g, options: { ...g.options, minPoints: nm } } : g));
      }}>
        Mínimo: {minPoints} pts
      </button>
    </div>
  ) : null;

  if (!game || !view) {
    return <div className="splash" role="status" aria-label="Cargando"><span className="spinner" aria-hidden="true">🫰</span></div>;
  }

  return (
    <TableView
      view={view}
      names={names}
      onAction={act}
      onNextHand={() => setGame((g) => (g ? nextHand(g) : g))}
      onNewGame={restart}
      onExit={onExit}
      advice={advice}
      revealHands={tutor && showHands ? game.hand.hands : null}
      tutorTools={tutorTools}
    />
  );
}
