import React, { useEffect, useRef } from 'react';
import { AlertIcon } from './Icons.jsx';

export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Replace Content',
  cancelLabel = 'Keep Current Text',
  onConfirm,
  onCancel
}) {
  const confirmBtnRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    confirmBtnRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="modal-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-desc"
        data-testid="confirm-overwrite-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span className="modal-alert-icon">
            <AlertIcon size={20} />
          </span>
          <h2 id="confirm-modal-title" className="modal-title">
            {title}
          </h2>
        </div>
        <p id="confirm-modal-desc" className="modal-body">
          {message}
        </p>
        <div className="modal-actions">
          <button
            type="button"
            className="btn-outline-purple"
            onClick={onCancel}
            data-testid="confirm-modal-cancel"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            className="btn-gradient-compare"
            onClick={onConfirm}
            data-testid="confirm-modal-accept"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
