import { useEffect } from 'react';
import type { Toast as ToastInfo } from '../state';
import { Icon } from './Icon';

/** How long an undoable toast stays, in milliseconds. */
export const UNDO_MS = 6000;
const PLAIN_MS = 2500;

interface Props {
  toast: ToastInfo;
  onUndo: () => void;
  onDismiss: (id: number) => void;
}

// The toast replaces every "Are you sure?" in the app: the change happens at
// once, and for 6 seconds one tap takes it back.
export function Toast({ toast, onUndo, onDismiss }: Props) {
  const canUndo = toast.undo !== undefined;

  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), canUndo ? UNDO_MS : PLAIN_MS);
    return () => window.clearTimeout(timer);
  }, [toast.id, canUndo, onDismiss]);

  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast-mark" aria-hidden="true">
        <Icon name="check" size={20} />
      </span>
      <span className="toast-text">
        <strong>{toast.title}</strong>
        {toast.detail && <span>{toast.detail}</span>}
      </span>
      {canUndo && (
        <button type="button" className="toast-undo" onClick={onUndo}>
          Undo
        </button>
      )}
      {/* The key restarts the countdown bar for each new toast. */}
      {canUndo && <span key={toast.id} className="toast-bar" aria-hidden="true" />}
    </div>
  );
}
