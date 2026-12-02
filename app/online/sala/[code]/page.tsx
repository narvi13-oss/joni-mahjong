'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action, BotLevel, Clock, PlayerView } from '@/engine';
import { api, supabaseBrowser } from '@/lib/supabaseClient';
import TableView from '@/ui/TableView';
import { useSession } from '@/ui/useSession';

interface RoomView {
  code: string;
  status: 'lobby' | 'playing' | 'finished';
  isHost: boolean;
  mySeat: number;
  settings: { stake: number; mode: 'points' | 'pot'; totalHands: number; botLevel: BotLevel; turnSeconds: number };
  pointValue: number;
  seats: { name: string | null; human: boolean; bot: BotLevel | null }[];
  names: string[];
  result: { money: number[]; scores: number[] } | null;
  version: number;
  view: PlayerView | null;
  clock: Clock | null;
  serverNow: number;
  turnSeconds: number;
  bankSeconds: number;
}

const WARNING_TEXT = [
  '',
  '⚠️ Aviso 1: se acabaron tus 30 segundos y tu banco de tiempo. Una máquina ha hecho esta jugada por ti.',
  '⚠️ Aviso 2: se te volvió a acabar el tiempo. En el siguiente aviso quedarás descalificado.',
  '❌ Descalificado: una máquina juega por ti el resto de la partida.',
];

