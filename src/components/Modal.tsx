import { useEffect, type ReactNode } from 'react';

interface ModalProps {
  children: ReactNode;
  onClose?: () => void;
  className?: string;
  labelledBy?: string;
  testId?: string;
  dismissible?: boolean;
}

export function Modal({
  children,
  onClose,
  className = '',
  labelledBy,
  testId,
  dismissible = true,
}: ModalProps) {
  useEffect(() => {
    if (!onClose || !dismissible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, dismissible]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (dismissible && onClose && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`modal ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        data-testid={testId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
