import { getCaller, handle, requireApproved } from '@/lib/server/supabase';
import { cleanSettings, createRoom, myRooms } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

/** Mis salas abiertas. */
export async function GET(req: Request) {
  return handle(async () => {
    const me = await getCaller(req);
    requireApproved(me);
    return { rooms: await myRooms(me) };
  });
}

/** Crear sala. */
export async function POST(req: Request) {
  return handle(async () => {
    const me = await getCaller(req);
    requireApproved(me);
    const body = await req.json().catch(() => ({}));
    const room = await createRoom(me, cleanSettings(body.settings ?? {}));
    return { code: room.code };
  });
}
