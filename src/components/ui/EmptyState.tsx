import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6">
    <div className="w-12 h-12 rounded-full bg-sandstone-100 dark:bg-ink-800 flex items-center justify-center text-bronze-600 dark:text-bronze-400 mb-3">
      <Inbox className="w-6 h-6" />
    </div>
    <h4 className="font-display text-lg font-semibold text-ink-900 dark:text-sandstone-100">{title}</h4>
    <p className="text-sm text-ink-500 dark:text-sandstone-400 max-w-sm mt-1">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
    <div>
      <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 dark:text-sandstone-50 tracking-tight leading-tight">
        {title}
      </h1>
      {subtitle && (
        <p className="text-sm text-ink-600 dark:text-sandstone-400 mt-0.5">{subtitle}</p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);
