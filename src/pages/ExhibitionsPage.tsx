import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarRange,
  CheckCircle2,
  Download,
  List,
  Plus,
} from 'lucide-react';
import { useMuseumStore } from '../store/useMuseumStore';
import type { ExhibitionLoan, ExhibitionStatus } from '../types/domain';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { exportToCsv } from '../utils/export';
import { formatDate, todayIso } from '../utils/format';
import { findExhibitionOverlaps, isLoanOverdue } from '../utils/rules';
import { ROLES } from '../data/roles';

export const ExhibitionsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const exhibitions = useMuseumStore((s) => s.exhibitions);
  const artefacts = useMuseumStore((s) => s.artefacts);
  const branches = useMuseumStore((s) => s.branches);
  const settings = useMuseumStore((s) => s.settings);
  const createExhibition = useMuseumStore((s) => s.createExhibition);
  const transitionExhibition = useMuseumStore((s) => s.transitionExhibition);
  const addToast = useMuseumStore((s) => s.addToast);

  const perms = ROLES[settings.activeRole].permissions.exhibitions;
  const artMap = useMemo(() => new Map(artefacts.map((a) => [a.id, a])), [artefacts]);

  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');
  const [typeFilter, setTypeFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [recordType, setRecordType] = useState<ExhibitionLoan['recordType']>('Exhibition');
  const [branchId, setBranchId] = useState(branches[0]?.id || 'br-chennai');
  const [venue, setVenue] = useState('');
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState('2027-02-28');
  const [dueDate, setDueDate] = useState('2027-03-05');
  const [loanPartnerAlias, setLoanPartnerAlias] = useState('Internal Collection');
  const [agreementNote, setAgreementNote] = useState('');
  const [selectedArtIds, setSelectedArtIds] = useState<string[]>([]);
  const [displayStatus, setDisplayStatus] = useState<ExhibitionStatus>('Planned');
  const [formError, setFormError] = useState('');

  const liveConflicts = useMemo(() => {
    if (!startDate || !endDate || selectedArtIds.length === 0) return [];
    return findExhibitionOverlaps(
      { startDate, endDate, assignedArtefactIds: selectedArtIds },
      exhibitions,
      artefacts
    );
  }, [startDate, endDate, selectedArtIds, exhibitions, artefacts]);

  const filtered = useMemo(() => {
    return exhibitions.filter((e) => {
      if (e.archived) return false;
      if (settings.activeBranchFilter !== 'all' && e.branchId !== settings.activeBranchFilter) return false;
      if (typeFilter !== 'all' && e.recordType !== typeFilter) return false;
      return true;
    });
  }, [exhibitions, settings.activeBranchFilter, typeFilter]);

  const selectedDetail = id ? exhibitions.find((e) => e.id === id) : undefined;

  const toggleArtefact = (artId: string) => {
    setSelectedArtIds((prev) =>
      prev.includes(artId) ? prev.filter((x) => x !== artId) : [...prev, artId]
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = createExhibition({
      title,
      recordType,
      branchId,
      venue: venue || 'Main Gallery',
      startDate,
      endDate,
      dueDate: dueDate || endDate,
      assignedArtefactIds: selectedArtIds,
      loanPartnerAlias: loanPartnerAlias || 'Internal Collection',
      agreementNote: agreementNote || 'DEMO exhibition/loan entry.',
      displayStatus,
    });
    if (!res.ok) {
      setFormError(res.error || 'Unable to create record.');
      return;
    }
    addToast({ type: 'success', title: `${recordType} created`, description: res.data?.refCode });
    setCreateOpen(false);
    setTitle('');
    setVenue('');
    setSelectedArtIds([]);
    setAgreementNote('');
  };

  const columns: ColumnDef<ExhibitionLoan>[] = [
    {
      key: 'ref',
      header: 'Ref ID',
      sortable: true,
      sortValue: (e) => e.refCode,
      render: (e) => <span className="font-mono text-xs font-semibold text-bronze-700 dark:text-bronze-300">{e.refCode}</span>,
    },
    {
      key: 'title',
      header: 'Exhibition / Loan',
      sortable: true,
      sortValue: (e) => e.title,
      render: (e) => (
        <div className="max-w-[200px]">
          <div className="font-medium truncate">{e.title}</div>
          <div className="text-[10px] text-ink-400">{e.recordType}</div>
        </div>
      ),
    },
    {
      key: 'venue',
      header: 'Venue / Partner',
      render: (e) => (
        <div className="text-xs max-w-[170px]">
          <div className="truncate">{e.venue}</div>
          <div className="text-[10px] text-ink-400 truncate">{e.loanPartnerAlias}</div>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      sortable: true,
      sortValue: (e) => e.startDate,
      render: (e) => (
        <span className="text-xs whitespace-nowrap">
          {formatDate(e.startDate, settings.profile.dateFormat)} – {formatDate(e.endDate, settings.profile.dateFormat)}
        </span>
      ),
    },
    {
      key: 'objects',
      header: 'Assigned Objects',
      render: (e) => <span className="text-xs font-semibold">{e.assignedArtefactIds.length} object(s)</span>,
    },
    {
      key: 'due',
      header: 'Due Date',
      sortable: true,
      sortValue: (e) => e.dueDate,
      render: (e) => {
        const overdue = isLoanOverdue(e);
        return (
          <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
            <span>{formatDate(e.dueDate, settings.profile.dateFormat)}</span>
            {overdue && <StatusBadge status="Overdue" />}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Display Status',
      sortable: true,
      sortValue: (e) => e.displayStatus,
      render: (e) => <StatusBadge status={e.displayStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (e) => (
        <div className="flex items-center gap-1" onClick={(ev) => ev.stopPropagation()}>
          {perms.approve && e.recordType !== 'Exhibition' && e.displayStatus === 'Loan Pending' && (
            <button
              type="button"
              onClick={() => {
                transitionExhibition(e.id, 'Returned', todayIso());
                addToast({ type: 'success', title: 'Loan marked Returned', description: `${e.refCode}: assigned objects returned to storage.` });
              }}
              className="btn-bronze py-1 px-2 text-[11px]"
            >
              <CheckCircle2 className="w-3 h-3" /> Return
            </button>
          )}
          {perms.approve && e.displayStatus === 'Active' && (
            <button
              type="button"
              onClick={() => {
                transitionExhibition(e.id, 'Closed');
                addToast({ type: 'info', title: 'Exhibition closed', description: e.refCode });
              }}
              className="btn-secondary py-1 px-2 text-[11px]"
            >
              Close
            </button>
          )}
        </div>
      ),
    },
  ];

  // Detail view
  if (selectedDetail) {
    const overdue = isLoanOverdue(selectedDetail);
    const assigned = selectedDetail.assignedArtefactIds
      .map((aid) => artMap.get(aid))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return (
      <div className="space-y-5">
        <button type="button" onClick={() => navigate('/exhibitions')} className="btn-ghost text-xs">
          <ArrowLeft className="w-4 h-4" /> Back to Exhibitions &amp; Loans
        </button>
        <div className="museum-card demo-watermark p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono text-xs font-semibold text-bronze-700">{selectedDetail.refCode} · {selectedDetail.recordType}</span>
              <h1 className="font-display text-3xl font-semibold mt-0.5">{selectedDetail.title}</h1>
            </div>
            <div className="flex items-center gap-2">
              {overdue && <StatusBadge status="Overdue" />}
              <StatusBadge status={selectedDetail.displayStatus} className="text-xs px-3 py-1" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-sandstone-200 dark:border-ink-800 text-sm">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Venue</p>
              <p className="font-medium">{selectedDetail.venue}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Partner Alias</p>
              <p>{selectedDetail.loanPartnerAlias}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Run Dates</p>
              <p>{formatDate(selectedDetail.startDate)} – {formatDate(selectedDetail.endDate)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Due / Returned</p>
              <p className={overdue ? 'text-red-700 font-semibold' : ''}>
                {formatDate(selectedDetail.dueDate)}
                {selectedDetail.returnedDate && ` (Returned ${formatDate(selectedDetail.returnedDate)})`}
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-sandstone-50 dark:bg-ink-950/60 border border-sandstone-200 dark:border-ink-800 text-xs">
            <strong className="uppercase tracking-wider text-ink-500">Agreement Note:</strong> {selectedDetail.agreementNote}
          </div>

          <div>
            <h2 className="font-display text-xl font-semibold mb-2">Assigned Objects ({assigned.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {assigned.map((a) => (
                <Link key={a.id} to={`/catalogue/${a.id}`} className="p-3 rounded-lg border border-sandstone-200 dark:border-ink-800 hover:border-bronze-400 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-bronze-700">{a.accessionId}</span>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="font-medium text-sm mt-1">{a.title}</p>
                  <p className="text-xs text-ink-500">{a.category}</p>
                </Link>
              ))}
            </div>
          </div>

          {perms.approve && (selectedDetail.displayStatus === 'Active' || selectedDetail.displayStatus === 'Loan Pending' || selectedDetail.displayStatus === 'Planned') && (
            <div className="flex flex-wrap gap-2 pt-2">
              {selectedDetail.displayStatus === 'Planned' && (
                <button type="button" onClick={() => { transitionExhibition(selectedDetail.id, 'Active'); addToast({ type: 'success', title: 'Activated' }); }} className="btn-primary text-xs">
                  Set Active
                </button>
              )}
              {selectedDetail.recordType !== 'Exhibition' && (
                <button type="button" onClick={() => { transitionExhibition(selectedDetail.id, 'Returned', todayIso()); addToast({ type: 'success', title: 'Loan returned & objects moved to storage' }); }} className="btn-bronze text-xs">
                  Return &amp; Close Loan
                </button>
              )}
              {selectedDetail.recordType === 'Exhibition' && selectedDetail.displayStatus === 'Active' && (
                <button type="button" onClick={() => { transitionExhibition(selectedDetail.id, 'Closed'); addToast({ type: 'info', title: 'Exhibition closed' }); }} className="btn-secondary text-xs">
                  Close Exhibition
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Exhibitions & Loans"
        subtitle="Plan exhibitions, validate object availability against date overlaps, and manage loan returns."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-sandstone-300 dark:border-ink-700 overflow-hidden bg-white dark:bg-ink-900">
              <button type="button" onClick={() => setViewMode('table')} className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'table' ? 'bg-ink-900 text-white dark:bg-bronze-500 dark:text-ink-950' : ''}`}>
                <List className="w-3.5 h-3.5" /> Table
              </button>
              <button type="button" onClick={() => setViewMode('timeline')} className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'timeline' ? 'bg-ink-900 text-white dark:bg-bronze-500 dark:text-ink-950' : ''}`}>
                <CalendarRange className="w-3.5 h-3.5" /> Timeline
              </button>
            </div>
            {perms.export && (
              <button
                type="button"
                onClick={() => {
                  exportToCsv('leo-museumflow-exhibitions', filtered, [
                    { header: 'Ref ID', accessor: (e) => e.refCode },
                    { header: 'Title', accessor: (e) => e.title },
                    { header: 'Type', accessor: (e) => e.recordType },
                    { header: 'Venue', accessor: (e) => e.venue },
                    { header: 'Start', accessor: (e) => e.startDate },
                    { header: 'End', accessor: (e) => e.endDate },
                    { header: 'Due Date', accessor: (e) => e.dueDate },
                    { header: 'Status', accessor: (e) => e.displayStatus },
                  ]);
                  addToast({ type: 'info', title: 'Exhibitions CSV exported' });
                }}
                className="btn-secondary text-xs py-1.5"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            )}
            {perms.create && (
              <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary text-xs py-1.5">
                <Plus className="w-3.5 h-3.5" /> New Exhibition / Loan
              </button>
            )}
          </>
        }
      />

      {viewMode === 'table' ? (
        <DataTable
          data={filtered}
          columns={columns}
          searchPlaceholder="Search exhibition, venue, partner…"
          searchFilter={(e, q) =>
            e.title.toLowerCase().includes(q) ||
            e.refCode.toLowerCase().includes(q) ||
            e.venue.toLowerCase().includes(q) ||
            e.loanPartnerAlias.toLowerCase().includes(q)
          }
          onRowClick={(e) => navigate(`/exhibitions/${e.id}`)}
          filters={
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="museum-input w-auto py-1.5 text-xs">
              <option value="all">All Types</option>
              <option value="Exhibition">Exhibition</option>
              <option value="Outgoing Loan">Outgoing Loan</option>
              <option value="Incoming Loan">Incoming Loan</option>
            </select>
          }
        />
      ) : (
        <div className="museum-card p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-ink-500">
            <span>Schedule Overview (Jun 2026 — Jul 2027)</span>
            <span className="font-semibold text-bronze-700">Click any bar to open details</span>
          </div>
          <div className="space-y-3">
            {filtered.map((ex) => {
              const rangeStart = new Date('2026-06-01').getTime();
              const rangeEnd = new Date('2027-07-15').getTime();
              const totalMs = rangeEnd - rangeStart;
              const sMs = Math.max(rangeStart, new Date(ex.startDate).getTime());
              const eMs = Math.min(rangeEnd, new Date(ex.endDate).getTime());
              const leftPct = Math.max(0, ((sMs - rangeStart) / totalMs) * 100);
              const widthPct = Math.max(4, ((eMs - sMs) / totalMs) * 100);
              const overdue = isLoanOverdue(ex);

              return (
                <div key={ex.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                  <div className="md:col-span-4 min-w-0">
                    <Link to={`/exhibitions/${ex.id}`} className="text-sm font-medium hover:text-bronze-700 truncate block">
                      {ex.title}
                    </Link>
                    <p className="text-[11px] text-ink-500 truncate">{ex.refCode} · {ex.recordType} · {ex.assignedArtefactIds.length} object(s)</p>
                  </div>
                  <div className="md:col-span-8">
                    <div className="relative h-7 rounded-lg bg-sandstone-100 dark:bg-ink-800 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => navigate(`/exhibitions/${ex.id}`)}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-1 bottom-1 rounded-md text-[10px] font-semibold text-white px-2 truncate text-left transition-opacity hover:opacity-90 ${
                          overdue
                            ? 'bg-red-700'
                            : ex.displayStatus === 'Active'
                            ? 'bg-verdigris-600'
                            : ex.displayStatus === 'Planned'
                            ? 'bg-bronze-600'
                            : 'bg-ink-500'
                        }`}
                      >
                        {formatDate(ex.startDate)} → {formatDate(ex.endDate)}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Plan Exhibition / Loan"
        subtitle="Automatically checks for overlapping object assignments across active schedules"
        size="xl"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" form="create-exh-form" className="btn-primary" disabled={liveConflicts.length > 0}>
              Save Schedule
            </button>
          </>
        }
      >
        <form id="create-exh-form" onSubmit={handleCreate} className="space-y-4">
          {formError && <div className="p-2.5 rounded-lg bg-red-50 text-xs text-red-700 border border-red-200">{formError}</div>}
          {liveConflicts.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/25 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-100 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div>
                <p className="font-semibold">Date Overlap Conflict Detected ({liveConflicts.length})</p>
                <p>
                  {liveConflicts[0].artefactTitle} is already assigned to <strong>{liveConflicts[0].exhibitionRef}</strong> ({liveConflicts[0].startDate} to {liveConflicts[0].endDate}). Uncheck the object or adjust dates.
                </p>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="museum-label">Title *</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Winter Manuscript Showcase" className="museum-input" required />
            </div>
            <div>
              <label className="museum-label">Record Type</label>
              <select value={recordType} onChange={(e) => setRecordType(e.target.value as ExhibitionLoan['recordType'])} className="museum-input">
                <option value="Exhibition">Exhibition</option>
                <option value="Outgoing Loan">Outgoing Loan</option>
                <option value="Incoming Loan">Incoming Loan</option>
              </select>
            </div>
            <div>
              <label className="museum-label">Site / Branch</label>
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="museum-input">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.city})</option>)}
              </select>
            </div>
            <div>
              <label className="museum-label">Venue *</label>
              <input value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. Main Bronze Gallery" className="museum-input" required />
            </div>
            <div>
              <label className="museum-label">Start Date *</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="museum-input" required />
            </div>
            <div>
              <label className="museum-label">End Date *</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="museum-input" required />
            </div>
            <div>
              <label className="museum-label">Return / Due Date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="museum-input" />
            </div>
            <div>
              <label className="museum-label">Display Status</label>
              <select value={displayStatus} onChange={(e) => setDisplayStatus(e.target.value as ExhibitionStatus)} className="museum-input">
                <option value="Planned">Planned</option>
                <option value="Active">Active</option>
                <option value="Loan Pending">Loan Pending</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="museum-label">Loan Partner Alias</label>
              <input value={loanPartnerAlias} onChange={(e) => setLoanPartnerAlias(e.target.value)} className="museum-input" />
            </div>
          </div>
          <div>
            <label className="museum-label">Assign Collection Objects ({selectedArtIds.length} selected)</label>
            <div className="max-h-40 overflow-y-auto border border-sandstone-200 dark:border-ink-700 rounded-lg p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {artefacts.filter((a) => !a.archived).map((a) => {
                const checked = selectedArtIds.includes(a.id);
                const hasConflict = liveConflicts.some((c) => c.artefactId === a.id);
                return (
                  <label key={a.id} className={`flex items-center gap-2 p-1.5 rounded text-xs cursor-pointer ${hasConflict ? 'bg-amber-50 dark:bg-amber-900/25' : 'hover:bg-sandstone-50 dark:hover:bg-ink-800'}`}>
                    <input type="checkbox" checked={checked} onChange={() => toggleArtefact(a.id)} className="rounded border-sandstone-300 text-bronze-600" />
                    <span className="truncate font-medium">{a.accessionId} — {a.title}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <div>
            <label className="museum-label">Agreement Note (Demo)</label>
            <textarea rows={2} value={agreementNote} onChange={(e) => setAgreementNote(e.target.value)} className="museum-input" />
          </div>
        </form>
      </Modal>
    </div>
  );
};
