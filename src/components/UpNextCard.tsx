import type { Room } from '../data';
import { chipsFor, jobLabel } from '../labels';
import { elapsedSeconds } from '../queue';
import { formatDuration } from '../time';
import { Chips } from './Chip';
import { Icon } from './Icon';

interface Props {
  room: Room;
  now: number;
}

// The one card that answers "what do I do now?". It has two faces: the next
// room to start, and the room being cleaned. Same place, same size, so her
// thumb never has to hunt for the main button.
export function UpNextCard({ room, now }: Props) {
  const cleaning = room.status === 'cleaning';
  return (
    <section
      className={cleaning ? 'upnext upnext-cleaning' : 'upnext'}
      aria-label={cleaning ? 'Cleaning now' : 'Up next'}
    >
      <div className="upnext-head">
        <span className="upnext-label">
          {cleaning && <span className="dot" aria-hidden="true" />}
          {cleaning ? 'Cleaning now' : 'Up next'}
        </span>
        {cleaning && (
          <span className="timer">
            <strong>{formatDuration(elapsedSeconds(room, now))}</strong> / ~{room.plannedMin} min
          </span>
        )}
      </div>

      <h2 className="upnext-number">{room.number}</h2>
      <p className="upnext-job">{jobLabel(room)}</p>
      <Chips chips={chipsFor(room, now)} />

      {room.note && (
        <p className="note">
          <Icon name="note" size={18} />
          <span>{room.note}</span>
        </p>
      )}

      <div className="upnext-actions">
        <button type="button" className="btn btn-primary">
          {cleaning ? 'Done — room is clean' : `Start ${room.number}`}
        </button>
        <button type="button" className="btn btn-secondary">
          {cleaning ? 'Report a problem' : "Can't get in / can't clean"}
        </button>
      </div>
    </section>
  );
}

/** Shown in the same slot when there is no room to offer. */
export function EmptyCard({ nextBack }: { nextBack: string | null }) {
  return (
    <section className="upnext upnext-empty" aria-label="Up next">
      <span className="empty-mark" aria-hidden="true">
        <Icon name={nextBack ? 'clock' : 'check'} size={28} />
      </span>
      <h2 className="empty-title">{nextBack ? 'Nothing to clean right now' : 'All rooms done'}</h2>
      <p className="upnext-job">{nextBack ?? 'Nice work, Maya. Nothing left on your list.'}</p>
    </section>
  );
}
