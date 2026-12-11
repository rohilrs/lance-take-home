import type { IssueKind, Room } from '../data';
import { ISSUE_LABEL } from '../labels';
import { Icon, type IconName } from './Icon';
import { Sheet } from './Sheet';

interface Props {
  room: Room;
  /** 'what' asks what is broken; 'send' asks for a photo and whether the room is usable. */
  step: 'what' | 'send';
  issue?: IssueKind;
  photo: boolean;
  onPickIssue: (issue: IssueKind) => void;
  onTogglePhoto: () => void;
  onSend: (blocksRoom: boolean) => void;
  onGuestCameBack: () => void;
  onBack: () => void;
  onClose: () => void;
}

const ISSUES: { issue: IssueKind; icon: IconName }[] = [
  { issue: 'ac', icon: 'snow' },
  { issue: 'leak', icon: 'drop' },
  { issue: 'toilet', icon: 'toilet' },
  { issue: 'lights', icon: 'bulb' },
  { issue: 'tv', icon: 'tv' },
  { issue: 'other', icon: 'help' },
];

// Reporting never stops the clean: the room stays exactly as it was while
// this sheet is open, and the timer on the card behind keeps running.
export function ReportSheet(props: Props) {
  const { room, step, issue, photo, onBack, onClose } = props;

  if (step === 'send' && issue) {
    return (
      <Sheet title={`${ISSUE_LABEL[issue]} in ${room.number}`} onBack={onBack} onClose={onClose}>
        <button
          type="button"
          className={photo ? 'photo photo-on' : 'photo'}
          aria-pressed={photo}
          onClick={props.onTogglePhoto}
        >
          {photo ? (
            <>
              <span className="photo-thumb" aria-hidden="true">
                <Icon name="camera" size={22} />
              </span>
              <span className="photo-text">
                <strong>Photo added</strong>
                <span>Tap to remove</span>
              </span>
              <Icon name="check" size={22} />
            </>
          ) : (
            <>
              <Icon name="camera" size={24} />
              <span className="photo-text">
                <strong>Add a photo</strong>
                <span>Optional</span>
              </span>
            </>
          )}
        </button>

        <p className="sheet-question">Can a guest still stay in this room?</p>
        <div className="sheet-actions">
          <button type="button" className="btn btn-primary" onClick={() => props.onSend(false)}>
            Yes, send to maintenance
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => props.onSend(true)}>
            No, block room &amp; send
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={`Problem in ${room.number}`} onBack={onBack} onClose={onClose}>
      <p className="sheet-lead">What's wrong?</p>
      <div className="tiles tiles-compact">
        {ISSUES.map(({ issue: kind, icon }) => (
          <button key={kind} type="button" className="tile" onClick={() => props.onPickIssue(kind)}>
            <Icon name={icon} size={28} />
            <strong>{ISSUE_LABEL[kind]}</strong>
          </button>
        ))}
      </div>
      {room.status === 'cleaning' && (
        <>
          <p className="sheet-or">Nothing broken?</p>
          <button type="button" className="option" onClick={props.onGuestCameBack}>
            <span className="option-main">
              <Icon name="person" size={24} />
              <span className="option-stack">
                Guest came back
                <span className="option-time">Pause the clean · back in 30 min</span>
              </span>
            </span>
          </button>
        </>
      )}
    </Sheet>
  );
}
