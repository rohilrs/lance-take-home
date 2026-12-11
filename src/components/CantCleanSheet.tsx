import { LAST_ROOM_AT, type Room } from '../data';
import { snoozeUntil, type SnoozeOption } from '../queue';
import { formatTime } from '../time';
import { Icon, type IconName } from './Icon';
import { Sheet } from './Sheet';

interface Props {
  room: Room;
  now: number;
  /** 'why' asks what is stopping her; 'when' asks when to come back. */
  step: 'why' | 'when';
  onDoNotDisturb: () => void;
  onGuestInside: () => void;
  onComeBack: (option: SnoozeOption) => void;
  onGuestSaidNo: () => void;
  onBroken: () => void;
  onBack: () => void;
  onClose: () => void;
}

interface Tile {
  icon: IconName;
  label: string;
  /** What will happen, so no tile needs an "are you sure?". */
  hint: string;
  onPick: () => void;
}

// The new feature. Today these four situations end up as a typed note or under
// "More actions"; here each is one large tile that also does the follow-up.
export function CantCleanSheet(props: Props) {
  const { room, now, step, onBack, onClose } = props;

  if (step === 'when') {
    const options: { option: SnoozeOption; label: string }[] = [
      { option: '30min', label: 'In 30 min' },
      { option: '1hour', label: 'In 1 hour' },
    ];
    // Once it is 12:30 there is no "last thing" left to offer.
    if (now < LAST_ROOM_AT) options.push({ option: 'last', label: 'Last thing before I leave' });

    return (
      <Sheet title={`Come back to ${room.number}`} onBack={onBack} onClose={onClose}>
        <p className="sheet-lead">Guest is inside. When should it come back?</p>
        <div className="options">
          {options.map(({ option, label }) => (
            <button key={option} type="button" className="option" onClick={() => props.onComeBack(option)}>
              <span>{label}</span>
              <span className="option-time">{formatTime(snoozeUntil(option, now))}</span>
            </button>
          ))}
        </div>
      </Sheet>
    );
  }

  const tiles: Tile[] = [
    { icon: 'dnd', label: 'Do Not Disturb', hint: 'Back in 30 min', onPick: props.onDoNotDisturb },
    { icon: 'person', label: 'Guest is inside', hint: 'Pick a time', onPick: props.onGuestInside },
    { icon: 'no', label: 'Guest said no', hint: 'No service today', onPick: props.onGuestSaidNo },
    { icon: 'wrench', label: "Something's broken", hint: 'Tell maintenance', onPick: props.onBroken },
  ];

  return (
    <Sheet title={`Can't clean ${room.number}`} onBack={onBack} onClose={onClose}>
      <p className="sheet-lead">What's stopping you?</p>
      <div className="tiles">
        {tiles.map((tile) => (
          <button key={tile.label} type="button" className="tile" onClick={tile.onPick}>
            <Icon name={tile.icon} size={30} />
            <strong>{tile.label}</strong>
            <span>{tile.hint}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
