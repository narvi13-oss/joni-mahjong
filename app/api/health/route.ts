import { supabaseAdmin, handle } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

/** Comprueba que el servidor llega a la base de datos (sin mostrar ninguna clave). */
export async function GET() {
  return handle(async () => {
    const { error } = await supabaseAdmin().from('rooms').select('id', { count: 'exact', head: true });
    return { db: error ? `error: ${error.message}` : 'ok' };
  });
}
