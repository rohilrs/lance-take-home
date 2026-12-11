import { MIN, at } from './time';

export type RoomType = 'checkout' | 'stayover';
export type RoomStatus = 'todo' | 'cleaning' | 'snoozed' | 'done';
export type SnoozeReason = 'dnd' | 'guest-inside' | 'guest-back';
export type DoneKind = 'clean' | 'declined' | 'blocked';
export type IssueKind = 'ac' | 'leak' | 'toilet' | 'lights' | 'tv' | 'other';

export interface WorkOrder {
  id: string;
  issue: IssueKind;
  photo: boolean;
  /** true when the housekeeper said a guest cannot stay in the room */
  blocksRoom: boolean;
}

export interface Room {
  number: number;
  type: RoomType;
  bed: string;
  plannedMin: number;
  /** Checkouts only: when the next guest arrives. Missing means no arrival today. */
  arrival?: number;
  earlyCheckIn?: boolean;
  vip?: boolean;
  /** Stayovers only: the guest is out of the room until this time. */
  guestOutUntil?: number;
  note?: string;

  status: RoomStatus;
  /** Set together with status 'snoozed'. */
  snoozeUntil?: number;
  snoozeReason?: SnoozeReason;
  /** Set together with status 'cleaning'. */
  startedAt?: number;
  /** Seconds already spent before a pause ("Guest came back"). */
  elapsedBefore?: number;
  /** Set together with status 'done'. */
  doneAt?: number;
  doneKind?: DoneKind;
  workOrder?: WorkOrder;
}

export const HOUSEKEEPER = { name: 'Maya', initials: 'MC', floor: 'Floor 1' };
export const SUPERVISOR = 'Jordan';
export const MAINTENANCE = 'Sam';

/** The moment the demo opens. */
export const SHIFT_NOW = at(10, 52);
export const SHIFT_END = at(13, 0);
/** "Last thing before I leave": the latest a room can come back and still get done. */
export const LAST_ROOM_AT = SHIFT_END - 30 * MIN;

export const SEED_ROOMS: Room[] = [
  {
    number: 101,
    type: 'checkout',
    bed: 'King',
    plannedMin: 35,
    arrival: at(12, 30),
    earlyCheckIn: true,
    note: 'Front desk: guest is waiting in the lobby',
    status: 'todo',
  },
  {
    number: 102,
    type: 'stayover',
    bed: 'Queen',
    plannedMin: 20,
    status: 'done',
    doneAt: at(10, 5),
    doneKind: 'clean',
  },
  {
    number: 103,
    type: 'checkout',
    bed: 'King',
    plannedMin: 35,
    status: 'done',
    doneAt: at(10, 41),
    doneKind: 'clean',
  },
  {
    number: 104,
    type: 'checkout',
    bed: 'Two queens',
    plannedMin: 35,
    arrival: at(15, 0),
    note: 'Crib requested',
    status: 'todo',
  },
  {
    number: 105,
    type: 'stayover',
    bed: 'King',
    plannedMin: 20,
    guestOutUntil: at(13, 0),
    status: 'todo',
  },
  {
    number: 106,
    type: 'checkout',
    bed: 'Suite',
    plannedMin: 50,
    arrival: at(14, 0),
    vip: true,
    note: 'Add welcome amenity',
    status: 'todo',
  },
  { number: 107, type: 'stayover', bed: 'Queen', plannedMin: 20, status: 'todo' },
  {
    number: 108,
    type: 'stayover',
    bed: 'King',
    plannedMin: 20,
    note: 'Extra towels requested',
    status: 'todo',
  },
  { number: 110, type: 'checkout', bed: 'King', plannedMin: 35, status: 'todo' },
];