const euros = (n: number) => `${n > 0 ? '+' : ''}${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const WIND = ['東', '南', '西', '北'];

export default function SalaPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { session, profile, loading } = useSession();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [warning, setWarning] = useState<string | null>(null);
  const lastVersion = useRef(-1);
  const offset = useRef(0); // diferencia entre el reloj del servidor y el del móvil
  const lastWarnings = useRef<number | null>(null);

  const receive = useCallback((r: RoomView) => {
    lastVersion.current = r.version;
    offset.current = r.serverNow - Date.now();
    if (r.clock && r.mySeat >= 0) {
      const w = r.clock.warnings[r.mySeat];
      if (lastWarnings.current !== null && w > lastWarnings.current) setWarning(WARNING_TEXT[Math.min(w, 3)]);
      lastWarnings.current = w;
    }
    setRoom(r);
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await api<RoomView>(`/api/rooms/${code}`);
      receive(r);
      setError(null);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [code, receive]);

  const post = useCallback(async (body: unknown) => {
    setBusy(true);
    try {
      const r = await api<RoomView>(`/api/rooms/${code}`, body);
      receive(r);
      setError(null);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); await load(); }
    finally { setBusy(false); }
  }, [code, load, receive]);

  // Cargar y escuchar cambios en tiempo real (más un repaso cada 8 s por si se pierde algo)
  useEffect(() => {
    if (!session || profile?.status !== 'approved') return;
    load();
    const sb = supabaseBrowser();
    const ch = sb?.channel(`sala-${code}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `code=eq.${code}` }, (payload) => {
        const v = (payload.new as { version?: number })?.version;
        if (v === undefined || v !== lastVersion.current) load();
      })
      .subscribe();
    const poll = setInterval(load, 8000);
    return () => { clearInterval(poll); if (ch && sb) sb.removeChannel(ch); };
  }, [session, profile?.status, code, load]);

  // Relojes: 30 s de turno, luego banco de tiempo; al acabarse, el servidor da aviso y juega una máquina
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const clock = room?.clock ?? null;
  const serverNow = now + offset.current;
  const ticked = useRef<number | null>(null);
  useEffect(() => {
    if (room?.status === 'playing' && clock?.deadline && serverNow > clock.deadline + 300 && ticked.current !== clock.deadline) {
      ticked.current = clock.deadline;
      post({ op: 'tick' });
    }
  }, [serverNow, clock?.deadline, room?.status, post]);

  let timer: { text: string; hurry: boolean } | null = null;
  if (room && clock && clock.kind && clock.startedAt && room.status === 'playing') {
    const elapsed = (serverNow - clock.startedAt) / 1000;
    if (clock.kind === 'turn' && clock.turnSeat !== null) {
      const who = clock.turnSeat === room.mySeat ? '' : `${room.names[clock.turnSeat]}: `;
      if (elapsed < room.turnSeconds) {
        const left = Math.ceil(room.turnSeconds - elapsed);
        timer = { text: `${who}⏱ ${left}s`, hurry: left <= 5 && clock.turnSeat === room.mySeat };
      } else {
        const bankLeft = Math.max(0, Math.ceil(clock.bank[clock.turnSeat] - (elapsed - room.turnSeconds)));
        timer = { text: `${who}🏦 Banco ${bankLeft}s`, hurry: clock.turnSeat === room.mySeat };
      }
    } else if (clock.kind === 'claims') {
      timer = { text: `⏱ ${Math.max(0, Math.ceil(15 - elapsed))}s`, hurry: false };
    } else if (clock.kind === 'handEnd') {
      timer = { text: `Siguiente mano en ${Math.max(0, Math.ceil(45 - elapsed))}s`, hurry: false };
    }
  }
  const myBank = room && clock && room.mySeat >= 0 ? Math.round(clock.bank[room.mySeat]) : null;
  const myDq = !!(room && clock && room.mySeat >= 0 && clock.dq[room.mySeat]);

  if (loading) return <main className="table page"><p className="muted">Cargando…</p></main>;
  if (!session || profile?.status !== 'approved') {
    return (
      <main className="table page">
        <section className="panel"><p>Para entrar en la sala {code} tienes que iniciar sesión con una cuenta aprobada.</p>
          <Link className="btn" href="/online">Ir al modo Online</Link></section>
      </main>
    );
  }
  if (!room) {
    return (
      <main className="table page">
        <p className="muted">{error ?? 'Cargando sala…'}</p>
        <Link className="btn btn--ghost" href="/online">← Online</Link>
      </main>
    );
  }

  // Sala de espera
  if (room.status === 'lobby' || room.mySeat < 0) {
    const inside = room.mySeat >= 0;
    const share = async () => {
      const url = `${window.location.origin}/online/sala/${room.code}`;
      const text = `¡Juega al Mahjong conmigo! Sala ${room.code}`;
      try {
        if (navigator.share) await navigator.share({ title: "Joni's Mahjong", text, url });
        else { await navigator.clipboard.writeText(`${text}: ${url}`); setError('Enlace copiado.'); }
      } catch { /* cancelado */ }
    };
    return (
      <main className="table page">
        <header className="page__header">
          <Link href="/online" className="back">← Online</Link>
          <h1>Sala {room.code}</h1>
        </header>
        {error && <p className="notice">{error}</p>}
        <section className="panel">
          <h2>Jugadores</h2>
          <ol className="seats">
            {room.seats.map((s, i) => (
              <li key={i}>
                <span className="wind-badge">{WIND[i]}</span>
                {s.human ? <strong>{s.name}</strong> : <span className="muted">Libre · jugará una máquina ({room.settings.botLevel === 'facil' ? 'fácil' : room.settings.botLevel === 'medio' ? 'media' : 'difícil'})</span>}
              </li>
            ))}
          </ol>
          <p className="muted">
            {room.settings.stake > 0
              ? `Apuesta: ${room.settings.stake} € ficticios · ${room.settings.mode === 'points' ? 'reparto por puntos' : 'bote al ganador'}`
              : 'Sin apuesta'} · {room.settings.totalHands} manos
          </p>
        </section>
        <div className="row">
          <button className="btn" onClick={share}>Invitar amigos</button>
          {!inside && <button className="btn" disabled={busy} onClick={() => post({ op: 'join' })}>Sentarme</button>}
          {inside && room.isHost && <button className="btn btn--big" disabled={busy} onClick={() => post({ op: 'start' })}>Empezar partida</button>}
          {inside && !room.isHost && <p className="muted">Esperando a que empiece quien creó la sala…</p>}
          {inside && (
            <button className="btn btn--ghost" disabled={busy} onClick={async () => { await post({ op: 'leave' }); router.push('/online'); }}>
              {room.isHost ? 'Cerrar sala' : 'Salir'}
            </button>
          )}
        </div>
      </main>
    );
  }

  if (!room.view) return <main className="table page"><p className="muted">Cargando partida…</p></main>;

  const myMoney = room.result?.money?.[room.mySeat];
  return (
    <main className="table table--game">
      {timer && <div className={`timer ${timer.hurry ? 'timer--hurry' : ''}`}>{timer.text}{myBank !== null && clock?.kind !== 'handEnd' ? ` · tu banco ${myBank}s` : ''}</div>}
      {warning && (
        <div className="modal" role="alertdialog" aria-modal="true">
          <div className="modal__card">
            <p style={{ fontSize: 18 }}>{warning}</p>
            <div className="modal__actions"><button className="btn" onClick={() => setWarning(null)}>Entendido</button></div>
          </div>
        </div>
      )}
      {myDq && <div className="money-banner">Estás descalificado: una máquina juega por ti.</div>}
      {error && <p className="notice notice--float" onClick={() => setError(null)}>{error}</p>}
      {room.status === 'finished' && room.result && room.settings.stake > 0 && myMoney !== undefined && (
        <div className="money-banner">Resultado: {euros(myMoney)} ficticios</div>
      )}
      <TableView
        view={room.view}
        names={room.names.map((n, i) => (i === room.mySeat ? `${n} (tú)` : n))}
        onAction={(a: Action) => post({ op: 'action', action: a })}
        onNextHand={() => post({ op: 'next' })}
        onExit={() => router.push('/online')}
        pointValue={room.pointValue || undefined}
        disabled={busy || myDq}
      />
    </main>
  );
}
