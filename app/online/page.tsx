'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, supabaseBrowser } from '@/lib/supabaseClient';
import { useSession } from '@/ui/useSession';
import type { BotLevel } from '@/engine';

const euros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

function AuthForm({ onDone }: { onDone: () => void }) {
  const supabase = supabaseBrowser();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setMsg(null);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: `${window.location.origin}/online` },
        });
        if (error) throw error;
        setMsg(data.session
          ? 'Cuenta creada. Ahora Joni tiene que aprobarla.'
          : 'Cuenta creada. Revisa tu correo para confirmarla y luego espera a que Joni te apruebe.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onDone();
      }
    } catch (err) {
      const m = err instanceof Error ? err.message : String(err);
      setMsg(m.includes('Invalid login') ? 'Correo o contraseña incorrectos.' : m);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <div className="segmented">
        <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Entrar</button>
        <button className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>Crear cuenta</button>
      </div>
      <form className="form" onSubmit={submit}>
        {mode === 'signup' && (
          <label>Nombre en la mesa<input type="text" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={24} /></label>
        )}
        <label>Correo<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        <label>Contraseña<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
        <button className="btn" disabled={busy}>{mode === 'login' ? 'Entrar' : 'Crear cuenta'}</button>
      </form>
      {msg && <p className="notice">{msg}</p>}
      {mode === 'signup' && <p className="muted">Solo pueden jugar online las cuentas que apruebe Joni.</p>}
    </section>
  );
}

interface MyRoom { code: string; status: string; players: string[]; stake: number }

