import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useMuseumStore } from '../../store/useMuseumStore';

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const STYLES = {
  success: 'border-verdigris-500/40 bg-white dark:bg-ink-900 text-verdigris-700 dark:text-verdigris-100',
  error: 'border-red-500/40 bg-white dark:bg-ink-900 text-red-700 dark:text-red-200',
  warning: 'border-amber-500/40 bg-white dark:bg-ink-900 text-amber-800 dark:text-amber-200',
  info: 'border-bronze-500/40 bg-white dark:bg-ink-900 text-bronze-700 dark:text-bronze-200',
};

export const ToastContainer: React.FC = () => {
  const toasts = useMuseumStore((s) => s.toasts);
  const dismissToast = useMuseumStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm px-4 sm:px-0 no-print">
      {toasts.map((t) => {
        const Icon = ICONS[t.type];
        return (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 p-3.5 rounded-xl border shadow-elevated ${STYLES[t.type]}`}
            role="status"
          >
            <Icon className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-ink-900 dark:text-sandstone-50">{t.title}</p>
              {t.description && (
                <p className="text-xs text-ink-600 dark:text-sandstone-300 mt-0.5">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-ink-400 hover:text-ink-700 dark:hover:text-sandstone-100"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
