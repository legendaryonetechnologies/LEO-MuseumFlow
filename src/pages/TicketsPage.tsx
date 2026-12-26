import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Printer,
  RotateCcw,
  Ticket as TicketIcon,
} from 'lucide-react';
import { useMuseumStore } from '../store/useMuseumStore';
import type { TicketSale } from '../types/domain';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { exportToCsv } from '../utils/export';
import { formatDate, formatInr, roundMoney, todayIso } from '../utils/format';
import { calculateTicketTotal, getSessionAvailability } from '../utils/rules';
import { ROLES } from '../data/roles';

export const TicketsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const exhibitions = useMuseumStore((s) => s.exhibitions);
  const sessions = useMuseumStore((s) => s.sessions);
  const tickets = useMuseumStore((s) => s.tickets);
  const settings = useMuseumStore((s) => s.settings);
  const issueTickets = useMuseumStore((s) => s.issueTickets);
  const transitionTicket = useMuseumStore((s) => s.transitionTicket);
  const addToast = useMuseumStore((s) => s.addToast);

  const perms = ROLES[settings.activeRole].permissions.tickets;
  const exhMap = useMemo(() => new Map(exhibitions.map((e) => [e.id, e])), [exhibitions]);
  const sesMap = useMemo(() => new Map(sessions.map((s) => [s.id, s])), [sessions]);

  const activeSessions = useMemo(() => sessions.filter((s) => s.active), [sessions]);
  const [sessionId, setSessionId] = useState(activeSessions[0]?.id || '');
  const [ticketType, setTicketType] = useState(settings.dictionaries.ticketTypes[0]?.name || 'Adult General');
  const [issuedCount, setIssuedCount] = useState(2);
  const [visitorAlias, setVisitorAlias] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<TicketSale['paymentMethod']>('Demo UPI');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const selectedSession = sesMap.get(sessionId);
  const selectedTypeObj = settings.dictionaries.ticketTypes.find((t) => t.name === ticketType);
  const unitPrice = selectedSession
    ? roundMoney(selectedSession.basePriceInr * (selectedTypeObj?.multiplier ?? 1))
    : 0;
  const discountPct = selectedTypeObj?.defaultDiscount ?? 0;
  const pricing = calculateTicketTotal(unitPrice, issuedCount, discountPct);
  const avail = selectedSession ? getSessionAvailability(selectedSession, tickets) : { issued: 0, remaining: 0, occupancyPercent: 0 };

  const selectedDetail = id ? tickets.find((t) => t.id === id) : undefined;

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      return true;
    });
  }, [tickets, statusFilter]);

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!selectedSession) {
      setFormError('Select a valid session.');
      return;
    }
    const res = issueTickets({
      exhibitionId: selectedSession.exhibitionId,
      sessionId: selectedSession.id,
      ticketType,
      unitPriceInr: unitPrice,
      discountPercent: discountPct,
      issuedCount: Number(issuedCount),
      visitorAlias: visitorAlias || 'Walk-in Visitor',
      paymentMethod: ticketType === 'Complimentary' ? 'Complimentary' : paymentMethod,
      saleDate: todayIso(),
      note,
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not issue ticket.');
      return;
    }
    addToast({
      type: 'success',
      title: 'Demo ticket issued',
      description: `${res.data?.receiptNo} · ${formatInr(res.data?.totalAmountInr || 0)}`,
    });
    setVisitorAlias('');
    setNote('');
    if (res.data) navigate(`/tickets/${res.data.id}`);
  };

  // Printable DEMO Receipt View
  if (selectedDetail) {
    const exh = exhMap.get(selectedDetail.exhibitionId);
    const ses = sesMap.get(selectedDetail.sessionId);
    return (
      <div className="space-y-5 max-w-2xl mx-auto">
        <div className="flex items-center justify-between no-print">
          <button type="button" onClick={() => navigate('/tickets')} className="btn-ghost text-xs">
            <ArrowLeft className="w-4 h-4" /> Back to Ticket Desk
          </button>
          <div className="flex gap-2">
            {perms.update && selectedDetail.status === 'Issued' && (
              <button
                type="button"
                onClick={() => {
                  transitionTicket(selectedDetail.id, 'Checked In');
                  addToast({ type: 'success', title: 'Visitor checked in' });
                }}
                className="btn-bronze text-xs py-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Check In
              </button>
            )}
            <button type="button" onClick={() => window.print()} className="btn-primary text-xs py-1.5">
              <Printer className="w-3.5 h-3.5" /> Print Receipt (DEMO)
            </button>
          </div>
        </div>

        <div className="museum-card demo-watermark print-sheet p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-sandstone-200 dark:border-ink-800 pb-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-ink-900 dark:text-sandstone-50">
                LEO MuseumFlow
              </h1>
              <p className="text-xs text-ink-500">{settings.profile.organizationName}</p>
              <p className="text-[11px] text-ink-400">{settings.profile.address}, {settings.profile.city}</p>
            </div>
            <div className="text-right">
              <div className="font-mono text-sm font-bold text-bronze-700">{selectedDetail.receiptNo}</div>
              <div className="text-[11px] text-ink-500">{formatDate(selectedDetail.saleDate, settings.profile.dateFormat)}</div>
              <div className="mt-1"><StatusBadge status={selectedDetail.status} /></div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Exhibition</p>
              <p className="font-medium">{exh?.title ?? '—'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Session</p>
              <p className="font-medium">{ses ? `${ses.code} · ${ses.timeSlot}` : '—'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Visitor Alias</p>
              <p>{selectedDetail.visitorAlias}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Payment (Simulated)</p>
              <p>{selectedDetail.paymentMethod} · <span className="font-mono text-xs">{selectedDetail.paymentRef}</span></p>
            </div>
          </div>

          <table className="w-full text-sm border-t border-b border-sandstone-200 dark:border-ink-800">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-ink-500">
                <th className="py-2 text-left">Ticket Type</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Unit (INR)</th>
                <th className="py-2 text-right">Discount</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="py-2.5 font-medium">{selectedDetail.ticketType}</td>
                <td className="py-2.5 text-right">{selectedDetail.issuedCount}</td>
                <td className="py-2.5 text-right">{formatInr(selectedDetail.unitPriceInr)}</td>
                <td className="py-2.5 text-right">{selectedDetail.discountPercent}%</td>
                <td className="py-2.5 text-right font-bold">{formatInr(selectedDetail.totalAmountInr)}</td>
              </tr>
            </tbody>
          </table>

          <div className="flex items-center justify-between text-xs text-ink-500 pt-1">
            <span>No real payment processed or admission issued.</span>
            <span className="font-semibold text-bronze-700">DEMO RECEIPT</span>
          </div>
          <p className="text-[10px] text-ink-400">{settings.profile.printFooterNote}</p>
        </div>

        {perms.update && selectedDetail.status !== 'Voided' && selectedDetail.status !== 'Reversed' && (
          <div className="flex justify-end no-print">
            <button
              type="button"
              onClick={() => {
                transitionTicket(selectedDetail.id, 'Voided', 'Voided at desk (demo)');
                addToast({ type: 'warning', title: 'Ticket voided', description: 'Session capacity has been released.' });
              }}
              className="btn-danger text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Void Receipt &amp; Release Seats
            </button>
          </div>
        )}
      </div>
    );
  }

  const columns: ColumnDef<TicketSale>[] = [
    {
      key: 'receipt',
      header: 'Receipt No',
      sortable: true,
      sortValue: (t) => t.receiptNo,
      render: (t) => <span className="font-mono text-xs font-semibold text-bronze-700 dark:text-bronze-300">{t.receiptNo}</span>,
    },
    {
      key: 'exhibition',
      header: 'Exhibition',
      render: (t) => <span className="text-xs font-medium">{exhMap.get(t.exhibitionId)?.title ?? '—'}</span>,
    },
    {
      key: 'type',
      header: 'Ticket Type',
      render: (t) => <span className="text-xs">{t.ticketType}</span>,
    },
    {
      key: 'session',
      header: 'Session',
      render: (t) => {
        const s = sesMap.get(t.sessionId);
        return <span className="text-xs whitespace-nowrap">{s ? `${s.code} (${s.timeSlot})` : '—'}</span>;
      },
    },
    {
      key: 'visitor',
      header: 'Visitor Alias',
      render: (t) => <span className="text-xs max-w-[150px] block truncate">{t.visitorAlias}</span>,
    },
    {
      key: 'count',
      header: 'Qty',
      sortable: true,
      sortValue: (t) => t.issuedCount,
      render: (t) => <span className="text-xs font-semibold">{t.issuedCount}</span>,
    },
    {
      key: 'total',
      header: 'Total (INR)',
      sortable: true,
      sortValue: (t) => t.totalAmountInr,
      render: (t) => <span className="text-xs font-semibold whitespace-nowrap">{formatInr(t.totalAmountInr)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (t) => t.status,
      render: (t) => <StatusBadge status={t.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tickets & Visits Desk"
        subtitle="Capacity-aware fictional ticketing & DEMO INR receipts. No real payments or admissions."
        actions={
          perms.export && (
            <button
              type="button"
              onClick={() => {
                exportToCsv('leo-museumflow-tickets', filteredTickets, [
                  { header: 'Receipt No', accessor: (t) => t.receiptNo },
                  { header: 'Exhibition', accessor: (t) => exhMap.get(t.exhibitionId)?.title ?? '' },
                  { header: 'Ticket Type', accessor: (t) => t.ticketType },
                  { header: 'Qty', accessor: (t) => t.issuedCount },
                  { header: 'Total INR', accessor: (t) => t.totalAmountInr },
                  { header: 'Payment Method', accessor: (t) => t.paymentMethod },
                  { header: 'Status', accessor: (t) => t.status },
                ]);
                addToast({ type: 'info', title: 'Tickets CSV exported' });
              }}
              className="btn-secondary text-xs py-1.5"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          )
        }
      />

      {/* Ticket Desk Issuer + Live Session Capacity */}
      {perms.create && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <form onSubmit={handleIssue} className="xl:col-span-2 museum-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-sandstone-200 dark:border-ink-800 pb-3">
              <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                <TicketIcon className="w-5 h-5 text-bronze-600" /> Issue Demo Tickets
              </h2>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-bronze-700 bg-bronze-50 dark:bg-bronze-900/30 px-2 py-0.5 rounded">
                Simulated Desk
              </span>
            </div>
            {formError && <div className="p-2.5 rounded-lg bg-red-50 text-xs text-red-700 border border-red-200">{formError}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="museum-label">Session &amp; Exhibition *</label>
                <select value={sessionId} onChange={(e) => setSessionId(e.target.value)} className="museum-input">
                  {activeSessions.map((ses) => {
                    const av = getSessionAvailability(ses, tickets);
                    return (
                      <option key={ses.id} value={ses.id}>
                        {ses.code} · {exhMap.get(ses.exhibitionId)?.title} ({ses.sessionDate} · {ses.timeSlot}) — {av.remaining}/{ses.capacity} left
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="museum-label">Ticket Type</label>
                <select value={ticketType} onChange={(e) => setTicketType(e.target.value)} className="museum-input">
                  {settings.dictionaries.ticketTypes.map((tt) => (
                    <option key={tt.name} value={tt.name}>{tt.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="museum-label">Quantity (Max {settings.profile.maxTicketBatchSize})</label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, Math.min(avail.remaining, settings.profile.maxTicketBatchSize))}
                  value={issuedCount}
                  onChange={(e) => setIssuedCount(Math.max(1, Number(e.target.value)))}
                  className="museum-input"
                />
              </div>
              <div>
                <label className="museum-label">Visitor Alias / Walk-in</label>
                <input value={visitorAlias} onChange={(e) => setVisitorAlias(e.target.value)} placeholder="e.g. Walk-in Group" className="museum-input" />
              </div>
              <div>
                <label className="museum-label">Simulated Payment Method</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as TicketSale['paymentMethod'])} className="museum-input" disabled={ticketType === 'Complimentary'}>
                  <option value="Demo UPI">Demo UPI</option>
                  <option value="Demo Card">Demo Card</option>
                  <option value="Demo Cash">Demo Cash</option>
                  <option value="Complimentary">Complimentary</option>
                </select>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-sandstone-200 dark:border-ink-800">
              <div className="text-xs space-y-0.5">
                <p className="text-ink-500">
                  {issuedCount} × {formatInr(unitPrice)} {discountPct > 0 ? `(−${discountPct}% discount)` : ''}
                </p>
                <p className="text-xl font-display font-bold text-ink-900 dark:text-sandstone-50">
                  Total: {formatInr(pricing.total)} <span className="text-xs font-sans font-normal text-ink-400">(demo)</span>
                </p>
              </div>
              <button type="submit" className="btn-bronze" disabled={avail.remaining === 0}>
                Issue &amp; Open DEMO Receipt
              </button>
            </div>
          </form>

          {/* Session Capacity Monitor */}
          <div className="museum-card p-5 space-y-3">
            <h2 className="font-display text-lg font-semibold">Live Session Capacity</h2>
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {activeSessions.slice(0, 6).map((ses) => {
                const av = getSessionAvailability(ses, tickets);
                return (
                  <button
                    key={ses.id}
                    type="button"
                    onClick={() => setSessionId(ses.id)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                      ses.id === sessionId
                        ? 'border-bronze-500 bg-bronze-50/50 dark:bg-bronze-900/20'
                        : 'border-sandstone-200 dark:border-ink-800 hover:bg-sandstone-50 dark:hover:bg-ink-800'
                    }`}
                  >
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="font-mono text-bronze-700 dark:text-bronze-300">{ses.code}</span>
                      <span>{av.remaining} left</span>
                    </div>
                    <p className="text-[11px] text-ink-600 dark:text-sandstone-400 truncate">
                      {exhMap.get(ses.exhibitionId)?.title} · {ses.timeSlot}
                    </p>
                    <div className="h-1.5 rounded-full bg-sandstone-200 dark:bg-ink-700 overflow-hidden mt-1.5">
                      <div className={`h-full rounded-full ${av.occupancyPercent > 85 ? 'bg-red-600' : 'bg-verdigris-600'}`} style={{ width: `${av.occupancyPercent}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sales Ledger */}
      <DataTable
        data={filteredTickets}
        columns={columns}
        searchPlaceholder="Search receipt no, visitor alias…"
        searchFilter={(t, q) =>
          t.receiptNo.toLowerCase().includes(q) ||
          t.visitorAlias.toLowerCase().includes(q) ||
          (exhMap.get(t.exhibitionId)?.title.toLowerCase().includes(q) ?? false)
        }
        onRowClick={(t) => navigate(`/tickets/${t.id}`)}
        filters={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="museum-input w-auto py-1.5 text-xs">
            <option value="all">All Statuses</option>
            <option value="Issued">Issued</option>
            <option value="Checked In">Checked In</option>
            <option value="Voided">Voided</option>
            <option value="Reversed">Reversed</option>
          </select>
        }
      />
    </div>
  );
};
