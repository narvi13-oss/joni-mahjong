import { getCaller, handle, requireApproved, HttpError } from '@/lib/server/supabase';
import { advanceHand, joinRoom, leaveRoom, playAction, roomView, startRoom, tick } from '@/lib/server/rooms';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ code: string }> };

/** Vista de la sala para quien pregunta (sin las fichas de los demás). */
export async function GET(req: Request, ctx: Ctx) {
  return handle(async () => {
    const { code } = await ctx.params;
    const me = await getCaller(req);
    requireApproved(me);
    return roomView(me, code);
  });
}

/** Operaciones: join, leave, start, action, next, tick. */
export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const { code } = await ctx.params;
    const me = await getCaller(req);
    requireApproved(me);
    const body = await req.json().catch(() => ({}));
    switch (body.op) {
      case 'join': await joinRoom(me, code); break;
      case 'leave': await leaveRoom(me, code); break;
      case 'start': await startRoom(me, code, body.botLevel); break;
      case 'action': await playAction(me, code, body.action); break;
      case 'next': await advanceHand(me, code); break;
      case 'tick': await tick(code); break;
      default: throw new HttpError(400, 'Operación desconocida.');
    }
    return roomView(me, code);
  });
}
