import { useEffect, useId, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui';

export interface AdminConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDanger?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible native `<dialog>` confirmation modal for destructive admin actions.
 */
export function AdminConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDanger = true,
  isLoading = false,
  onConfirm,
  onCancel,
}: AdminConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!isLoading) onCancel();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !isLoading) {
          onCancel();
        }
      }}
      className="m-auto w-full max-w-md rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-0 text-brand-dark shadow-2xl backdrop:bg-black/60"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600"
              aria-hidden="true"
            >
              <AlertTriangle className="size-5" />
            </span>
            <h2 id={titleId} className="text-lg font-bold text-brand-dark">
              {title}
            </h2>
          </div>

          <button
            type="button"
            disabled={isLoading}
            aria-label="Close dialog"
            onClick={onCancel}
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface-light hover:text-brand-dark"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-ink-muted">{description}</p>

        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <Button variant="outline" size="sm" disabled={isLoading} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            variant={isDanger ? 'dark' : 'primary'}
            size="sm"
            isLoading={isLoading}
            onClick={onConfirm}
            className={isDanger ? 'bg-red-600 text-white hover:bg-red-700' : undefined}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
