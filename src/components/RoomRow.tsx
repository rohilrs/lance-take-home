import type { Room } from '../data';
import {
  DONE_LABEL,
  SNOOZE_LABEL,
  chipsFor,
  jobName,
  plannedLabel,
  workOrderChip,
} from '../labels';
import { formatTime } from '../time';
import { Chips } from './Chip';
import { Icon } from './Icon';

/** A waiting room in the "Then" list. The whole row is one tap target. */
export function RoomRow({ room, now, onOpen }: { room: Room; now: number; onOpen: () => void }) {
  return (
    <li>
      <button type="button" className="row row-tap" onClick={onOpen}>
        <span className="row-num">{room.number}</span>
        <span className="row-body">
          <span className="row-title">{jobName(room)}</span>
          <Chips chips={chipsFor(room, now)} />
        </span>
        <span className="row-mins">{plannedLabel(room)}</span>
      </button>
    </li>
  );
}

/** A snoozed room in "Come back later": why it was skipped and when it returns. */
export function LaterRow({ room, onTryNow }: { room: Room; onTryNow: () => void }) {
  const wrench = workOrderChip(room);
  return (
    <li className="row">
      <span className="row-num">{room.number}</span>
      <span className="row-body">
        <span className="row-title">
          {room.snoozeReason ? SNOOZE_LABEL[room.snoozeReason] : 'Skipped for now'}
        </span>
        {room.snoozeUntil !== undefined && (
          <span className="row-sub">Back at {formatTime(room.snoozeUntil)}</span>
        )}
        {wrench && <Chips chips={[wrench]} />}
      </span>
      <button type="button" className="btn btn-small" onClick={onTryNow}>
        Try now
      </button>
    </li>
  );
}

/** A finished room in "Done today". */
export function DoneRow({ room }: { room: Room }) {
  const kind = room.doneKind ?? 'clean';
  const wrench = workOrderChip(room);
  return (
    <li className="row row-done">
      <span className="row-num">{room.number}</span>
      <span className="row-body">
        <span className="row-title">
          {kind === 'clean' && <Icon name="check" size={16} />}
          {DONE_LABEL[kind]}
        </span>
        {room.doneAt !== undefined && <time className="row-sub">{formatTime(room.doneAt)}</time>}
        {wrench && <Chips chips={[wrench]} />}
      </span>
    </li>
  );
}
