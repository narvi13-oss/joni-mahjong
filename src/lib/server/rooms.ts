import {
  CLOCK, applyAction, applyTimeout, chargeAction, effectiveBots, newClock, newGame, nextHand, playerView, pointValueFor,
  runBots, schedule, settleMoney,
  type Action, type BotLevel, type Clock, type GameState, type MoneyMode,
} from '@/engine';
import { HttpError, supabaseAdmin, type Profile } from './supabase';

export interface Seat { user_id: string | null; name: string; bot: BotLevel | null }
export interface RoomSettings {
  totalHands: number;
  minPoints: number;
  stake: number;
  mode: MoneyMode;
  botLevel: BotLevel;
  turnSeconds: number;
}
export interface Room {
  id: string;
  code: string;
  host: string;
  status: 'lobby' | 'playing' | 'finished';
  seats: Seat[];
  settings: RoomSettings;
  version: number;
  result: { money: number[]; scores: number[] } | null;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
const LEVELS: BotLevel[] = ['facil', 'medio', 'dificil'];
const BOT_NAMES = ['Máquina Bambú', 'Máquina Loto', 'Máquina Dragón'];

export function cleanSettings(s: Partial<RoomSettings>): RoomSettings {
  const stake = Math.max(0, Math.min(10000, Math.round(Number(s.stake ?? 0) * 100) / 100));
  return {
    totalHands: s.totalHands === 16 ? 16 : 4,
    minPoints: s.minPoints === 0 ? 0 : 8,
    stake,
    mode: s.mode === 'pot' ? 'pot' : 'points',
    botLevel: LEVELS.includes(s.botLevel as BotLevel) ? (s.botLevel as BotLevel) : 'medio',
    turnSeconds: Math.max(10, Math.min(120, Number(s.turnSeconds ?? 30))),
  };
}

export async function getRoom(code: string): Promise<Room> {
  const { data } = await supabaseAdmin().from('rooms').select('*').eq('code', code.toUpperCase()).maybeSingle();
  if (!data) throw new HttpError(404, 'No existe esa sala.');
  return data as Room;
}

async function getState(roomId: string): Promise<{ state: GameState; version: number; clock: Clock } | null> {
  const { data } = await supabaseAdmin().from('room_state').select('*').eq('room_id', roomId).maybeSingle();
  return data ? { state: data.state as GameState, version: data.version, clock: (data.clock as Clock | null) ?? newClock() } : null;
}

const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

export async function createRoom(me: Profile, settings: RoomSettings): Promise<Room> {
  if (settings.stake > me.balance) throw new HttpError(400, 'No tienes saldo suficiente para esa apuesta.');
  const seats: Seat[] = [
    { user_id: me.id, name: me.display_name, bot: null },
    { user_id: null, name: '', bot: null },
    { user_id: null, name: '', bot: null },
    { user_id: null, name: '', bot: null },
  ];
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await supabaseAdmin().from('rooms')
      .insert({ code: randomCode(), host: me.id, seats, settings }).select('*').single();
    if (!error) return data as Room;
  }
  throw new HttpError(500, 'No se pudo crear la sala.');
}

/** Actualiza la sala solo si nadie la ha cambiado entretanto (versión). */
async function saveRoom(room: Room, patch: Partial<Room>): Promise<boolean> {
  const { data } = await supabaseAdmin().from('rooms')
    .update({ ...patch, version: room.version + 1, updated_at: new Date().toISOString() })
    .eq('id', room.id).eq('version', room.version).select('id');
  return !!data && data.length > 0;
}

export async function joinRoom(me: Profile, code: string): Promise<Room> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const room = await getRoom(code);
    if (room.seats.some((s) => s.user_id === me.id)) return room;
    if (room.status !== 'lobby') throw new HttpError(400, 'La partida ya ha empezado.');
    if (room.settings.stake > me.balance) throw new HttpError(400, 'No tienes saldo suficiente para la apuesta de esta sala.');
    const free = room.seats.findIndex((s) => !s.user_id);
    if (free < 0) throw new HttpError(400, 'La sala está completa.');
    const seats = room.seats.map((s, i) => (i === free ? { user_id: me.id, name: me.display_name, bot: null } : s));
    if (await saveRoom(room, { seats })) return { ...room, seats, version: room.version + 1 };
  }
  throw new HttpError(409, 'La sala está muy concurrida, inténtalo otra vez.');
}

