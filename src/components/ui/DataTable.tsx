import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { EmptyState } from './EmptyState';

export interface ColumnDef<T> {
  key: string;
  header: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  defaultHidden?: boolean;
  className?: string;
}

interface DataTableProps<T extends { id: string }> {
  data: T[];
  columns: ColumnDef<T>[];
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  filters?: React.ReactNode;
  bulkActions?: (selectedIds: string[], clear: () => void) => React.ReactNode;
  pageSize?: number;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  selectable?: boolean;
  toolbarRight?: React.ReactNode;
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  searchPlaceholder = 'Search records…',
  searchFilter,
  filters,
  bulkActions,
  pageSize = 8,
  onRowClick,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction,
  selectable = false,
  toolbarRight,
}: DataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showColMenu, setShowColMenu] = useState(false);
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(
    () => new Set(columns.filter((c) => c.defaultHidden).map((c) => c.key))
  );

  const visibleCols = useMemo(
    () => columns.filter((c) => !hiddenCols.has(c.key)),
    [columns, hiddenCols]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = q && searchFilter ? data.filter((r) => searchFilter(r, q)) : data;

    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col && col.sortValue) {
        const fn = col.sortValue;
        list = [...list].sort((a, b) => {
          const av = fn(a);
          const bv = fn(b);
          const cmp =
            typeof av === 'number' && typeof bv === 'number'
              ? av - bv
              : String(av).localeCompare(String(bv));
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return list;
  }, [data, query, searchFilter, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const toggleAll = () => {
    if (pageRows.every((r) => selected.has(r.id))) {
      const next = new Set(selected);
      pageRows.forEach((r) => next.delete(r.id));
      setSelected(next);
    } else {
      const next = new Set(selected);
      pageRows.forEach((r) => next.add(r.id));
      setSelected(next);
    }
  };

  const toggleOne = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const toggleCol = (key: string) => {
    const next = new Set(hiddenCols);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setHiddenCols(next);
  };

  return (
    <div className="museum-card overflow-hidden">
      {/* Toolbar */}
      <div className="p-3.5 border-b border-sandstone-200 dark:border-ink-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {searchFilter && (
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                className="museum-input pl-9 py-1.5"
              />
            </div>
          )}
          {filters}
        </div>
        <div className="flex items-center gap-2 shrink-0 relative">
          {toolbarRight}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowColMenu((v) => !v)}
              className="btn-secondary py-1.5 px-2.5 text-xs"
              title="Toggle visible columns"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Columns</span>
            </button>
            {showColMenu && (
              <div className="absolute right-0 mt-1.5 w-48 museum-card p-2 z-20 shadow-elevated">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400 px-2 pb-1">
                  Visible Columns
                </p>
                {columns.map((c) => (
                  <label
                    key={c.key}
                    className="flex items-center gap-2 px-2 py-1 rounded hover:bg-sandstone-100 dark:hover:bg-ink-800 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={!hiddenCols.has(c.key)}
                      onChange={() => toggleCol(c.key)}
                      className="rounded border-sandstone-300 text-bronze-600 focus:ring-bronze-500"
                    />
                    <span>{c.header}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bulk actions bar */}
      {selectable && selected.size > 0 && bulkActions && (
        <div className="px-4 py-2 bg-bronze-50 dark:bg-bronze-900/25 border-b border-bronze-200 dark:border-bronze-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-bronze-800 dark:text-bronze-200">
            {selected.size} record(s) selected
          </span>
          <div className="flex items-center gap-2">
            {bulkActions(Array.from(selected), () => setSelected(new Set()))}
            <button
              type="button"
              className="btn-ghost text-xs py-1"
              onClick={() => setSelected(new Set())}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      {pageRows.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="bg-sandstone-50/80 dark:bg-ink-950/60">
              <tr>
                {selectable && (
                  <th className="museum-table-th w-10">
                    <input
                      type="checkbox"
                      checked={pageRows.length > 0 && pageRows.every((r) => selected.has(r.id))}
                      onChange={toggleAll}
                      className="rounded border-sandstone-300 text-bronze-600 focus:ring-bronze-500"
                      aria-label="Select page rows"
                    />
                  </th>
                )}
                {visibleCols.map((col) => (
                  <th
                    key={col.key}
                    className={`museum-table-th ${col.sortable ? 'cursor-pointer hover:text-ink-800 dark:hover:text-sandstone-100' : ''} ${col.className ?? ''}`}
                    onClick={() => col.sortable && toggleSort(col.key)}
                  >
                    <div className="inline-flex items-center gap-1">
                      <span>{col.header}</span>
                      {col.sortable && (
                        <ArrowUpDown
                          className={`w-3 h-3 ${sortKey === col.key ? 'text-bronze-600' : 'opacity-40'}`}
                        />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-sandstone-100 dark:divide-ink-800/70">
              {pageRows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row)}
                  className={`transition-colors ${
                    onRowClick ? 'cursor-pointer hover:bg-sandstone-50/90 dark:hover:bg-ink-800/50' : ''
                  } ${selected.has(row.id) ? 'bg-bronze-50/50 dark:bg-bronze-900/15' : ''}`}
                >
                  {selectable && (
                    <td
                      className="museum-table-td w-10"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(row.id)}
                        onChange={() => toggleOne(row.id)}
                        className="rounded border-sandstone-300 text-bronze-600 focus:ring-bronze-500"
                        aria-label="Select row"
                      />
                    </td>
                  )}
                  {visibleCols.map((col) => (
                    <td key={col.key} className={`museum-table-td ${col.className ?? ''}`}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {filtered.length > 0 && (
        <div className="px-4 py-2.5 border-t border-sandstone-200 dark:border-ink-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-500 dark:text-sandstone-400">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of{' '}
            {filtered.length} record(s)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary py-1 px-2 text-xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-medium text-ink-700 dark:text-sandstone-200">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary py-1 px-2 text-xs"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
