import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ICONS = {
  success: CheckCircle2,
  info: Info,
  error: AlertCircle,
};

export function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const tone = toast.tone || 'success';
  const Icon = ICONS[tone] || CheckCircle2;
  return (
    <div className={`toast toast-${tone}`} role="status" aria-live="polite" data-testid="toast">
      <span className="toast-icon" aria-hidden="true">
        <Icon size={19} />
      </span>
      <span className="toast-message">{toast.message}</span>
      <button type="button" className="toast-close" onClick={onDismiss} aria-label="Zamknij powiadomienie">
        <X size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
