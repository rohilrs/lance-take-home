import { SEED_ROOMS, SHIFT_NOW, type Room } from './data';
import { MIN, at } from './time';

// Development only: `?preview=cleaning` opens the app in a state that later
// steps reach by tapping. Used by scripts/shots.mjs to photograph every state.

function patch(changes: Record<number, Partial<Room>>): Room[] {
  return SEED_ROOMS.map((room) => ({ ...room, ...changes[room.number] }));
}

const done = (hour: number, minute: number, doneKind: Room['doneKind'] = 'clean'): Partial<Room> => ({
  status: 'done',
  doneAt: at(hour, minute),
  doneKind,
});

export const PREVIEWS: Record<string, () => Room[]> = {
  cleaning: () => patch({ 101: { status: 'cleaning', startedAt: SHIFT_NOW - (6 * MIN + 12) } }),
  later: () =>
    patch({
      106: { status: 'snoozed', snoozeUntil: at(11, 22), snoozeReason: 'dnd' },
      107: { status: 'snoozed', snoozeUntil: at(11, 52), snoozeReason: 'guest-inside' },
      108: done(10, 50, 'declined'),
    }),
  waiting: () =>
    patch({
      101: done(10, 44),
      104: done(10, 46),
      106: done(10, 47),
      110: done(10, 48, 'blocked'),
      107: done(10, 49),
      108: done(10, 50, 'declined'),
      105: { status: 'snoozed', snoozeUntil: at(11, 22), snoozeReason: 'guest-inside' },
    }),
  alldone: () =>
    patch({
      101: done(10, 44),
      104: done(10, 46),
      105: done(10, 51),
      106: done(10, 47),
      107: done(10, 49),
      108: done(10, 50, 'declined'),
      110: done(10, 48),
    }),
};
