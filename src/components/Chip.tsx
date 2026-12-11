import type { ChipInfo } from '../labels';
import { Icon } from './Icon';

// Colour is never the only signal: every chip carries an icon and its text.
export function Chip({ chip }: { chip: ChipInfo }) {
  return (
    <span className={`chip chip-${chip.tone}`}>
      <Icon name={chip.icon} size={15} />
      {chip.text}
    </span>
  );
}

export function Chips({ chips }: { chips: ChipInfo[] }) {
  if (chips.length === 0) return null;
  return (
    <span className="chips">
      {chips.map((chip) => (
        <Chip key={chip.text} chip={chip} />
      ))}
    </span>
  );
}
