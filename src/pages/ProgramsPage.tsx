import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Download, List, Plus } from 'lucide-react';
import { useMuseumStore } from '../store/useMuseumStore';
import type { ProgramEvent, ProgramStatus } from '../types/domain';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { exportToCsv } from '../utils/export';
import { formatDate, formatInr, todayIso } from '../utils/format';
import { ROLES } from '../data/roles';

export const ProgramsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const programs = useMuseumStore((s) => s.programs);
  const branches = useMuseumStore((s) => s.branches);
  const exhibitions = useMuseumStore((s) => s.exhibitions);
  const settings = useMuseumStore((s) => s.settings);
  const createProgram = useMuseumStore((s) => s.createProgram);
  const updateProgram = useMuseumStore((s) => s.updateProgram);
  const addToast = useMuseumStore((s) => s.addToast);

  const perms = ROLES[settings.activeRole].permissions.programs;
  const brMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [branchId, setBranchId] = useState(branches[0]?.id || 'br-chennai');
  const [exhibitionId, setExhibitionId] = useState('');
  const [date, setDate] = useState(todayIso());
  const [audienceType, setAudienceType] = useState(settings.dictionaries.audienceTypes[0]);
  const [capacity, setCapacity] = useState(40);
  const [bookingCount, setBookingCount] = useState(10);
  const [staffAlias, setStaffAlias] = useState('D. Revathi (Coordinator)');
  const [expensesInr, setExpensesInr] = useState(5000);
  const [feedbackNote, setFeedbackNote] = useState('');

  const selectedDetail = id ? programs.find((p) => p.id === id) : undefined;
  const activePrograms = useMemo(() => programs.filter((p) => !p.archived), [programs]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createProgram({
      title,
      branchId,
      exhibitionId: exhibitionId || undefined,
      date,
      audienceType,
      capacity: Math.max(1, Number(capacity)),
      bookingCount: Math.max(0, Number(bookingCount)),
      attendanceCount: 0,
      staffAlias,
      expensesInr: Math.max(0, Number(expensesInr)),
      feedbackNote,
      status: 'Scheduled',
    });
    if (!res.ok) {
      addToast({ type: 'error', title: 'Error', description: res.error });
      return;
    }
    addToast({ type: 'success', title: 'Program scheduled', description: res.data?.refCode });
    setCreateOpen(false);
    setTitle('');
    setFeedbackNote('');
  };

  if (selectedDetail) {
    return (
      <div className="space-y-5">
        <button type="button" onClick={() => navigate('/programs')} className="btn-ghost text-xs">
          <ArrowLeft className="w-4 h-4" /> Back to Programs
        </button>
        <div className="museum-card demo-watermark p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono text-xs font-semibold text-bronze-700">{selectedDetail.refCode}</span>
              <h1 className="font-display text-3xl font-semibold mt-0.5">{selectedDetail.title}</h1>
            </div>
            <StatusBadge status={selectedDetail.status} className="text-xs px-3 py-1" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-sandstone-200 dark:border-ink-800 text-sm">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Date</p>
              <p>{formatDate(selectedDetail.date, settings.profile.dateFormat)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Audience</p>
              <p>{selectedDetail.audienceType}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Bookings / Attendance</p>
              <p className="font-semibold">{selectedDetail.bookingCount} / {selectedDetail.attendanceCount} (cap {selectedDetail.capacity})</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Expenses (Demo)</p>
              <p className="font-semibold">{formatInr(selectedDetail.expensesInr)}</p>
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-sandstone-50 dark:bg-ink-950/60 border border-sandstone-200 dark:border-ink-800 text-xs">
            <strong>Lead Staff:</strong> {selectedDetail.staffAlias} · <strong>Site:</strong> {brMap.get(selectedDetail.branchId)?.name}
            <p className="mt-2"><strong>Feedback Note:</strong> {selectedDetail.feedbackNote || 'None recorded yet.'}</p>
          </div>
          {perms.update && selectedDetail.status !== 'Completed' && (
            <button
              type="button"
              onClick={() => {
                updateProgram(selectedDetail.id, {
                  status: 'Completed' as ProgramStatus,
                  attendanceCount: selectedDetail.attendanceCount || selectedDetail.bookingCount,
                });
                addToast({ type: 'success', title: 'Marked completed', description: 'Attendance updated.' });
              }}
              className="btn-primary text-xs"
            >
              Mark Completed &amp; Log Attendance
            </button>
          )}
        </div>
      </div>
    );
  }

  const columns: ColumnDef<ProgramEvent>[] = [
    { key: 'ref', header: 'Ref ID', sortable: true, sortValue: (p) => p.refCode, render: (p) => <span className="font-mono text-xs font-semibold text-bronze-700">{p.refCode}</span> },
    { key: 'title', header: 'Program', sortable: true, sortValue: (p) => p.title, render: (p) => <span className="font-medium text-sm">{p.title}</span> },
    { key: 'date', header: 'Date', sortable: true, sortValue: (p) => p.date, render: (p) => <span className="text-xs whitespace-nowrap">{formatDate(p.date, settings.profile.dateFormat)}</span> },
    { key: 'audience', header: 'Audience', render: (p) => <span className="text-xs">{p.audienceType}</span> },
    { key: 'bookings', header: 'Bookings', sortable: true, sortValue: (p) => p.bookingCount, render: (p) => <span className="text-xs">{p.bookingCount} / {p.capacity}</span> },
    { key: 'attendance', header: 'Attendance', sortable: true, sortValue: (p) => p.attendanceCount, render: (p) => <span className="text-xs font-semibold">{p.attendanceCount}</span> },
    { key: 'expenses', header: 'Expenses', sortable: true, sortValue: (p) => p.expensesInr, render: (p) => <span className="text-xs">{formatInr(p.expensesInr)}</span> },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Programs & Calendar"
        subtitle="Public lectures, school workshops, attendance tracking, and program expense notes."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-sandstone-300 dark:border-ink-700 overflow-hidden bg-white dark:bg-ink-900">
              <button type="button" onClick={() => setViewMode('table')} className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'table' ? 'bg-ink-900 text-white dark:bg-bronze-500 dark:text-ink-950' : ''}`}>
                <List className="w-3.5 h-3.5" /> Table
              </button>
              <button type="button" onClick={() => setViewMode('calendar')} className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'calendar' ? 'bg-ink-900 text-white dark:bg-bronze-500 dark:text-ink-950' : ''}`}>
                <CalendarDays className="w-3.5 h-3.5" /> Calendar List
              </button>
            </div>
            {perms.export && (
              <button
                type="button"
                onClick={() => {
                  exportToCsv('leo-museumflow-programs', activePrograms, [
                    { header: 'Ref ID', accessor: (p) => p.refCode },
                    { header: 'Program', accessor: (p) => p.title },
                    { header: 'Date', accessor: (p) => p.date },
                    { header: 'Audience', accessor: (p) => p.audienceType },
                    { header: 'Bookings', accessor: (p) => p.bookingCount },
                    { header: 'Attendance', accessor: (p) => p.attendanceCount },
                    { header: 'Expenses INR', accessor: (p) => p.expensesInr },
                    { header: 'Status', accessor: (p) => p.status },
                  ]);
                  addToast({ type: 'info', title: 'Programs CSV exported' });
                }}
                className="btn-secondary text-xs py-1.5"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            )}
            {perms.create && (
              <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary text-xs py-1.5">
                <Plus className="w-3.5 h-3.5" /> Schedule Program
              </button>
            )}
          </>
        }
      />

      {viewMode === 'table' ? (
        <DataTable
          data={activePrograms}
          columns={columns}
          searchPlaceholder="Search program, audience, staff…"
          searchFilter={(p, q) =>
            p.title.toLowerCase().includes(q) ||
            p.audienceType.toLowerCase().includes(q) ||
            p.staffAlias.toLowerCase().includes(q)
          }
          onRowClick={(p) => navigate(`/programs/${p.id}`)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...activePrograms].sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => navigate(`/programs/${p.id}`)}
              className="museum-card-hover p-4 text-left space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-bronze-700">{formatDate(p.date, settings.profile.dateFormat)}</span>
                <StatusBadge status={p.status} />
              </div>
              <h3 className="font-display text-lg font-semibold leading-snug">{p.title}</h3>
              <p className="text-xs text-ink-500">{p.audienceType} · {brMap.get(p.branchId)?.city}</p>
              <div className="pt-2 border-t border-sandstone-100 dark:border-ink-800 flex justify-between text-xs">
                <span>{p.bookingCount}/{p.capacity} booked</span>
                <span className="font-medium">{formatInr(p.expensesInr)}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Public Program"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" form="create-prog-form" className="btn-primary">Save Program</button>
          </>
        }
      >
        <form id="create-prog-form" onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="museum-label">Program Title *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="museum-input" required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="museum-label">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="museum-input" required />
            </div>
            <div>
              <label className="museum-label">Audience Type</label>
              <select value={audienceType} onChange={(e) => setAudienceType(e.target.value)} className="museum-input">
                {settings.dictionaries.audienceTypes.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="museum-label">Site / Branch</label>
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="museum-input">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="museum-label">Linked Exhibition (optional)</label>
              <select value={exhibitionId} onChange={(e) => setExhibitionId(e.target.value)} className="museum-input">
                <option value="">None</option>
                {exhibitions.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
              </select>
            </div>
            <div>
              <label className="museum-label">Capacity</label>
              <input type="number" min={1} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} className="museum-input" />
            </div>
            <div>
              <label className="museum-label">Initial Bookings</label>
              <input type="number" min={0} value={bookingCount} onChange={(e) => setBookingCount(Number(e.target.value))} className="museum-input" />
            </div>
            <div>
              <label className="museum-label">Lead Staff Alias</label>
              <input value={staffAlias} onChange={(e) => setStaffAlias(e.target.value)} className="museum-input" />
            </div>
            <div>
              <label className="museum-label">Demo Expenses (INR)</label>
              <input type="number" min={0} value={expensesInr} onChange={(e) => setExpensesInr(Number(e.target.value))} className="museum-input" />
            </div>
          </div>
          <div>
            <label className="museum-label">Feedback / Description Note</label>
            <textarea rows={2} value={feedbackNote} onChange={(e) => setFeedbackNote(e.target.value)} className="museum-input" />
          </div>
        </form>
      </Modal>
    </div>
  );
};