export async function leaveRoom(me: Profile, code: string) {
  const room = await getRoom(code);
  if (room.status !== 'lobby') throw new HttpError(400, 'No puedes salir de una partida empezada (si te vas, juega una máquina por ti).');
  if (room.host === me.id) {
    await supabaseAdmin().from('rooms').delete().eq('id', room.id);
    return;
  }
  const seats = room.seats.map((s) => (s.user_id === me.id ? { user_id: null, name: '', bot: null } : s));
  await saveRoom(room, { seats });
}

/** Máquinas de la sala (asientos sin persona). */
function botLevels(room: Room): (BotLevel | null)[] {
  return room.seats.map((s) => (s.user_id ? null : s.bot ?? room.settings.botLevel));
}

function seatNames(room: Room, clock?: Clock): string[] {
  let b = 0;
  return room.seats.map((s, i) => (s.user_id ? `${s.name}${clock?.dq[i] ? ' (descalificado)' : ''}` : `${BOT_NAMES[b++ % 3]}`));
}

export async function startRoom(me: Profile, code: string, botLevel?: BotLevel) {
  const room = await getRoom(code);
  if (room.host !== me.id) throw new HttpError(403, 'Solo quien creó la sala puede empezar.');
  if (room.status !== 'lobby') throw new HttpError(400, 'La partida ya ha empezado.');
  const settings = { ...room.settings, botLevel: botLevel && LEVELS.includes(botLevel) ? botLevel : room.settings.botLevel };
  const humans = room.seats.filter((s) => s.user_id);
  if (settings.stake > 0) {
    const { data } = await supabaseAdmin().from('profiles').select('id, display_name, balance').in('id', humans.map((h) => h.user_id));
    const poor = (data ?? []).filter((p) => Number(p.balance) < settings.stake).map((p) => p.display_name);
    if (poor.length) throw new HttpError(400, `Sin saldo suficiente: ${poor.join(', ')}`);
  }
  const seats = room.seats.map((s) => (s.user_id ? s : { user_id: null, name: '', bot: settings.botLevel }));
  const started: Room = { ...room, seats, settings };
  let g = newGame({ seed: Math.floor(Math.random() * 2 ** 31), totalHands: settings.totalHands, minPoints: settings.minPoints });
  g = runBots(g, botLevels(started));
  const clock = schedule(newClock(), g, botLevels(started), Date.now(), settings.turnSeconds);
  const db = supabaseAdmin();
  const { error } = await db.from('room_state').upsert({ room_id: room.id, state: g, version: 0, deadline: iso(clock.deadline), clock });
  if (error) throw new HttpError(500, 'No se pudo guardar la partida.');
  if (!(await saveRoom(room, { seats, settings, status: 'playing' }))) throw new HttpError(409, 'La sala cambió, vuelve a intentarlo.');
}

async function finishRoom(room: Room, g: GameState, clock: Clock) {
  const db = supabaseAdmin();
  const money = settleMoney(g.scores, room.settings.stake, room.settings.mode);
  // Descalificado: pierde la apuesta entera; lo que pierde de más se reparte entre los demás
  const stake = room.settings.stake;
  if (stake > 0) {
    for (let s = 0; s < 4; s++) {
      if (!clock.dq[s] || money[s] <= -stake) continue;
      const extra = money[s] + stake;
      money[s] = -stake;
      const others = [0, 1, 2, 3].filter((x) => !clock.dq[x]);
      others.forEach((x) => (money[x] = Math.round((money[x] + extra / others.length) * 100) / 100));
    }
  }
  const best = Math.max(...g.scores);
  for (let s = 0; s < 4; s++) {
    const uid = room.seats[s].user_id;
    if (!uid) continue;
    const { data: p } = await db.from('profiles').select('balance, games_played, games_won').eq('id', uid).single();
    if (!p) continue;
    await db.from('profiles').update({
      balance: Math.round((Number(p.balance) + money[s]) * 100) / 100,
      games_played: p.games_played + 1,
      games_won: p.games_won + (g.scores[s] === best ? 1 : 0),
    }).eq('id', uid);
    if (money[s] !== 0) await db.from('money_ledger').insert({ user_id: uid, room_id: room.id, amount: money[s], reason: `Partida ${room.code}` });
  }
  return { money, scores: g.scores };
}

type Mutation = { g: GameState; clock: Clock } | null;

