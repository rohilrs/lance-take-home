import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

interface Props {
  title: string;
  onClose: () => void;
  /** Where the back arrow goes. Without a previous step it closes the sheet. */
  onBack?: () => void;
  children: ReactNode;
}

// A bottom sheet keeps the list visible behind it, so she never loses her
// place. Every sheet has a back arrow and an ✕, and also closes on a tap on
// the dimmed area or the Escape key.
export function Sheet({ title, onClose, onBack, children }: Props) {
  const panel = useRef<HTMLDivElement>(null);

  // Move keyboard and screen-reader focus into the sheet when it opens.
  // preventScroll: the sheet slides in from below the screen edge, and a plain
  // focus() would scroll the whole phone frame up to meet it.
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}>
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-head">
          <button type="button" className="icon-btn" aria-label="Back" onClick={onBack ?? onClose}>
            <Icon name="left" size={22} />
          </button>
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
    </>
  );
}
