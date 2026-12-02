'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/supabaseClient';
import { useSession } from '@/ui/useSession';

interface User {
  id: string; email: string | null; display_name: string; status: 'pending' | 'approved' | 'rejected';
  is_admin: boolean; balance: number; games_played: number; games_won: number; created_at: string;
}

const STATUS = { pending: 'Pendiente', approved: 'Aprobado', rejected: 'Rechazado' } as const;

export default function AdminPage() {
  const { profile, loading } = useSession();
  const [users, setUsers] = useState<User[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setUsers((await api<{ users: User[] }>('/api/admin/users')).users); }
    catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  }, []);

  useEffect(() => { if (profile?.is_admin) load(); }, [profile?.is_admin, load]);

  const setStatus = async (id: string, status: User['status']) => {
    try { await api('/api/admin/users', { id, status }); await load(); }
    catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  };

  if (loading) return <main className="table page"><p className="muted">Cargando…</p></main>;
  if (!profile?.is_admin) {
    return <main className="table page"><section className="panel"><p>Solo para el administrador.</p><Link className="btn" href="/online">Volver</Link></section></main>;
  }

  const pending = users.filter((u) => u.status === 'pending');
  const others = users.filter((u) => u.status !== 'pending');

  const row = (u: User) => (
    <div key={u.id} className="user-row">
      <div>
        <strong>{u.display_name}</strong> <span className="muted">{u.email}</span>
        <div className="muted">{STATUS[u.status]} · {Number(u.balance).toFixed(2)} € · {u.games_played} partidas{u.is_admin ? ' · admin' : ''}</div>
      </div>
      {!u.is_admin && (
        <div className="row">
          {u.status !== 'approved' && <button className="btn btn--small" onClick={() => setStatus(u.id, 'approved')}>Aprobar</button>}
          {u.status !== 'rejected' && <button className="btn btn--ghost btn--small" onClick={() => setStatus(u.id, 'rejected')}>Rechazar</button>}
        </div>
      )}
    </div>
  );

  return (
    <main className="table page">
      <header className="page__header">
        <Link href="/online" className="back">← Online</Link>
        <h1>Administración</h1>
      </header>
      {msg && <p className="notice">{msg}</p>}
      <section className="panel">
        <h2>Pendientes de aprobar ({pending.length})</h2>
        {pending.length ? pending.map(row) : <p className="muted">No hay solicitudes nuevas.</p>}
        <button className="btn btn--ghost btn--small" onClick={load}>Actualizar</button>
      </section>
      <section className="panel">
        <h2>Usuarios</h2>
        {others.map(row)}
      </section>
    </main>
  );
}