/** Cambia el estado de la partida con control de versión (reintenta si hubo choque). */
async function mutateGame(code: string, fn: (room: Room, g: GameState, clock: Clock) => Mutation) {
  const db = supabaseAdmin();
  for (let attempt = 0; attempt < 4; attempt++) {
    const room = await getRoom(code);
    if (room.status !== 'playing') throw new HttpError(400, 'La partida no está en juego.');
    const st = await getState(room.id);
    if (!st) throw new HttpError(500, 'Falta el estado de la partida.');
    const res = fn(room, st.state, st.clock);
    if (!res) return;
    const { g: g2, clock } = res;
    const { data } = await db.from('room_state')
      .update({ state: g2, version: st.version + 1, deadline: iso(clock.deadline), clock })
      .eq('room_id', room.id).eq('version', st.version).select('room_id');
    if (!data || data.length === 0) continue; // otro jugador actuó a la vez: reintentar
    const patch: Partial<Room> = {};
    if (g2.finished && g2.hand.phase === 'ended') {
      patch.status = 'finished';
      patch.result = await finishRoom(room, g2, clock);
    }
    // Subir la versión de la sala avisa a todos por tiempo real
    for (let i = 0; i < 4; i++) {
      const fresh = i === 0 ? room : await getRoom(code);
      if (await saveRoom(fresh, patch)) break;
    }
    return;
  }
  throw new HttpError(409, 'Demasiados cambios a la vez, inténtalo otra vez.');
}

function seatOf(room: Room, me: Profile): number {
  const s = room.seats.findIndex((x) => x.user_id === me.id);
  if (s < 0) throw new HttpError(403, 'No estás en esta sala.');
  return s;
}

export async function playAction(me: Profile, code: string, action: Action) {
  await mutateGame(code, (room, g, clock) => {
    const seat = seatOf(room, me);
    if (clock.dq[seat]) throw new HttpError(403, 'Estás descalificado: una máquina juega por ti.');
    const now = Date.now();
    const charged = chargeAction(clock, seat, now, room.settings.turnSeconds);
    let next: GameState;
    try { next = applyAction(g, seat, action); } catch { throw new HttpError(400, 'Esa jugada ya no es posible.'); }
    const bots = botLevels(room);
    next = runBots(next, effectiveBots(bots, charged));
    return { g: next, clock: schedule(charged, next, bots, now, room.settings.turnSeconds) };
  });
}

export async function advanceHand(me: Profile, code: string) {
  await mutateGame(code, (room, g, clock) => {
    seatOf(room, me);
    if (g.hand.phase !== 'ended' || g.finished) return null;
    const bots = botLevels(room);
    const next = runBots(nextHand(g), effectiveBots(bots, clock));
    return { g: next, clock: schedule(clock, next, bots, Date.now(), room.settings.turnSeconds) };
  });
}

/** Se acabó un reloj: aviso y jugada automática, pasar en reclamos o siguiente mano. */
export async function tick(code: string) {
  const room = await getRoom(code);
  if (room.status !== 'playing') return;
  const st = await getState(room.id);
  if (!st?.clock.deadline || st.clock.deadline > Date.now()) return;
  await mutateGame(code, (r, g, clock) => {
    const res = applyTimeout(g, clock, botLevels(r), Date.now(), r.settings.turnSeconds);
    return res ? { g: res.g, clock: res.clock } : null;
  });
}

export async function roomView(me: Profile, code: string) {
  const room = await getRoom(code);
  const mySeat = room.seats.findIndex((s) => s.user_id === me.id);
  const base = {
    code: room.code,
    status: room.status,
    isHost: room.host === me.id,
    mySeat,
    settings: room.settings,
    pointValue: room.settings.mode === 'points' && room.settings.stake > 0 ? pointValueFor(room.settings.stake) : 0,
    seats: room.seats.map((s) => ({ name: s.user_id ? s.name : null, human: !!s.user_id, bot: s.bot })),
    names: seatNames(room),
    result: room.result,
    version: room.version,
    serverNow: Date.now(),
    turnSeconds: room.settings.turnSeconds,
    bankSeconds: CLOCK.bank,
  };
  if (room.status === 'lobby' || mySeat < 0) return { ...base, view: null, clock: null };
  const st = await getState(room.id);
  if (!st) return { ...base, view: null, clock: null };
  return { ...base, names: seatNames(room, st.clock), view: playerView(st.state, mySeat), clock: st.clock };
}

export async function myRooms(me: Profile) {
  const { data } = await supabaseAdmin().from('rooms').select('code, status, seats, settings, updated_at')
    .neq('status', 'finished').order('updated_at', { ascending: false }).limit(50);
  return (data ?? [])
    .filter((r) => (r.seats as Seat[]).some((s) => s.user_id === me.id))
    .map((r) => ({
      code: r.code,
      status: r.status,
      players: (r.seats as Seat[]).filter((s) => s.user_id).map((s) => s.name),
      stake: (r.settings as RoomSettings).stake,
    }));
}
