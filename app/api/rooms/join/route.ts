import { getCaller, handle, requireApproved } from '@/lib/server/supabase';
import { joinRoom } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return handle(async () => {
    const me = await getCaller(req);
    requireApproved(me);
    const { code } = await req.json();
    const room = await joinRoom(me, String(code ?? '').trim().toUpperCase());
    return { code: room.code };
  });
}
