import { HOUSEKEEPER, SHIFT_END } from '../data';
import { formatTime } from '../time';
import { Icon } from './Icon';

interface Props {
  now: number;
  doneCount: number;
  totalCount: number;
  onMenu: () => void;
}

export function Header({ now, doneCount, totalCount, onMenu }: Props) {
  // "1:00 PM" reads faster as "1 PM" in a line this short.
  const shiftEnd = formatTime(SHIFT_END).replace(':00', '');
  return (
    <header className="top">
      <div className="top-row">
        <span className="avatar" aria-hidden="true">
          {HOUSEKEEPER.initials}
        </span>
        <div className="top-titles">
          <div className="top-line">
            <h1>My rooms</h1>
            <time className="clock">{formatTime(now)}</time>
          </div>
          <p>
            {HOUSEKEEPER.name} · {HOUSEKEEPER.floor} · shift ends {shiftEnd}
          </p>
        </div>
        <button type="button" className="icon-btn" aria-label="Demo menu" onClick={onMenu}>
          <Icon name="more" size={22} />
        </button>
      </div>
      <div className="progress">
        <div className="progress-bar" aria-hidden="true">
          {Array.from({ length: totalCount }, (_, index) => (
            <span key={index} className={index < doneCount ? 'seg seg-on' : 'seg'} />
          ))}
        </div>
        <span className="progress-label">
          {doneCount} of {totalCount} done
        </span>
      </div>
    </header>
  );
}
