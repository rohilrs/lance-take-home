import { LAST_ROOM_AT, type Room } from './data';
import { MIN, at } from './time';

// The ordering rule, in the words a housekeeper could repeat back:
//   1. Checkouts first, soonest arrival first. No arrival today counts as 5 PM.
//   2. Then stayovers whose guest is out right now.
//   3. Then the other stayovers.
//   Ties go to the lower room number, so she walks the corridor in order.
// A snoozed room is left out until its time is up, then slots back in by the
// same rule. Nothing has to "wake it up": the answer depends only on the clock.

/** A checkout with no arrival today is needed by 5 PM. */
export const NO_ARRIVAL_NEEDED_BY = at(17, 0);

/** Snoozed and not due back yet. A snoozed room with no return time counts as due,
 *  so a room can never get stuck out of sight. */
export function isWaiting(room: Room, now: number): boolean {
  return room.status === 'snoozed' && room.snoozeUntil !== undefined && now < room.snoozeUntil;
}

export function isGuestOut(room: Room, now: number): boolean {
  return room.type === 'stayover' && room.guestOutUntil !== undefined && now < room.guestOutUntil;
}

function isQueued(room: Room, now: number): boolean {
  return room.status === 'todo' || (room.status === 'snoozed' && !isWaiting(room, now));
}

/** Lower sorts first: [group, time within group]. */
function rank(room: Room, now: number): [number, number] {
  if (room.type === 'checkout') return [0, room.arrival ?? NO_ARRIVAL_NEEDED_BY];
  return [isGuestOut(room, now) ? 1 : 2, 0];
}

export function byPriority(now: number): (a: Room, b: Room) => number {
  return (a, b) => {
    const [groupA, timeA] = rank(a, now);
    const [groupB, timeB] = rank(b, now);
    return groupA - groupB || timeA - timeB || a.number - b.number;
  };
}

export interface Queue {
  /** The room being cleaned right now, if any. */
  current: Room | null;
  /** The one room to do next. Null while a room is being cleaned or nothing is ready. */
  upNext: Room | null;
  /** Everything after that, in order. */
  then: Room[];
  /** Snoozed rooms that are not due back yet, soonest return first. */
  later: Room[];
  /** Finished rooms, most recent first. */
  done: Room[];
}

export function orderQueue(rooms: readonly Room[], now: number): Queue {
  const current = rooms.find((room) => room.status === 'cleaning') ?? null;
  const ready = rooms.filter((room) => isQueued(room, now)).sort(byPriority(now));
  const later = rooms
    .filter((room) => isWaiting(room, now))
    .sort((a, b) => (a.snoozeUntil ?? 0) - (b.snoozeUntil ?? 0) || a.number - b.number);
  const done = rooms
    .filter((room) => room.status === 'done')
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0) || a.number - b.number);

  const upNext = current ? null : (ready[0] ?? null);
  const then = current ? ready : ready.slice(1);
  return { current, upNext, then, later, done };
}

/** Seconds spent cleaning so far, including time before a pause. */
export function elapsedSeconds(room: Room, now: number): number {
  const before = room.elapsedBefore ?? 0;
  if (room.status !== 'cleaning' || room.startedAt === undefined) return before;
  return before + Math.max(0, now - room.startedAt);
}

export type SnoozeOption ='30min' | '1hour' | 'last';

/** When a snoozed room comes back. */
export function snoozeUntil(option: SnoozeOption, now: number): number {
  if (option === '30min') return now + 30 * MIN;
  if (option === '1hour') return now + 60 * MIN;
  return LAST_ROOM_AT;
}
