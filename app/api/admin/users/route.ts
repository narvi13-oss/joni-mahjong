import { getCaller, handle, supabaseAdmin, HttpError } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

async function requireAdmin(req: Request) {
  const me = await getCaller(req);
  if (!me.is_admin) throw new HttpError(403, 'Solo el administrador.');
  return me;
}

export async function GET(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const { data } = await supabaseAdmin().from('profiles')
      .select('id, email, display_name, status, is_admin, balance, games_played, games_won, created_at')
      .order('created_at', { ascending: false });
    return { users: data ?? [] };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const me = await requireAdmin(req);
    const { id, status } = await req.json();
    if (!['approved', 'rejected', 'pending'].includes(status)) throw new HttpError(400, 'Estado no válido.');
    if (id === me.id) throw new HttpError(400, 'No puedes cambiar tu propio estado.');
    await supabaseAdmin().from('profiles').update({ status }).eq('id', id);
    return { ok: true };
  });
}
