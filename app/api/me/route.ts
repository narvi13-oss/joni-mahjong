import { getCaller, handle, supabaseAdmin, HttpError } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

/** Mi perfil (estado de aprobación, saldo ficticio). */
export async function GET(req: Request) {
  return handle(async () => ({ profile: await getCaller(req) }));
}

/** Recarga gratuita de 1.000 € ficticios, una vez al día y solo con saldo por debajo de 1 €. */
export async function POST(req: Request) {
  return handle(async () => {
    const me = await getCaller(req);
    const body = await req.json().catch(() => ({}));
    if (body.op === 'name') {
      const name = String(body.name ?? '').trim().slice(0, 24);
      if (name.length < 2) throw new HttpError(400, 'Pon un nombre de al menos 2 letras.');
      await supabaseAdmin().from('profiles').update({ display_name: name }).eq('id', me.id);
      return { ok: true };
    }
    if (body.op !== 'refill') throw new HttpError(400, 'Operación desconocida.');
    const today = new Date().toISOString().slice(0, 10);
    if (me.balance >= 1) throw new HttpError(400, 'Aún tienes saldo.');
    if (me.last_refill === today) throw new HttpError(400, 'Ya has recargado hoy. Vuelve mañana.');
    const db = supabaseAdmin();
    await db.from('profiles').update({ balance: me.balance + 1000, last_refill: today }).eq('id', me.id);
    await db.from('money_ledger').insert({ user_id: me.id, amount: 1000, reason: 'Recarga diaria' });
    return { ok: true };
  });
}
