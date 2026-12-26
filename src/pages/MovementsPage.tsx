import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  LayoutGrid,
  List,
  Plus,
  Truck,
  XCircle,
  ArrowLeft,
} from 'lucide-react';
import { useMuseumStore } from '../store/useMuseumStore';
import type { MovementRecord, MovementStatus } from '../types/domain';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { exportToCsv } from '../utils/export';
import { formatDate, formatDateTime, todayIso } from '../utils/format';
import { ROLES } from '../data/roles';

export const MovementsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const movements = useMuseumStore((s) => s.movements);
  const artefacts = useMuseumStore((s) => s.artefacts);
  const locations = useMuseumStore((s) => s.locations);
  const branches = useMuseumStore((s) => s.branches);
  const settings = useMuseumStore((s) => s.settings);
  const createMovement = useMuseumStore((s) => s.createMovement);
  const transitionMovement = useMuseumStore((s) => s.transitionMovement);
  const addToast = useMuseumStore((s) => s.addToast);

  const perms = ROLES[settings.activeRole].permissions.movements;

  const [viewMode, setViewMode] = useState<'table' | 'matrix'>('table');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1' && perms.create);

  const defaultArtId = searchParams.get('artefact') || artefacts.find((a) => !a.archived)?.id || '';
  const [artefactId, setArtefactId] = useState(defaultArtId);
  const [toLocationId, setToLocationId] = useState(locations[1]?.id || locations[0]?.id || '');
  const [movementDate, setMovementDate] = useState(todayIso());
  const [movementType, setMovementType] = useState<MovementRecord['movementType']>('Internal Transfer');
  const [reason, setReason] = useState(settings.dictionaries.movementReasons[0]);
  const [handlerAlias, setHandlerAlias] = useState('P. Karthik (Art Handler)');
  const [initialStatus, setInitialStatus] = useState<MovementStatus>('Requested');
  const [formError, setFormError] = useState('');

  const artMap = useMemo(() => new Map(artefacts.map((a) => [a.id, a])), [artefacts]);
  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);
  const brMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const selectedDetail = id ? movements.find((m) => m.id === id) : undefined;

  const filtered = useMemo(() => {
    return movements.filter((m) => {
      if (m.archived) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      return true;
    });
  }, [movements, statusFilter]);

  const locationOccupancy = useMemo(() => {
    return locations.map((loc) => {
      const occupants = artefacts.filter((a) => !a.archived && a.currentLocationId === loc.id);
      return { loc, occupants, pct: loc.capacity > 0 ? Math.min(100, Math.round((occupants.length / loc.capacity) * 100)) : 0 };
    });
  }, [locations, artefacts]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const art = artMap.get(artefactId);
    const dest = locMap.get(toLocationId);
    if (!art || !dest) {
      setFormError('Select a valid object and destination.');
      return;
    }
    const res = createMovement({
      artefactId: art.id,
      fromLocationId: art.currentLocationId,
      toLocationId: dest.id,
      storageRoom: dest.room,
      caseShelf: dest.caseShelf,
      movementDate,
      reason,
      movementType,
      handlerAlias,
      reviewerAlias: initialStatus === 'Completed' ? ROLES[settings.activeRole].actorAlias : 'Pending Review',
      status: initialStatus,
      reviewNote: '',
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not create movement.');
      return;
    }
    addToast({
      type: 'success',
      title: 'Movement recorded',
      description:
        initialStatus === 'Completed'
          ? `${res.data?.refCode} completed and object location updated atomically.`
          : `${res.data?.refCode} queued as ${initialStatus}.`,
    });
    setCreateOpen(false);
  };

  const handleTransition = (m: MovementRecord, status: MovementStatus, note?: string) => {
    const r = transitionMovement(m.id, status, note);
    if (r.ok) {
      addToast({
        type: status === 'Rejected' ? 'warning' : 'success',
        title: `Movement ${status}`,
        description: status === 'Completed' ? `${m.refCode}: object location updated.` : `${m.refCode} updated.`,
      });
    }
  };

  const columns: ColumnDef<MovementRecord>[] = [
    {
      key: 'ref',
      header: 'Ref ID',
      sortable: true,
      sortValue: (m) => m.refCode,
      render: (m) => <span className="font-mono text-xs font-semibold text-bronze-700 dark:text-bronze-300">{m.refCode}</span>,
    },
    {
      key: 'object',
      header: 'Object',
      sortable: true,
      sortValue: (m) => artMap.get(m.artefactId)?.title ?? '',
      render: (m) => {
        const a = artMap.get(m.artefactId);
        return (
          <div className="max-w-[190px]">
            <div className="font-medium truncate">{a?.title ?? 'Unknown'}</div>
            <div className="text-[10px] font-mono text-ink-400">{a?.accessionId}</div>
          </div>
        );
      },
    },
    {
      key: 'route',
      header: 'From → To Location',
      render: (m) => {
        const from = locMap.get(m.fromLocationId);
        const to = locMap.get(m.toLocationId);
        return (
          <div className="text-xs leading-snug">
            <span className="text-ink-500">{from?.code ?? '—'}</span>
            <span className="mx-1.5 text-bronze-600">→</span>
            <span className="font-medium">{to?.room ?? m.storageRoom}</span>
            <div className="text-[10px] text-ink-400">{m.caseShelf}</div>
          </div>
        );
      },
    },
    {
      key: 'date',
      header: 'Movement Date',
      sortable: true,
      sortValue: (m) => m.movementDate,
      render: (m) => <span className="text-xs whitespace-nowrap">{formatDate(m.movementDate, settings.profile.dateFormat)}</span>,
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (m) => <span className="text-xs text-ink-600 dark:text-sandstone-300 max-w-[170px] block truncate">{m.reason}</span>,
    },
    {
      key: 'handler',
      header: 'Handler',
      defaultHidden: true,
      render: (m) => <span className="text-xs">{m.handlerAlias}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (m) => m.status,
      render: (m) => <StatusBadge status={m.status} />,
    },
    {
      key: 'actions',
      header: 'Workflow',
      render: (m) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {perms.approve && m.status === 'Requested' && (
            <>
              <button type="button" onClick={() => handleTransition(m, 'Approved', 'Approved by reviewer')} className="btn-secondary py-1 px-2 text-[11px]" title="Approve">
                Approve
              </button>
              <button type="button" onClick={() => handleTransition(m, 'Rejected', 'Declined during review')} className="p-1 text-red-600 hover:bg-red-50 rounded" title="Reject">
                <XCircle className="w-4 h-4" />
              </button>
            </>
          )}
          {perms.approve && m.status === 'Approved' && (
            <button type="button" onClick={() => handleTransition(m, 'In Transit')} className="btn-secondary py-1 px-2 text-[11px]">
              <Truck className="w-3 h-3" /> Dispatch
            </button>
          )}
          {perms.approve && (m.status === 'In Transit' || m.status === 'Approved') && (
            <button type="button" onClick={() => handleTransition(m, 'Completed', 'Placement confirmed')} className="btn-bronze py-1 px-2 text-[11px]">
              <CheckCircle2 className="w-3 h-3" /> Complete
            </button>
          )}
        </div>
      ),
    },
  ];

  // Detail route rendering
  if (selectedDetail) {
    const art = artMap.get(selectedDetail.artefactId);
    const fromLoc = locMap.get(selectedDetail.fromLocationId);
    const toLoc = locMap.get(selectedDetail.toLocationId);
    return (
      <div className="space-y-5">
        <button type="button" onClick={() => navigate('/movements')} className="btn-ghost text-xs">
          <ArrowLeft className="w-4 h-4" /> Back to Movements
        </button>
        <div className="museum-card demo-watermark p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono text-xs font-semibold text-bronze-700">{selectedDetail.refCode}</span>
              <h1 className="font-display text-3xl font-semibold mt-0.5">{selectedDetail.movementType}</h1>
            </div>
            <StatusBadge status={selectedDetail.status} className="text-xs px-3 py-1" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-3 border-t border-sandstone-200 dark:border-ink-800 text-sm">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Linked Object</p>
              {art ? (
                <Link to={`/catalogue/${art.id}`} className="font-medium text-bronze-700 hover:underline">
                  {art.accessionId} — {art.title}
                </Link>
              ) : '—'}
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">From Location</p>
              <p className="font-medium">{fromLoc ? `${fromLoc.room} (${fromLoc.caseShelf})` : '—'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">To Location</p>
              <p className="font-medium">{toLoc ? `${toLoc.room} (${toLoc.caseShelf})` : selectedDetail.storageRoom}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Movement Date</p>
              <p>{formatDate(selectedDetail.movementDate, settings.profile.dateFormat)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Handler / Reviewer</p>
              <p>{selectedDetail.handlerAlias}</p>
              <p className="text-xs text-ink-500">Reviewed by: {selectedDetail.reviewerAlias}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Last Updated</p>
              <p>{formatDateTime(selectedDetail.updatedAt)}</p>
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-sandstone-50 dark:bg-ink-950/60 border border-sandstone-200 dark:border-ink-800 text-xs space-y-1">
            <p><strong className="uppercase tracking-wider text-ink-500">Reason:</strong> {selectedDetail.reason}</p>
            {selectedDetail.reviewNote && <p><strong className="uppercase tracking-wider text-ink-500">Review Note:</strong> {selectedDetail.reviewNote}</p>}
          </div>
          {perms.approve && (selectedDetail.status === 'Requested' || selectedDetail.status === 'Approved' || selectedDetail.status === 'In Transit') && (
            <div className="flex flex-wrap gap-2 pt-2">
              {selectedDetail.status === 'Requested' && (
                <>
                  <button type="button" onClick={() => handleTransition(selectedDetail, 'Approved', 'Approved via detail view')} className="btn-secondary text-xs">Approve Transfer</button>
                  <button type="button" onClick={() => handleTransition(selectedDetail, 'Rejected', 'Rejected via detail view')} className="btn-danger text-xs">Reject Request</button>
                </>
              )}
              {(selectedDetail.status === 'Approved' || selectedDetail.status === 'In Transit') && (
                <button type="button" onClick={() => handleTransition(selectedDetail, 'Completed', 'Confirmed at destination')} className="btn-primary text-xs">
                  Mark Completed &amp; Update Location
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
        title="Storage & Object Movements"
        subtitle="Track single current location and movement history. Completing a transfer updates the object location atomically."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-sandstone-300 dark:border-ink-700 overflow-hidden bg-white dark:bg-ink-900">
              <button type="button" onClick={() => setViewMode('table')} className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'table' ? 'bg-ink-900 text-white dark:bg-bronze-500 dark:text-ink-950' : ''}`}>
                <List className="w-3.5 h-3.5" /> Ledger
              </button>
              <button type="button" onClick={() => setViewMode('matrix')} className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'matrix' ? 'bg-ink-900 text-white dark:bg-bronze-500 dark:text-ink-950' : ''}`}>
                <LayoutGrid className="w-3.5 h-3.5" /> Room Matrix
              </button>
            </div>
            {perms.export && (
              <button
                type="button"
                onClick={() => {
                  exportToCsv('leo-museumflow-movements', filtered, [
                    { header: 'Ref ID', accessor: (m) => m.refCode },
                    { header: 'Accession ID', accessor: (m) => artMap.get(m.artefactId)?.accessionId ?? '' },
                    { header: 'Object', accessor: (m) => artMap.get(m.artefactId)?.title ?? '' },
                    { header: 'To Room', accessor: (m) => m.storageRoom },
                    { header: 'Case/Shelf', accessor: (m) => m.caseShelf },
                    { header: 'Date', accessor: (m) => m.movementDate },
                    { header: 'Status', accessor: (m) => m.status },
                  ]);
                  addToast({ type: 'info', title: 'Movements CSV exported' });
                }}
                className="btn-secondary text-xs py-1.5"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            )}
            {perms.create && (
              <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary text-xs py-1.5">
                <Plus className="w-3.5 h-3.5" /> Log Movement
              </button>
            )}
          </>
        }
      />

      {viewMode === 'table' ? (
        <DataTable
          data={filtered}
          columns={columns}
          searchPlaceholder="Search ref ID, room, reason…"
          searchFilter={(m, q) =>
            m.refCode.toLowerCase().includes(q) ||
            m.storageRoom.toLowerCase().includes(q) ||
            m.reason.toLowerCase().includes(q) ||
            (artMap.get(m.artefactId)?.title.toLowerCase().includes(q) ?? false)
          }
          onRowClick={(m) => navigate(`/movements/${m.id}`)}
          filters={
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="museum-input w-auto py-1.5 text-xs">
              <option value="all">All Statuses</option>
              {(['Requested', 'Approved', 'In Transit', 'Completed', 'Rejected', 'Cancelled'] as MovementStatus[]).map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {locationOccupancy.map(({ loc, occupants, pct }) => (
            <div key={loc.id} className="museum-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-bronze-700 dark:text-bronze-300">{loc.code}</span>
                  <h3 className="font-display text-lg font-semibold leading-snug">{loc.room}</h3>
                  <p className="text-xs text-ink-500">{loc.caseShelf} · {brMap.get(loc.branchId)?.city}</p>
                </div>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-sandstone-100 dark:bg-ink-800 text-ink-600 dark:text-sandstone-300">
                  {loc.zoneType}
                </span>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-ink-500">Occupancy</span>
                  <span className="font-semibold">{occupants.length} / {loc.capacity}</span>
                </div>
                <div className="h-2 rounded-full bg-sandstone-200 dark:bg-ink-800 overflow-hidden">
                  <div className="h-full bg-bronze-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="space-y-1 pt-1">
                {occupants.length === 0 ? (
                  <p className="text-xs text-ink-400 italic">No artefacts currently stored here.</p>
                ) : (
                  occupants.map((a) => (
                    <Link key={a.id} to={`/catalogue/${a.id}`} className="flex items-center justify-between text-xs py-1 px-2 rounded hover:bg-sandstone-50 dark:hover:bg-ink-800">
                      <span className="truncate font-medium">{a.title}</span>
                      <span className="font-mono text-[10px] text-bronze-700 shrink-0 ml-2">{a.accessionId}</span>
                    </Link>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Object Movement"
        subtitle="Non-hazardous internal transfers and gallery placement tracking (demo only)"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" form="create-movement-form" className="btn-primary">Save Movement</button>
          </>
        }
      >
        <form id="create-movement-form" onSubmit={handleCreate} className="space-y-3.5">
          {formError && <div className="p-2.5 rounded-lg bg-red-50 text-xs text-red-700 border border-red-200">{formError}</div>}
          <div>
            <label className="museum-label">Collection Object *</label>
            <select value={artefactId} onChange={(e) => setArtefactId(e.target.value)} className="museum-input" required>
              {artefacts.filter((a) => !a.archived).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.accessionId} — {a.title} (at {locMap.get(a.currentLocationId)?.code ?? '?'})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="museum-label">Destination Location *</label>
              <select value={toLocationId} onChange={(e) => setToLocationId(e.target.value)} className="museum-input" required>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>{l.code} — {l.room} ({l.caseShelf})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="museum-label">Movement Date *</label>
              <input type="date" value={movementDate} onChange={(e) => setMovementDate(e.target.value)} className="museum-input" required />
            </div>
            <div>
              <label className="museum-label">Movement Type</label>
              <select value={movementType} onChange={(e) => setMovementType(e.target.value as MovementRecord['movementType'])} className="museum-input">
                <option value="Internal Transfer">Internal Transfer</option>
                <option value="Gallery Install">Gallery Install</option>
                <option value="Gallery De-install">Gallery De-install</option>
                <option value="Loan Dispatch">Loan Dispatch</option>
                <option value="Loan Return">Loan Return</option>
              </select>
            </div>
            <div>
              <label className="museum-label">Initial Status</label>
              <select value={initialStatus} onChange={(e) => setInitialStatus(e.target.value as MovementStatus)} className="museum-input">
                <option value="Requested">Requested (Needs Review)</option>
                {perms.approve && <option value="Approved">Approved</option>}
                {perms.approve && <option value="Completed">Completed (Update Location Now)</option>}
              </select>
            </div>
          </div>
          <div>
            <label className="museum-label">Handler Alias</label>
            <input value={handlerAlias} onChange={(e) => setHandlerAlias(e.target.value)} className="museum-input" />
          </div>
          <div>
            <label className="museum-label">Reason *</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)} className="museum-input" required />
          </div>
        </form>
      </Modal>
    </div>
  );
};
