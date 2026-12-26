import React, { useMemo, useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMuseumStore } from '../store/useMuseumStore';
import { PageHeader } from '../components/ui/EmptyState';
import { exportToCsv, exportToExcel, exportToPdf } from '../utils/export';
import { formatInr } from '../utils/format';
import { ROLES } from '../data/roles';

const COLORS = ['#8C5825', '#2F7D6E', '#C48A45', '#5A4A37', '#8F7756', '#3D3731'];

export const ReportsPage: React.FC = () => {
  const artefacts = useMuseumStore((s) => s.artefacts);
  const exhibitions = useMuseumStore((s) => s.exhibitions);
  const tickets = useMuseumStore((s) => s.tickets);
  const programs = useMuseumStore((s) => s.programs);
  const conditions = useMuseumStore((s) => s.conditions);
  const settings = useMuseumStore((s) => s.settings);
  const addToast = useMuseumStore((s) => s.addToast);

  const perms = ROLES[settings.activeRole].permissions.reports;

  const [reportTab, setReportTab] = useState<'revenue' | 'collection' | 'programs'>('revenue');
  const [fromDate, setFromDate] = useState('2026-01-01');
  const [toDate, setToDate] = useState('2027-12-31');

  const exhMap = useMemo(() => new Map(exhibitions.map((e) => [e.id, e])), [exhibitions]);

  // Exhibition Ticket Revenue & Attendance
  const revenueRows = useMemo(() => {
    const valid = tickets.filter(
      (t) =>
        t.status !== 'Voided' &&
        t.status !== 'Reversed' &&
        t.saleDate >= fromDate &&
        t.saleDate <= toDate
    );
    const grouped = new Map<string, { id: string; title: string; tickets: number; revenue: number; transactions: number }>();
    for (const t of valid) {
      const exh = exhMap.get(t.exhibitionId);
      const curr = grouped.get(t.exhibitionId) || {
        id: t.exhibitionId,
        title: exh?.title ?? 'Unknown',
        tickets: 0,
        revenue: 0,
        transactions: 0,
      };
      curr.tickets += t.issuedCount;
      curr.revenue += t.totalAmountInr;
      curr.transactions += 1;
      grouped.set(t.exhibitionId, curr);
    }
    return Array.from(grouped.values()).sort((a, b) => b.revenue - a.revenue);
  }, [tickets, exhMap, fromDate, toDate]);

  const totalRevenue = revenueRows.reduce((s, r) => s + r.revenue, 0);
  const totalTickets = revenueRows.reduce((s, r) => s + r.tickets, 0);
  const voidedCount = tickets.filter((t) => t.status === 'Voided' || t.status === 'Reversed').length;

  // Collection breakdown
  const collectionRows = useMemo(() => {
    const grouped = new Map<string, { category: string; count: number; onDisplay: number; inStorage: number; value: number }>();
    for (const a of artefacts) {
      if (a.archived) continue;
      const curr = grouped.get(a.category) || { category: a.category, count: 0, onDisplay: 0, inStorage: 0, value: 0 };
      curr.count += 1;
      if (a.status === 'On Display') curr.onDisplay += 1;
      if (a.status === 'In Storage') curr.inStorage += 1;
      curr.value += a.estimatedDisplayValueInr;
      grouped.set(a.category, curr);
    }
    return Array.from(grouped.values()).sort((a, b) => b.count - a.count);
  }, [artefacts]);

  // Program performance
  const programRows = useMemo(() => {
    return programs.filter((p) => !p.archived && p.date >= fromDate && p.date <= toDate);
  }, [programs, fromDate, toDate]);

  const programExpenses = programRows.reduce((s, p) => s + p.expensesInr, 0);
  const programAttendance = programRows.reduce((s, p) => s + p.attendanceCount, 0);
  const openExceptions = conditions.filter((c) => !c.archived && c.exceptionFlag).length;

  const handleExport = (format: 'csv' | 'xlsx' | 'pdf') => {
    if (reportTab === 'revenue') {
      const cols = [
        { header: 'Exhibition', accessor: (r: typeof revenueRows[number]) => r.title },
        { header: 'Transactions', accessor: (r: typeof revenueRows[number]) => r.transactions },
        { header: 'Admissions', accessor: (r: typeof revenueRows[number]) => r.tickets },
        { header: 'Revenue (INR)', accessor: (r: typeof revenueRows[number]) => r.revenue },
      ];
      if (format === 'csv') exportToCsv('leo-museumflow-revenue-report', revenueRows, cols);
      else if (format === 'xlsx') exportToExcel('leo-museumflow-revenue-report', 'Revenue', revenueRows, cols);
      else exportToPdf('leo-museumflow-revenue-report', 'Ticket Revenue Report', `Period: ${fromDate} to ${toDate} | Total: ${formatInr(totalRevenue)}`, settings.profile.organizationName, revenueRows, cols);
    } else if (reportTab === 'collection') {
      const cols = [
        { header: 'Category', accessor: (r: typeof collectionRows[number]) => r.category },
        { header: 'Objects', accessor: (r: typeof collectionRows[number]) => r.count },
        { header: 'On Display', accessor: (r: typeof collectionRows[number]) => r.onDisplay },
        { header: 'In Storage', accessor: (r: typeof collectionRows[number]) => r.inStorage },
        { header: 'Demo Ref Value (INR)', accessor: (r: typeof collectionRows[number]) => r.value },
      ];
      if (format === 'csv') exportToCsv('leo-museumflow-collection-report', collectionRows, cols);
      else if (format === 'xlsx') exportToExcel('leo-museumflow-collection-report', 'Collection', collectionRows, cols);
      else exportToPdf('leo-museumflow-collection-report', 'Collection Summary Report', `Active objects: ${artefacts.filter((a) => !a.archived).length} | Open condition exceptions: ${openExceptions}`, settings.profile.organizationName, collectionRows, cols);
    } else {
      const cols = [
        { header: 'Ref ID', accessor: (p: typeof programRows[number]) => p.refCode },
        { header: 'Program', accessor: (p: typeof programRows[number]) => p.title },
        { header: 'Date', accessor: (p: typeof programRows[number]) => p.date },
        { header: 'Audience', accessor: (p: typeof programRows[number]) => p.audienceType },
        { header: 'Attendance', accessor: (p: typeof programRows[number]) => p.attendanceCount },
        { header: 'Expenses (INR)', accessor: (p: typeof programRows[number]) => p.expensesInr },
      ];
      if (format === 'csv') exportToCsv('leo-museumflow-programs-report', programRows, cols);
      else if (format === 'xlsx') exportToExcel('leo-museumflow-programs-report', 'Programs', programRows, cols);
      else exportToPdf('leo-museumflow-programs-report', 'Programs & Attendance Report', `Period: ${fromDate} to ${toDate} | Attendance: ${programAttendance}`, settings.profile.organizationName, programRows, cols);
    }
    addToast({ type: 'success', title: `Exported ${format.toUpperCase()} report`, description: 'Generated from current filtered dataset.' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics Centre"
        subtitle="Derived directly from stored demo records. Exports match the exact active filters."
        actions={
          perms.export && (
            <>
              <button type="button" onClick={() => handleExport('csv')} className="btn-secondary text-xs py-1.5">
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button type="button" onClick={() => handleExport('xlsx')} className="btn-secondary text-xs py-1.5">
                <Download className="w-3.5 h-3.5" /> Excel
              </button>
              <button type="button" onClick={() => handleExport('pdf')} className="btn-bronze text-xs py-1.5">
                <FileText className="w-3.5 h-3.5" /> PDF (DEMO)
              </button>
              <button type="button" onClick={() => window.print()} className="btn-secondary text-xs py-1.5">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </>
          )
        }
      />

      {/* Tabs + Date Range */}
      <div className="museum-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'revenue', label: 'Exhibition Ticketing (INR)' },
            { id: 'collection', label: 'Collection Summary' },
            { id: 'programs', label: 'Programs & Attendance' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setReportTab(t.id as typeof reportTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                reportTab === t.id
                  ? 'bg-ink-900 text-white dark:bg-bronze-500 dark:text-ink-950'
                  : 'text-ink-600 dark:text-sandstone-300 hover:bg-sandstone-100 dark:hover:bg-ink-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {reportTab !== 'collection' && (
          <div className="flex items-center gap-2 text-xs">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="museum-input py-1 w-auto text-xs" />
            <span className="text-ink-400">to</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="museum-input py-1 w-auto text-xs" />
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="museum-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
            {reportTab === 'revenue' ? 'Valid Ticket Revenue (Demo)' : reportTab === 'collection' ? 'Active Objects' : 'Total Program Attendance'}
          </p>
          <p className="font-display text-3xl font-bold mt-1 text-bronze-700 dark:text-bronze-300">
            {reportTab === 'revenue' ? formatInr(totalRevenue) : reportTab === 'collection' ? artefacts.filter((a) => !a.archived).length : programAttendance}
          </p>
        </div>
        <div className="museum-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
            {reportTab === 'revenue' ? 'Issued Admissions' : reportTab === 'collection' ? 'On Display' : 'Program Expenses (Demo)'}
          </p>
          <p className="font-display text-3xl font-bold mt-1">
            {reportTab === 'revenue' ? totalTickets : reportTab === 'collection' ? artefacts.filter((a) => !a.archived && a.status === 'On Display').length : formatInr(programExpenses)}
          </p>
        </div>
        <div className="museum-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
            {reportTab === 'revenue' ? 'Voided / Reversed Entries' : reportTab === 'collection' ? 'Open Condition Exceptions' : 'Events in Range'}
          </p>
          <p className="font-display text-3xl font-bold mt-1">
            {reportTab === 'revenue' ? voidedCount : reportTab === 'collection' ? openExceptions : programRows.length}
          </p>
        </div>
      </div>

      {/* Chart + Table */}
      <div className="museum-card p-5 space-y-5 demo-watermark print-sheet">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={
                reportTab === 'revenue'
                  ? revenueRows.map((r) => ({ name: r.title.slice(0, 18), value: r.revenue }))
                  : reportTab === 'collection'
                  ? collectionRows.map((r) => ({ name: r.category.split(' ')[0], value: r.count }))
                  : programRows.map((r) => ({ name: r.refCode, value: r.attendanceCount || r.bookingCount }))
              }
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E9E1D3" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B6358' }} />
              <YAxis tick={{ fontSize: 11, fill: '#6B6358' }} />
              <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #DACCB6', fontSize: 12 }} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {(reportTab === 'revenue' ? revenueRows : reportTab === 'collection' ? collectionRows : programRows).map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="overflow-x-auto">
          {reportTab === 'revenue' && (
            <table className="w-full text-sm">
              <thead className="bg-sandstone-50 dark:bg-ink-950/60">
                <tr>
                  <th className="museum-table-th">Exhibition</th>
                  <th className="museum-table-th text-right">Receipts</th>
                  <th className="museum-table-th text-right">Admissions</th>
                  <th className="museum-table-th text-right">Revenue (INR)</th>
                </tr>
              </thead>
              <tbody>
                {revenueRows.map((r) => (
                  <tr key={r.id}>
                    <td className="museum-table-td font-medium">{r.title}</td>
                    <td className="museum-table-td text-right">{r.transactions}</td>
                    <td className="museum-table-td text-right">{r.tickets}</td>
                    <td className="museum-table-td text-right font-semibold">{formatInr(r.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportTab === 'collection' && (
            <table className="w-full text-sm">
              <thead className="bg-sandstone-50 dark:bg-ink-950/60">
                <tr>
                  <th className="museum-table-th">Category</th>
                  <th className="museum-table-th text-right">Total</th>
                  <th className="museum-table-th text-right">On Display</th>
                  <th className="museum-table-th text-right">In Storage</th>
                  <th className="museum-table-th text-right">Demo Ref Value</th>
                </tr>
              </thead>
              <tbody>
                {collectionRows.map((r) => (
                  <tr key={r.category}>
                    <td className="museum-table-td font-medium">{r.category}</td>
                    <td className="museum-table-td text-right font-semibold">{r.count}</td>
                    <td className="museum-table-td text-right">{r.onDisplay}</td>
                    <td className="museum-table-td text-right">{r.inStorage}</td>
                    <td className="museum-table-td text-right">{formatInr(r.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportTab === 'programs' && (
            <table className="w-full text-sm">
              <thead className="bg-sandstone-50 dark:bg-ink-950/60">
                <tr>
                  <th className="museum-table-th">Ref</th>
                  <th className="museum-table-th">Program</th>
                  <th className="museum-table-th">Date</th>
                  <th className="museum-table-th text-right">Booked</th>
                  <th className="museum-table-th text-right">Attended</th>
                  <th className="museum-table-th text-right">Expenses</th>
                </tr>
              </thead>
              <tbody>
                {programRows.map((p) => (
                  <tr key={p.id}>
                    <td className="museum-table-td font-mono text-xs text-bronze-700">{p.refCode}</td>
                    <td className="museum-table-td font-medium">{p.title}</td>
                    <td className="museum-table-td text-xs">{p.date}</td>
                    <td className="museum-table-td text-right">{p.bookingCount}</td>
                    <td className="museum-table-td text-right font-semibold">{p.attendanceCount}</td>
                    <td className="museum-table-td text-right">{formatInr(p.expensesInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <p className="text-[10px] text-ink-400 pt-2 border-t border-sandstone-200 dark:border-ink-800">
          {settings.profile.printFooterNote}
        </p>
      </div>
    </div>
  );
};
