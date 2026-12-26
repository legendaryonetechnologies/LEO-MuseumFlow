import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  // Positive / Active
  'On Display': 'bg-verdigris-50 text-verdigris-700 border-verdigris-500/30 dark:bg-verdigris-700/20 dark:text-verdigris-100',
  Active: 'bg-verdigris-50 text-verdigris-700 border-verdigris-500/30 dark:bg-verdigris-700/20 dark:text-verdigris-100',
  Approved: 'bg-verdigris-50 text-verdigris-700 border-verdigris-500/30 dark:bg-verdigris-700/20 dark:text-verdigris-100',
  Completed: 'bg-verdigris-50 text-verdigris-700 border-verdigris-500/30 dark:bg-verdigris-700/20 dark:text-verdigris-100',
  'Checked In': 'bg-verdigris-50 text-verdigris-700 border-verdigris-500/30 dark:bg-verdigris-700/20 dark:text-verdigris-100',
  Returned: 'bg-verdigris-50 text-verdigris-700 border-verdigris-500/30 dark:bg-verdigris-700/20 dark:text-verdigris-100',
  Excellent: 'bg-verdigris-50 text-verdigris-700 border-verdigris-500/30 dark:bg-verdigris-700/20 dark:text-verdigris-100',
  Good: 'bg-emerald-50 text-emerald-700 border-emerald-500/30 dark:bg-emerald-900/25 dark:text-emerald-200',
  Open: 'bg-verdigris-50 text-verdigris-700 border-verdigris-500/30 dark:bg-verdigris-700/20 dark:text-verdigris-100',

  // Bronze / Pending / Transit
  Catalogued: 'bg-bronze-50 text-bronze-700 border-bronze-400/40 dark:bg-bronze-900/30 dark:text-bronze-200',
  'On Loan': 'bg-bronze-50 text-bronze-700 border-bronze-400/40 dark:bg-bronze-900/30 dark:text-bronze-200',
  'In Transit': 'bg-bronze-50 text-bronze-700 border-bronze-400/40 dark:bg-bronze-900/30 dark:text-bronze-200',
  Requested: 'bg-amber-50 text-amber-800 border-amber-400/40 dark:bg-amber-900/30 dark:text-amber-200',
  'Loan Pending': 'bg-amber-50 text-amber-800 border-amber-400/40 dark:bg-amber-900/30 dark:text-amber-200',
  'Under Review': 'bg-amber-50 text-amber-800 border-amber-400/40 dark:bg-amber-900/30 dark:text-amber-200',
  Scheduled: 'bg-sky-50 text-sky-800 border-sky-400/35 dark:bg-sky-900/30 dark:text-sky-200',
  Planned: 'bg-sky-50 text-sky-800 border-sky-400/35 dark:bg-sky-900/30 dark:text-sky-200',
  Issued: 'bg-sky-50 text-sky-800 border-sky-400/35 dark:bg-sky-900/30 dark:text-sky-200',
  Recorded: 'bg-sandstone-100 text-ink-700 border-sandstone-300 dark:bg-ink-800 dark:text-sandstone-200',
  Fair: 'bg-amber-50 text-amber-800 border-amber-400/40 dark:bg-amber-900/30 dark:text-amber-200',

  // Attention / Danger
  'Exception Open': 'bg-red-50 text-red-700 border-red-400/40 dark:bg-red-900/30 dark:text-red-200',
  'Attention Required': 'bg-red-50 text-red-700 border-red-400/40 dark:bg-red-900/30 dark:text-red-200',
  Fragile: 'bg-orange-50 text-orange-800 border-orange-400/40 dark:bg-orange-900/30 dark:text-orange-200',
  Rejected: 'bg-red-50 text-red-700 border-red-400/40 dark:bg-red-900/30 dark:text-red-200',
  Overdue: 'bg-red-50 text-red-700 border-red-400/40 dark:bg-red-900/30 dark:text-red-200',
  Voided: 'bg-red-50 text-red-700 border-red-400/40 dark:bg-red-900/30 dark:text-red-200',
  Reversed: 'bg-red-50 text-red-700 border-red-400/40 dark:bg-red-900/30 dark:text-red-200',

  // Neutral
  Draft: 'bg-sandstone-100 text-ink-600 border-sandstone-300 dark:bg-ink-800 dark:text-sandstone-300',
  'In Storage': 'bg-sandstone-100 text-ink-700 border-sandstone-300 dark:bg-ink-800 dark:text-sandstone-200',
  Closed: 'bg-sandstone-100 text-ink-600 border-sandstone-300 dark:bg-ink-800 dark:text-sandstone-300',
  Archived: 'bg-ink-100 text-ink-500 border-ink-200 dark:bg-ink-800 dark:text-ink-400',
  Cancelled: 'bg-ink-100 text-ink-500 border-ink-200 dark:bg-ink-800 dark:text-ink-400',
};

export const StatusBadge: React.FC<{ status: string; className?: string }> = ({
  status,
  className = '',
}) => {
  const style =
    STATUS_STYLES[status] ||
    'bg-sandstone-100 text-ink-700 border-sandstone-300 dark:bg-ink-800 dark:text-sandstone-200';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${style} ${className}`}
    >
      {status}
    </span>
  );
};