export default function OnlinePage() {
  const router = useRouter();
  const { configured, session, profile, loading, error, refresh, supabase } = useSession();
  const [rooms, setRooms] = useState<MyRoom[]>([]);
  const [joinCode, setJoinCode] = useState('');
  const [stake, setStake] = useState(10);
  const [customStake, setCustomStake] = useState('');
  const [mode, setMode] = useState<'points' | 'pot'>('points');
  const [hands, setHands] = useState(4);
  const [botLevel, setBotLevel] = useState<BotLevel>('medio');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.status === 'approved') api<{ rooms: MyRoom[] }>('/api/rooms').then((r) => setRooms(r.rooms)).catch(() => {});
  }, [profile?.status]);

  const header = (
    <header className="page__header">
      <Link href="/" className="back">← Inicio</Link>
      <h1>Online</h1>
    </header>
  );

  if (!configured) {
    return <main className="table page">{header}<section className="panel"><h2>Muy pronto</h2><p className="muted">El modo online se está preparando.</p></section></main>;
  }
  if (loading) return <main className="table page">{header}<p className="muted">Cargando…</p></main>;
  if (!session) return <main className="table page">{header}<AuthForm onDone={refresh} /></main>;

  const logout = <button className="btn btn--ghost btn--small" onClick={() => supabase?.auth.signOut()}>Salir de la cuenta</button>;

  if (!profile) {
    return <main className="table page">{header}<section className="panel"><p className="notice">{error ?? 'No se pudo cargar tu perfil.'}</p>{logout}</section></main>;
  }
  if (profile.status !== 'approved') {
    return (
      <main className="table page">
        {header}
        <section className="panel">
          <h2>{profile.status === 'pending' ? 'Esperando aprobación ⏳' : 'Cuenta no aprobada'}</h2>
          <p>Hola, {profile.display_name}. {profile.status === 'pending'
            ? 'Joni tiene que aprobar tu cuenta antes de que puedas jugar online. Mientras, puedes practicar en Single o Aprender.'
            : 'Esta cuenta no tiene acceso al modo online.'}</p>
          <div className="row"><button className="btn" onClick={refresh}>Comprobar otra vez</button>{logout}</div>
        </section>
      </main>
    );
  }

  const finalStake = stake === -1 ? Math.max(0, Number(customStake.replace(',', '.')) || 0) : stake;

  const create = async () => {
    setMsg(null);
    try {
      const r = await api<{ code: string }>('/api/rooms', { settings: { stake: finalStake, mode, totalHands: hands, botLevel, minPoints: 8 } });
      router.push(`/online/sala/${r.code}`);
    } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  };
  const join = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null);
    try {
      const r = await api<{ code: string }>('/api/rooms/join', { code: joinCode });
      router.push(`/online/sala/${r.code}`);
    } catch (err) { setMsg(err instanceof Error ? err.message : String(err)); }
  };
  const refill = async () => {
    try { await api('/api/me', { op: 'refill' }); await refresh(); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  };

  return (
    <main className="table page">
      {header}
      <section className="panel profile">
        <div>
          <strong>{profile.display_name}</strong>
          <div className="muted">Saldo ficticio: <strong className="gold">{euros(profile.balance)}</strong> · {profile.games_played} partidas · {profile.games_won} ganadas</div>
        </div>
        <div className="row">
          {profile.balance < 1 && <button className="btn btn--small" onClick={refill}>Recargar 1.000 €</button>}
          {profile.is_admin && <Link className="btn btn--small" href="/admin">Admin</Link>}
          {logout}
        </div>
      </section>

      {msg && <p className="notice">{msg}</p>}

      {rooms.length > 0 && (
        <section className="panel">
          <h2>Tus salas</h2>
          {rooms.map((r) => (
            <Link key={r.code} href={`/online/sala/${r.code}`} className="room-link">
              <strong>{r.code}</strong>
              <span>{r.status === 'lobby' ? 'Esperando' : 'En juego'} · {r.players.join(', ')}{r.stake ? ` · ${euros(r.stake)}` : ''}</span>
            </Link>
          ))}
        </section>
      )}

      <section className="panel">
        <h2>Unirse con un código</h2>
        <form className="row" onSubmit={join}>
          <input type="text" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="Ej. K7P2Q" maxLength={5} style={{ flex: 1, textTransform: 'uppercase' }} />
          <button className="btn">Entrar</button>
        </form>
      </section>

      <section className="panel">
        <h2>Crear sala</h2>
        <div className="row">
          <span>Apuesta (dinero ficticio)</span>
          <div className="segmented">
            {[0, 10, 20, 50].map((n) => (
              <button key={n} className={stake === n ? 'on' : ''} onClick={() => setStake(n)}>{n === 0 ? 'Sin apuesta' : `${n} €`}</button>
            ))}
            <button className={stake === -1 ? 'on' : ''} onClick={() => setStake(-1)}>Otra</button>
          </div>
        </div>
        {stake === -1 && <input type="number" inputMode="decimal" min={0} value={customStake} onChange={(e) => setCustomStake(e.target.value)} placeholder="Cantidad en €" />}
        {finalStake > 0 && (
          <div className="row">
            <span>Reparto</span>
            <div className="segmented">
              <button className={mode === 'points' ? 'on' : ''} onClick={() => setMode('points')}>Por puntos</button>
              <button className={mode === 'pot' ? 'on' : ''} onClick={() => setMode('pot')}>Bote al ganador</button>
            </div>
          </div>
        )}
        {finalStake > 0 && (
          <p className="muted">
            {mode === 'points'
              ? `Cada punto vale ${euros(finalStake / 100)}. Nadie pierde más de ${euros(finalStake)}.`
              : `Todos ponen ${euros(finalStake)} y quien acabe con más puntos se lleva el bote.`}
          </p>
        )}
        <div className="row">
          <span>Partida</span>
          <div className="segmented">
            <button className={hands === 4 ? 'on' : ''} onClick={() => setHands(4)}>Corta (4)</button>
            <button className={hands === 16 ? 'on' : ''} onClick={() => setHands(16)}>Completa (16)</button>
          </div>
        </div>
        <div className="row">
          <span>Máquinas en asientos libres</span>
          <div className="segmented">
            {(['facil', 'medio', 'dificil'] as BotLevel[]).map((l) => (
              <button key={l} className={botLevel === l ? 'on' : ''} onClick={() => setBotLevel(l)}>{l === 'facil' ? 'Fácil' : l === 'medio' ? 'Medio' : 'Difícil'}</button>
            ))}
          </div>
        </div>
        <button className="btn btn--big" onClick={create}>Crear sala</button>
      </section>
    </main>
  );
}
