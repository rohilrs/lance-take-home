import { MIN, formatTime } from '../time';
import { Sheet } from './Sheet';

interface Props {
  now: number;
  onSkip: () => void;
  onReset: () => void;
  onClose: () => void;
}

/** How far "Skip ahead" moves the simulated clock. */
export const SKIP_SECONDS = 30 * MIN;

// Not part of the product. These two controls exist so a reviewer can watch
// snoozed rooms come back without waiting half an hour.
export function DemoSheet({ now, onSkip, onReset, onClose }: Props) {
  return (
    <Sheet title="Demo controls" onClose={onClose}>
      <p className="demo-flag">For the walkthrough only · not part of the app</p>
      <div className="options">
        <button type="button" className="option" onClick={onSkip}>
          <span>Skip ahead 30 minutes</span>
          <span className="option-time">to {formatTime(now + SKIP_SECONDS)}</span>
        </button>
        <button type="button" className="option" onClick={onReset}>
          <span>Reset shift</span>
          <span className="option-time">back to 10:52 AM</span>
        </button>
      </div>
    </Sheet>
  );
}
