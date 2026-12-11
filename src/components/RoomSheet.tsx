import type { Room } from '../data';
import { chipsFor, jobLabel } from '../labels';
import { Chips } from './Chip';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

interface Props {
  room: Room;
  now: number;
  /** The room being cleaned right now, if any. Only one room at a time. */
  busyWith: Room | null;
  onStart: () => void;
  onCantClean: () => void;
  onBack: () => void;
  onClose: () => void;
}

/** Opened by tapping a row in "Then": the same facts and buttons as the big card. */
export function RoomSheet({ room, now, busyWith, onStart, onCantClean, onBack, onClose }: Props) {
  return (
    <Sheet title={`Room ${room.number}`} onBack={onBack} onClose={onClose}>
      <p className="sheet-job">{jobLabel(room)}</p>
      <Chips chips={chipsFor(room, now)} />
      {room.note && (
        <p className="note">
          <Icon name="note" size={18} />
          <span>{room.note}</span>
        </p>
      )}
      <div className="sheet-actions">
        {busyWith ? (
          <button type="button" className="btn btn-primary" disabled>
            Finish {busyWith.number} first
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={onStart}>
            Start {room.number}
          </button>
        )}
        <button type="button" className="btn btn-secondary" onClick={onCantClean}>
          Can't get in / can't clean
        </button>
      </div>
    </Sheet>
  );
}
