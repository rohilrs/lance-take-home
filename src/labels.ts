import type { DoneKind, IssueKind, Room, SnoozeReason } from './data';
import type { IconName } from './components/Icon';
import { isGuestOut } from './queue';
import { HOUR, formatTime } from './time';

// Every word the housekeeper reads about a room is produced here, so the app
// speaks in one voice: plain words, never PMS codes.

export type ChipTone = 'red' | 'amber' | 'blue' | 'green' | 'neutral';

export interface ChipInfo {
  tone: ChipTone;
  icon: IconName;
  text: string;
}

/** An arrival closer than this is shown in red. */
export const ARRIVAL_SOON = 2 * HOUR;

export const SNOOZE_LABEL: Record<SnoozeReason, string> = {
  dnd: 'Do Not Disturb',
  'guest-inside': 'Guest is inside',
  'guest-back': 'Guest came back',
};

export const DONE_LABEL: Record<DoneKind, string> = {
  clean: 'Clean · waiting inspection',
  declined: 'Guest declined service',
  blocked: 'Blocked · maintenance called',
};

export const ISSUE_LABEL: Record<IssueKind, string> = {
  ac: 'AC/heat',
  leak: 'Leak/water',
  toilet: 'Toilet/drain',
  lights: 'Lights/power',
  tv: 'TV/Wi-Fi',
  other: 'Something else',
};

/** The wrench chip a room carries, wherever it appears, once a problem is reported. */
export function workOrderChip(room: Room): ChipInfo | null {
  if (!room.workOrder) return null;
  const what = room.workOrder.issue === 'other' ? 'Problem' : ISSUE_LABEL[room.workOrder.issue];
  return { tone: 'neutral', icon: 'wrench', text: `${what} reported` };
}

/** "Checkout clean · King" */
export function jobName(room: Room): string {
  const job = room.type === 'checkout' ? 'Checkout clean' : 'Stayover refresh';
  return `${job} · ${room.bed}`;
}

/** "~35 min" */
export function plannedLabel(room: Room): string {
  return `~${room.plannedMin} min`;
}

/** "Checkout clean · King · ~35 min" */
export function jobLabel(room: Room): string {
  return `${jobName(room)} · ${plannedLabel(room)}`;
}

/** The reasons this room sits where it does in the queue, most important first. */
export function chipsFor(room: Room, now: number): ChipInfo[] {
  const chips: ChipInfo[] = [];

  if (room.type === 'checkout') {
    if (room.arrival === undefined) {
      chips.push({ tone: 'neutral', icon: 'clock', text: 'No arrival today' });
    } else if (room.arrival <= now) {
      chips.push({ tone: 'red', icon: 'clock', text: `Guest was due ${formatTime(room.arrival)}` });
    } else {
      const soon = room.arrival - now < ARRIVAL_SOON;
      const early = room.earlyCheckIn ? ' (early)' : '';
      chips.push({
        tone: soon ? 'red' : 'amber',
        icon: 'clock',
        text: `Guest arrives ${formatTime(room.arrival)}${early}`,
      });
    }
  } else if (isGuestOut(room, now)) {
    chips.push({
      tone: 'green',
      icon: 'out',
      text: `Guest out till ${formatTime(room.guestOutUntil!)}`,
    });
  } else {
    chips.push({ tone: 'neutral', icon: 'bed', text: 'Guest staying' });
  }

  if (room.vip) chips.push({ tone: 'blue', icon: 'star', text: 'VIP' });

  // A snoozed room that is back in the queue says why it was skipped earlier.
  if (room.status === 'snoozed' && room.snoozeReason) {
    chips.push({ tone: 'neutral', icon: 'repeat', text: `Was: ${SNOOZE_LABEL[room.snoozeReason]}` });
  }

  const wrench = workOrderChip(room);
  if (wrench) chips.push(wrench);

  return chips;
}
