import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Cliente con la clave secreta: SOLO en el servidor (rutas /api). */
let admin: SupabaseClient | null = null;

export function supabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new HttpError(503, 'El modo online no está configurado todavía.');
  admin ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface Profile {
  id: string;
  email: string | null;
  display_name: string;
  status: 'pending' | 'approved' | 'rejected';
  is_admin: boolean;
  balance: number;
  last_refill: string | null;
  games_played: number;
  games_won: number;
}

/** Usuario que hace la petición (token de Supabase en la cabecera Authorization). */
export async function getCaller(req: Request): Promise<Profile> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Inicia sesión.');
  const db = supabaseAdmin();
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Sesión caducada. Vuelve a entrar.');
  const user = data.user;

  let { data: profile } = await db.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!profile) {
    const name = (user.user_metadata?.display_name as string | undefined) || user.email?.split('@')[0] || 'Jugador';
    const ins = await db.from('profiles').insert({ id: user.id, email: user.email, display_name: name }).select('*').single();
    profile = ins.data;
  }
  // El administrador (ADMIN_EMAIL en Vercel) queda aprobado y con permisos de admin
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  if (adminEmail && user.email?.toLowerCase() === adminEmail && (!profile.is_admin || profile.status !== 'approved')) {
    const upd = await db.from('profiles').update({ is_admin: true, status: 'approved' }).eq('id', user.id).select('*').single();
    profile = upd.data;
  }
  return { ...profile, balance: Number(profile.balance) } as Profile;
}

export function requireApproved(p: Profile) {
  if (p.status !== 'approved') throw new HttpError(403, 'Tu cuenta está pendiente de aprobación.');
}

/** Respuesta JSON con manejo de errores común. */
export async function handle(fn: () => Promise<unknown>): Promise<Response> {
  try {
    const body = await fn();
    return Response.json(body ?? { ok: true });
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    const msg = e instanceof Error ? e.message : 'Error inesperado';
    return Response.json({ error: msg }, { status: 500 });
  }
}
