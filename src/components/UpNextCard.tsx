import { useEffect, useRef } from 'react';
import type { Room } from '../data';
import { chipsFor, jobLabel } from '../labels';
import { elapsedSeconds } from '../queue';
import { formatDuration } from '../time';
import { Chips } from './Chip';
import { Icon } from './Icon';

interface Props {
  room: Room;
  now: number;
  onStart: () => void;
  onDone: () => void;
  onCantClean: () => void;
  onReport: () => void;
}

/** Taps on the main button are ignored for this long after it changes meaning. */
const DOUBLE_TAP_MS = 600;

// The one card that answers "what do I do now?". It has two faces: the next
// room to start, and the room being cleaned. Same place, same size, so her
// thumb never has to hunt for the main button.
export function UpNextCard({ room, now, onStart, onDone, onCantClean, onReport }: Props) {
  const cleaning = room.status === 'cleaning';

  // Start and Done share one spot on the screen, so a double tap on Start
  // would land on Done and finish the room. Remember when the button last
  // changed and ignore taps that come too soon after.
  const changedAt = useRef(0);
  useEffect(() => {
    changedAt.current = performance.now();
  }, [cleaning, room.number]);

  const onPrimary = () => {
    if (performance.now() - changedAt.current < DOUBLE_TAP_MS) return;
    if (cleaning) onDone();
    else onStart();
  };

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
        <button type="button" className="btn btn-primary" onClick={onPrimary}>
          {cleaning ? 'Done — room is clean' : `Start ${room.number}`}
        </button>
        <button type="button" className="btn btn-secondary" onClick={cleaning ? onReport : onCantClean}>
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
