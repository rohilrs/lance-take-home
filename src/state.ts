import { SEED_ROOMS, SHIFT_NOW, SUPERVISOR, type Room, type SnoozeReason } from './data';
import { elapsedSeconds, orderQueue, snoozeUntil, type SnoozeOption } from './queue';
import { formatTime } from './time';

/** Which bottom sheet is open. */
export type Sheet =
  | { kind: 'room'; room: number }
  /** `viaRoom`: opened from the room sheet, so the back arrow returns there. */
  | { kind: 'cant'; room: number; step: 'why' | 'when'; viaRoom: boolean };

export interface Toast {
  id: number;
  title: string;
  detail?: string;
  /** The rooms as they were before the change. Present when the change can be undone. */
  undo?: Room[];
}

export interface State {
  rooms: Room[];
  /** The simulated clock, in seconds since midnight. Never rewound by Undo. */
  now: number;
  sheet: Sheet | null;
  toast: Toast | null;
  /** Counts toasts so each one gets its own id and its own 6 seconds. */
  toastCount: number;
}

export type Action =
  | { type: 'tick'; seconds: number }
  | { type: 'start'; room: number }
  | { type: 'done'; room: number }
  | { type: 'snooze'; room: number; reason: SnoozeReason; option: SnoozeOption }
  | { type: 'decline'; room: number }
  | { type: 'undo' }
  | { type: 'dismissToast'; id: number }
  | { type: 'openSheet'; sheet: Sheet }
  | { type: 'closeSheet' };

export function initialState(rooms: Room[] = SEED_ROOMS): State {
  return { rooms, now: SHIFT_NOW, sheet: null, toast: null, toastCount: 0 };
}

/**
 * Every change to the rooms goes through here. It closes any open sheet and
 * shows a toast that holds the previous rooms, so one tap on Undo puts
 * everything back exactly. There are no confirmation dialogs anywhere.
 */
function change(state: State, rooms: Room[], title: string, detail?: string): State {
  const id = state.toastCount + 1;
  return {
    ...state,
    rooms,
    sheet: null,
    toast: { id, title, detail, undo: state.rooms },
    toastCount: id,
  };
}

function replaceRoom(rooms: Room[], next: Room): Room[] {
  return rooms.map((room) => (room.number === next.number ? next : room));
}

/** "Up next: 106", so the toast answers "what now?" before she looks up. */
function whatsNext(rooms: Room[], now: number): string {
  const queue = orderQueue(rooms, now);
  if (queue.upNext) return `Up next: ${queue.upNext.number}`;
  return queue.later.length > 0 ? 'Nothing else is ready yet' : 'All rooms done';
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'tick':
      return { ...state, now: state.now + action.seconds };

    case 'start': {
      const room = state.rooms.find((candidate) => candidate.number === action.room);
      const busy = state.rooms.some((candidate) => candidate.status === 'cleaning');
      // One room at a time, and only a waiting room can be started.
      if (!room || busy || (room.status !== 'todo' && room.status !== 'snoozed')) return state;
      const started: Room = {
        ...room,
        status: 'cleaning',
        startedAt: state.now,
        snoozeUntil: undefined,
        snoozeReason: undefined,
      };
      return change(state, replaceRoom(state.rooms, started), `${room.number} started`, 'Timer is running');
    }

    case 'done': {
      const room = state.rooms.find((candidate) => candidate.number === action.room);
      if (!room || room.status !== 'cleaning') return state;
      const finished: Room = {
        ...room,
        status: 'done',
        doneAt: state.now,
        doneKind: 'clean',
        elapsedBefore: elapsedSeconds(room, state.now),
        startedAt: undefined,
      };
      const rooms = replaceRoom(state.rooms, finished);
      return change(state, rooms, `${room.number} is clean`, whatsNext(rooms, state.now));
    }

    case 'snooze': {
      const room = state.rooms.find((candidate) => candidate.number === action.room);
      if (!room || room.status === 'done') return state;
      const until = snoozeUntil(action.option, state.now);
      const snoozed: Room = {
        ...room,
        status: 'snoozed',
        snoozeUntil: until,
        snoozeReason: action.reason,
        // A room snoozed mid-clean keeps the time already spent on it.
        elapsedBefore: elapsedSeconds(room, state.now) || undefined,
        startedAt: undefined,
      };
      return change(
        state,
        replaceRoom(state.rooms, snoozed),
        `${room.number} moved to later`,
        `Back at ${formatTime(until)} · ${SUPERVISOR} notified`,
      );
    }

    case 'decline': {
      const room = state.rooms.find((candidate) => candidate.number === action.room);
      if (!room || (room.status !== 'todo' && room.status !== 'snoozed')) return state;
      const declined: Room = {
        ...room,
        status: 'done',
        doneAt: state.now,
        doneKind: 'declined',
        snoozeUntil: undefined,
        snoozeReason: undefined,
      };
      const rooms = replaceRoom(state.rooms, declined);
      return change(state, rooms, `${room.number}: no service today`, whatsNext(rooms, state.now));
    }

    case 'undo': {
      if (!state.toast?.undo) return state;
      const id = state.toastCount + 1;
      return { ...state, rooms: state.toast.undo, toast: { id, title: 'Undone' }, toastCount: id };
    }

    case 'dismissToast':
      // A stale timer from an older toast must not close a newer one.
      return state.toast?.id === action.id ? { ...state, toast: null } : state;

    case 'openSheet':
      return { ...state, sheet: action.sheet };

    case 'closeSheet':
      return state.sheet ? { ...state, sheet: null } : state;
  }
}
