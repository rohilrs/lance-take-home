import type { DoneKind, Room, SnoozeReason } from './data';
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

  return chips;
}
