import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Plus,
} from 'lucide-react';
import { addDays, format } from 'date-fns';
import { useMuseumStore } from '../store/useMuseumStore';
import type { ConditionCategory, ConditionRecord, ConditionStatus } from '../types/domain';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { exportToCsv } from '../utils/export';
import { formatDate, todayIso } from '../utils/format';
import { isConditionReviewOverdue } from '../utils/rules';
import { ROLES } from '../data/roles';

export const ConditionsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const conditions = useMuseumStore((s) => s.conditions);
  const artefacts = useMuseumStore((s) => s.artefacts);
  const settings = useMuseumStore((s) => s.settings);
  const createCondition = useMuseumStore((s) => s.createCondition);
  const transitionCondition = useMuseumStore((s) => s.transitionCondition);
  const addToast = useMuseumStore((s) => s.addToast);

  const perms = ROLES[settings.activeRole].permissions.conditions;
  const artMap = useMemo(() => new Map(artefacts.map((a) => [a.id, a])), [artefacts]);

  const [catFilter, setCatFilter] = useState('all');
  const [onlyExceptions, setOnlyExceptions] = useState(false);
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1' && perms.create);

  const defaultArtId = searchParams.get('artefact') || artefacts.find((a) => !a.archived)?.id || '';
  const [artefactId, setArtefactId] = useState(defaultArtId);
  const [inspectionDate, setInspectionDate] = useState(todayIso());
  const [category, setCategory] = useState<ConditionCategory>('Good');
  const [observationNote, setObservationNote] = useState('');
  const [reviewerAlias, setReviewerAlias] = useState(ROLES[settings.activeRole].actorAlias);
  const [nextReviewDate, setNextReviewDate] = useState(
    format(addDays(new Date(), settings.profile.defaultConditionReviewDays), 'yyyy-MM-dd')
  );
  const [exceptionFlag, setExceptionFlag] = useState(false);
  const [imageRef, setImageRef] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);

  const selectedDetail = id ? conditions.find((c) => c.id === id) : undefined;

  const filtered = useMemo(() => {
    return conditions.filter((c) => {
      if (c.archived) return false;
      if (catFilter !== 'all' && c.conditionCategory !== catFilter) return false;
      if (onlyExceptions && !c.exceptionFlag && c.status !== 'Exception Open') return false;
      return true;
    });
  }, [conditions, catFilter, onlyExceptions]);

  const handleImageFile = (file: File | undefined) => {
    if (!file || file.size > 2 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImageDataUrl(String(reader.result));
      setImageRef(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createCondition({
      artefactId,
      inspectionDate,
      conditionCategory: category,
      observationNote: observationNote || 'Fictional staff observation note.',
      imageRef: imageRef || 'Sample documentation note',
      imageDataUrl,
      reviewerAlias,
      nextReviewDate,
      exceptionFlag: exceptionFlag || category === 'Fragile' || category === 'Attention Required',
      status: exceptionFlag || category === 'Attention Required' ? 'Exception Open' : 'Recorded',
      reviewDecisionNote: '',
    });
    if (!res.ok) {
      addToast({ type: 'error', title: 'Error', description: res.error });
      return;
    }
    addToast({ type: 'success', title: 'Observation logged', description: `${res.data?.refCode} recorded.` });
    setCreateOpen(false);
    setObservationNote('');
  };

  const columns: ColumnDef<ConditionRecord>[] = [
    {
      key: 'ref',
      header: 'Ref ID',
      sortable: true,
      sortValue: (c) => c.refCode,
      render: (c) => <span className="font-mono text-xs font-semibold text-bronze-700 dark:text-bronze-300">{c.refCode}</span>,
    },
    {
      key: 'object',
      header: 'Object',
      sortable: true,
      sortValue: (c) => artMap.get(c.artefactId)?.title ?? '',
      render: (c) => {
        const a = artMap.get(c.artefactId);
        return (
          <div className="max-w-[190px]">
            <div className="font-medium truncate">{a?.title ?? 'Unknown'}</div>
            <div className="text-[10px] font-mono text-ink-400">{a?.accessionId}</div>
          </div>
        );
      },
    },
    {
      key: 'date',
      header: 'Inspection Date',
      sortable: true,
      sortValue: (c) => c.inspectionDate,
      render: (c) => <span className="text-xs whitespace-nowrap">{formatDate(c.inspectionDate, settings.profile.dateFormat)}</span>,
    },
    {
      key: 'category',
      header: 'Category',
      sortable: true,
      sortValue: (c) => c.conditionCategory,
      render: (c) => <StatusBadge status={c.conditionCategory} />,
    },
    {
      key: 'note',
      header: 'Observation Note',
      render: (c) => <span className="text-xs text-ink-600 dark:text-sandstone-300 max-w-[210px] block truncate">{c.observationNote}</span>,
    },
    {
      key: 'reviewer',
      header: 'Reviewer',
      defaultHidden: true,
      render: (c) => <span className="text-xs">{c.reviewerAlias}</span>,
    },
    {
      key: 'nextReview',
      header: 'Next Review',
      sortable: true,
      sortValue: (c) => c.nextReviewDate,
      render: (c) => {
        const overdue = isConditionReviewOverdue(c.nextReviewDate, c.status);
        return (
          <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
            <span>{formatDate(c.nextReviewDate, settings.profile.dateFormat)}</span>
            {overdue && <StatusBadge status="Overdue" />}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (c) => c.status,
      render: (c) => <StatusBadge status={c.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (c) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {perms.approve && (c.status === 'Recorded' || c.status === 'Exception Open' || c.status === 'Scheduled') && (
            <button
              type="button"
              onClick={() => {
                transitionCondition(c.id, 'Approved', 'Reviewed and approved in demo workflow.');
                addToast({ type: 'success', title: 'Condition approved', description: c.refCode });
              }}
              className="btn-secondary py-1 px-2 text-[11px]"
            >
              <CheckCircle2 className="w-3 h-3" /> Approve
            </button>
          )}
        </div>
      ),
    },
  ];

  if (selectedDetail) {
    const art = artMap.get(selectedDetail.artefactId);
    const overdue = isConditionReviewOverdue(selectedDetail.nextReviewDate, selectedDetail.status);
    return (
      <div className="space-y-5">
        <button type="button" onClick={() => navigate('/conditions')} className="btn-ghost text-xs">
          <ArrowLeft className="w-4 h-4" /> Back to Condition Records
        </button>
        <div className="museum-card demo-watermark p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono text-xs font-semibold text-bronze-700">{selectedDetail.refCode}</span>
              <h1 className="font-display text-3xl font-semibold mt-0.5">
                Condition Observation — {selectedDetail.conditionCategory}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              {overdue && <StatusBadge status="Overdue" />}
              <StatusBadge status={selectedDetail.status} className="text-xs px-3 py-1" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-3 border-t border-sandstone-200 dark:border-ink-800 text-sm">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Artefact</p>
              {art ? <Link to={`/catalogue/${art.id}`} className="font-medium text-bronze-700 hover:underline">{art.accessionId} — {art.title}</Link> : '—'}
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Inspection Date</p>
              <p>{formatDate(selectedDetail.inspectionDate, settings.profile.dateFormat)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Next Scheduled Review</p>
              <p className={overdue ? 'text-red-700 font-semibold' : ''}>{formatDate(selectedDetail.nextReviewDate, settings.profile.dateFormat)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Reviewer</p>
              <p>{selectedDetail.reviewerAlias}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Image Reference</p>
              <p className="text-xs text-ink-600">{selectedDetail.imageRef || 'None attached'}</p>
            </div>
          </div>

          {selectedDetail.imageDataUrl && (
            <img src={selectedDetail.imageDataUrl} alt="Condition documentation" className="max-h-64 rounded-lg border border-sandstone-200" />
          )}

          <div className="p-3.5 rounded-lg bg-sandstone-50 dark:bg-ink-950/60 border border-sandstone-200 dark:border-ink-800 text-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400 mb-1">
              Staff Observation Note (Fictional Demo Only — No Conservation Procedures)
            </p>
            <p>{selectedDetail.observationNote}</p>
            {selectedDetail.reviewDecisionNote && (
              <p className="text-xs text-ink-500 mt-2 pt-2 border-t border-sandstone-200 dark:border-ink-800">
                <strong>Decision Note:</strong> {selectedDetail.reviewDecisionNote}
              </p>
            )}
          </div>

          {perms.approve && (
            <div className="flex flex-wrap gap-2">
              {(['Approved', 'Exception Open', 'Closed'] as ConditionStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    transitionCondition(selectedDetail.id, st, `Updated to ${st} from detail view`);
                    addToast({ type: 'success', title: `Marked ${st}`, description: selectedDetail.refCode });
                  }}
                  className={st === 'Approved' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
                >
                  Mark {st}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Condition & Review Records"
        subtitle="Fictional visual observation logs, periodic review scheduling, and exception tracking."
        actions={
          <>
            {perms.export && (
              <button
                type="button"
                onClick={() => {
                  exportToCsv('leo-museumflow-conditions', filtered, [
                    { header: 'Ref ID', accessor: (c) => c.refCode },
                    { header: 'Object', accessor: (c) => artMap.get(c.artefactId)?.title ?? '' },
                    { header: 'Inspection Date', accessor: (c) => c.inspectionDate },
                    { header: 'Category', accessor: (c) => c.conditionCategory },
                    { header: 'Next Review', accessor: (c) => c.nextReviewDate },
                    { header: 'Status', accessor: (c) => c.status },
                    { header: 'Observation', accessor: (c) => c.observationNote },
                  ]);
                  addToast({ type: 'info', title: 'Conditions CSV exported' });
                }}
                className="btn-secondary text-xs py-1.5"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            )}
            {perms.create && (
              <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary text-xs py-1.5">
                <Plus className="w-3.5 h-3.5" /> Log Observation
              </button>
            )}
          </>
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search ref ID, observation, object…"
        searchFilter={(c, q) =>
          c.refCode.toLowerCase().includes(q) ||
          c.observationNote.toLowerCase().includes(q) ||
          (artMap.get(c.artefactId)?.title.toLowerCase().includes(q) ?? false)
        }
        onRowClick={(c) => navigate(`/conditions/${c.id}`)}
        filters={
          <>
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="museum-input w-auto py-1.5 text-xs">
              <option value="all">All Conditions</option>
              {(['Excellent', 'Good', 'Fair', 'Fragile', 'Attention Required'] as ConditionCategory[]).map((ct) => (
                <option key={ct} value={ct}>{ct}</option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs text-ink-600 dark:text-sandstone-300 cursor-pointer whitespace-nowrap">
              <input type="checkbox" checked={onlyExceptions} onChange={(e) => setOnlyExceptions(e.target.checked)} className="rounded border-sandstone-300 text-bronze-600" />
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> Exceptions only
            </label>
          </>
        }
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Condition Observation (Demo)"
        subtitle="Record fictional staff notes only. Does not prescribe conservation treatments."
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" form="create-condition-form" className="btn-primary">Save Record</button>
          </>
        }
      >
        <form id="create-condition-form" onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="museum-label">Artefact *</label>
              <select value={artefactId} onChange={(e) => setArtefactId(e.target.value)} className="museum-input" required>
                {artefacts.filter((a) => !a.archived).map((a) => (
                  <option key={a.id} value={a.id}>{a.accessionId} — {a.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="museum-label">Inspection Date</label>
              <input type="date" value={inspectionDate} onChange={(e) => setInspectionDate(e.target.value)} className="museum-input" required />
            </div>
            <div>
              <label className="museum-label">Condition Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as ConditionCategory)} className="museum-input">
                {(['Excellent', 'Good', 'Fair', 'Fragile', 'Attention Required'] as ConditionCategory[]).map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="museum-label">Next Review Date</label>
              <input type="date" value={nextReviewDate} onChange={(e) => setNextReviewDate(e.target.value)} className="museum-input" required />
            </div>
            <div>
              <label className="museum-label">Reviewer</label>
              <input value={reviewerAlias} onChange={(e) => setReviewerAlias(e.target.value)} className="museum-input" />
            </div>
            <div className="sm:col-span-2">
              <label className="museum-label">Optional Local Image Preview</label>
              <input type="file" accept="image/*" onChange={(e) => handleImageFile(e.target.files?.[0])} className="museum-input text-xs py-1.5" />
            </div>
          </div>
          <div>
            <label className="museum-label">Observation Note *</label>
            <textarea rows={3} value={observationNote} onChange={(e) => setObservationNote(e.target.value)} placeholder="Describe fictional visual observation…" className="museum-input" required />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-ink-700 dark:text-sandstone-200 cursor-pointer">
            <input type="checkbox" checked={exceptionFlag} onChange={(e) => setExceptionFlag(e.target.checked)} className="rounded border-sandstone-300 text-bronze-600" />
            Flag as condition exception (sets object to Under Review)
          </label>
        </form>
      </Modal>
    </div>
  );
};
