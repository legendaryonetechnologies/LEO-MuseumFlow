import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Copy,
  Download,
  Eye,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useMuseumStore } from '../store/useMuseumStore';
import type { Artefact, ArtefactStatus } from '../types/domain';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ArtefactThumbnail } from '../components/ui/ArtefactThumbnail';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ARTWORK_PRESETS } from '../utils/artworks';
import { exportToCsv, exportToExcel } from '../utils/export';
import { formatDate } from '../utils/format';
import { ROLES } from '../data/roles';

const ALL_STATUSES: ArtefactStatus[] = [
  'Draft',
  'Catalogued',
  'In Storage',
  'On Display',
  'On Loan',
  'Under Review',
  'Archived',
];

export const CataloguePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const artefacts = useMuseumStore((s) => s.artefacts);
  const locations = useMuseumStore((s) => s.locations);
  const settings = useMuseumStore((s) => s.settings);
  const createArtefact = useMuseumStore((s) => s.createArtefact);
  const duplicateArtefact = useMuseumStore((s) => s.duplicateArtefact);
  const setArtefactArchive = useMuseumStore((s) => s.setArtefactArchive);
  const bulkUpdateArtefactStatus = useMuseumStore((s) => s.bulkUpdateArtefactStatus);
  const addToast = useMuseumStore((s) => s.addToast);

  const perms = ROLES[settings.activeRole].permissions.catalogue;

  const [viewMode, setViewMode] = useState<'table' | 'gallery'>(
    searchParams.get('view') === 'gallery' ? 'gallery' : 'table'
  );
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');
  const [categoryFilter, setCategoryFilter] = useState<string>(searchParams.get('category') || 'all');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1' && perms.create);
  const [archiveTarget, setArchiveTarget] = useState<Artefact | null>(null);

  // Create form state
  const [accessionId, setAccessionId] = useState(`${settings.numbering.accessionPrefix}-${String(artefacts.length + 1).padStart(3, '0')}`);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(settings.dictionaries.categories[0]);
  const [culture, setCulture] = useState(settings.dictionaries.cultures[0]);
  const [period, setPeriod] = useState(settings.dictionaries.periods[0]);
  const [materials, setMaterials] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [provenanceNote, setProvenanceNote] = useState('');
  const [locationId, setLocationId] = useState(locations[0]?.id || '');
  const [status, setStatus] = useState<ArtefactStatus>('Catalogued');
  const [artworkKey, setArtworkKey] = useState('nataraja_study');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [imageRef, setImageRef] = useState('');
  const [estValue, setEstValue] = useState(125000);
  const [formError, setFormError] = useState('');

  const filteredData = useMemo(() => {
    return artefacts.filter((a) => {
      if (!showArchived && a.archived) return false;
      if (settings.activeBranchFilter !== 'all' && a.branchId !== settings.activeBranchFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      return true;
    });
  }, [artefacts, showArchived, settings.activeBranchFilter, statusFilter, categoryFilter]);

  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);

  const handleImageFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setFormError('Image must be under 2 MB for browser storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageDataUrl(String(reader.result));
      setImageRef(file.name);
    };
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setAccessionId(`${settings.numbering.accessionPrefix}-${String(artefacts.length + 1).padStart(3, '0')}`);
    setTitle('');
    setMaterials('');
    setDimensions('');
    setProvenanceNote('');
    setImageDataUrl(undefined);
    setImageRef('');
    setFormError('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!accessionId.trim() || !title.trim() || !materials.trim()) {
      setFormError('Accession ID, object title, and materials are required.');
      return;
    }
    const res = createArtefact({
      accessionId,
      title,
      category,
      creatorCultureLabel: culture,
      periodLabel: period,
      materials,
      dimensions: dimensions || 'Unspecified',
      provenanceNote: provenanceNote || 'Fictional demonstration entry. No formal authenticity certification issued.',
      imageRef: imageRef || `demo-preset:${artworkKey}`,
      imageDataUrl,
      artworkKey,
      branchId: locMap.get(locationId)?.branchId || 'br-chennai',
      currentLocationId: locationId,
      status,
      estimatedDisplayValueInr: Math.max(0, Number(estValue) || 0),
    });
    if (!res.ok) {
      setFormError(res.error || 'Unable to save record.');
      return;
    }
    addToast({ type: 'success', title: 'Artefact accessioned', description: `${res.data?.accessionId} added to catalogue.` });
    setModalOpen(false);
    resetForm();
  };

  const handleExport = (kind: 'csv' | 'xlsx') => {
    const cols = [
      { header: 'Ref ID', accessor: (a: Artefact) => a.refCode },
      { header: 'Accession ID', accessor: (a: Artefact) => a.accessionId },
      { header: 'Title', accessor: (a: Artefact) => a.title },
      { header: 'Category', accessor: (a: Artefact) => a.category },
      { header: 'Culture Label', accessor: (a: Artefact) => a.creatorCultureLabel },
      { header: 'Period Label', accessor: (a: Artefact) => a.periodLabel },
      { header: 'Materials', accessor: (a: Artefact) => a.materials },
      { header: 'Location', accessor: (a: Artefact) => locMap.get(a.currentLocationId)?.room ?? a.currentLocationId },
      { header: 'Status', accessor: (a: Artefact) => a.status },
      { header: 'Updated', accessor: (a: Artefact) => a.updatedAt.slice(0, 10) },
    ];
    if (kind === 'csv') exportToCsv('leo-museumflow-catalogue', filteredData, cols);
    else exportToExcel('leo-museumflow-catalogue', 'Catalogue', filteredData, cols);
    addToast({ type: 'info', title: `Exported ${kind.toUpperCase()}`, description: `${filteredData.length} record(s) exported.` });
  };

  const columns: ColumnDef<Artefact>[] = [
    {
      key: 'image',
      header: 'Item',
      render: (a) => (
        <ArtefactThumbnail artworkKey={a.artworkKey} imageDataUrl={a.imageDataUrl} title={a.title} />
      ),
    },
    {
      key: 'accessionId',
      header: 'Accession ID',
      sortable: true,
      sortValue: (a) => a.accessionId,
      render: (a) => (
        <div>
          <div className="font-mono text-xs font-semibold text-bronze-700 dark:text-bronze-300">
            {a.accessionId}
          </div>
          <div className="text-[10px] text-ink-400">{a.refCode}</div>
        </div>
      ),
    },
    {
      key: 'title',
      header: 'Object Title',
      sortable: true,
      sortValue: (a) => a.title,
      render: (a) => (
        <div className="max-w-[210px]">
          <div className="font-medium text-ink-900 dark:text-sandstone-100 truncate">{a.title}</div>
          <div className="text-[11px] text-ink-500 dark:text-sandstone-400 truncate">
            {locMap.get(a.currentLocationId)?.room ?? '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortable: true,
      sortValue: (a) => a.category,
      render: (a) => <span className="text-xs">{a.category}</span>,
    },
    {
      key: 'culture',
      header: 'Culture Label',
      defaultHidden: true,
      render: (a) => <span className="text-xs text-ink-600 dark:text-sandstone-300">{a.creatorCultureLabel}</span>,
    },
    {
      key: 'period',
      header: 'Period',
      sortable: true,
      sortValue: (a) => a.periodLabel,
      render: (a) => <span className="text-xs text-ink-600 dark:text-sandstone-300">{a.periodLabel}</span>,
    },
    {
      key: 'materials',
      header: 'Materials',
      render: (a) => <span className="text-xs text-ink-600 dark:text-sandstone-300 max-w-[160px] block truncate">{a.materials}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (a) => a.status,
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: 'updated',
      header: 'Updated',
      sortable: true,
      sortValue: (a) => a.updatedAt,
      render: (a) => <span className="text-xs text-ink-500 whitespace-nowrap">{formatDate(a.updatedAt, settings.profile.dateFormat)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (a) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/catalogue/${a.id}`)}
            className="p-1.5 rounded hover:bg-sandstone-200 dark:hover:bg-ink-700 text-ink-600 dark:text-sandstone-300"
            title="View detail"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          {perms.create && (
            <button
              type="button"
              onClick={() => {
                const r = duplicateArtefact(a.id);
                if (r.ok) addToast({ type: 'success', title: 'Record duplicated', description: `Created draft ${r.data?.accessionId}` });
              }}
              className="p-1.5 rounded hover:bg-sandstone-200 dark:hover:bg-ink-700 text-ink-600 dark:text-sandstone-300"
              title="Duplicate as draft"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}
          {perms.archive && (
            <button
              type="button"
              onClick={() => setArchiveTarget(a)}
              className="p-1.5 rounded hover:bg-sandstone-200 dark:hover:bg-ink-700 text-ink-600 dark:text-sandstone-300"
              title={a.archived ? 'Restore' : 'Archive'}
            >
              {a.archived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Collection Catalogue"
        subtitle="Fictional museum object register, metadata & version history. No provenance authenticity certification is implied."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-sandstone-300 dark:border-ink-700 overflow-hidden bg-white dark:bg-ink-900">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'table' ? 'bg-ink-900 text-white dark:bg-bronze-500 dark:text-ink-950' : 'text-ink-600 dark:text-sandstone-300'}`}
              >
                <List className="w-3.5 h-3.5" /> Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('gallery')}
                className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1 ${viewMode === 'gallery' ? 'bg-ink-900 text-white dark:bg-bronze-500 dark:text-ink-950' : 'text-ink-600 dark:text-sandstone-300'}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Gallery
              </button>
            </div>
            {perms.export && (
              <>
                <button type="button" onClick={() => handleExport('csv')} className="btn-secondary text-xs py-1.5">
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
                <button type="button" onClick={() => handleExport('xlsx')} className="btn-secondary text-xs py-1.5">
                  <Download className="w-3.5 h-3.5" /> Excel
                </button>
              </>
            )}
            {perms.create && (
              <button type="button" onClick={() => setModalOpen(true)} className="btn-primary text-xs py-1.5">
                <Plus className="w-3.5 h-3.5" /> New Artefact
              </button>
            )}
          </>
        }
      />

      {/* Shared Filters for Gallery */}
      {viewMode === 'gallery' && (
        <div className="museum-card p-3.5 mb-4 flex flex-wrap items-center gap-2">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="museum-input w-auto py-1.5 text-xs">
            <option value="all">All Statuses</option>
            {ALL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="museum-input w-auto py-1.5 text-xs">
            <option value="all">All Categories</option>
            {settings.dictionaries.categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs text-ink-600 dark:text-sandstone-300 ml-auto cursor-pointer">
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="rounded border-sandstone-300 text-bronze-600" />
            Show archived
          </label>
        </div>
      )}

      {viewMode === 'table' ? (
        <DataTable
          data={filteredData}
          columns={columns}
          selectable={perms.update}
          searchPlaceholder="Search accession ID, title, materials…"
          searchFilter={(a, q) =>
            a.accessionId.toLowerCase().includes(q) ||
            a.title.toLowerCase().includes(q) ||
            a.category.toLowerCase().includes(q) ||
            a.materials.toLowerCase().includes(q) ||
            a.refCode.toLowerCase().includes(q)
          }
          onRowClick={(a) => navigate(`/catalogue/${a.id}`)}
          filters={
            <>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="museum-input w-auto py-1.5 text-xs">
                <option value="all">All Statuses</option>
                {ALL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="museum-input w-auto py-1.5 text-xs">
                <option value="all">All Categories</option>
                {settings.dictionaries.categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs text-ink-600 dark:text-sandstone-300 cursor-pointer whitespace-nowrap">
                <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="rounded border-sandstone-300 text-bronze-600" />
                Archived
              </label>
            </>
          }
          bulkActions={(ids, clear) => (
            <>
              <button
                type="button"
                className="btn-secondary text-xs py-1"
                onClick={() => {
                  bulkUpdateArtefactStatus(ids, 'In Storage');
                  addToast({ type: 'success', title: 'Updated status', description: `${ids.length} object(s) set to In Storage.` });
                  clear();
                }}
              >
                Mark In Storage
              </button>
              <button
                type="button"
                className="btn-secondary text-xs py-1"
                onClick={() => {
                  bulkUpdateArtefactStatus(ids, 'Under Review');
                  addToast({ type: 'info', title: 'Queued review', description: `${ids.length} object(s) set to Under Review.` });
                  clear();
                }}
              >
                Mark Under Review
              </button>
            </>
          )}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredData.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => navigate(`/catalogue/${a.id}`)}
              className="museum-card-hover overflow-hidden text-left flex flex-col"
            >
              <ArtefactThumbnail
                artworkKey={a.artworkKey}
                imageDataUrl={a.imageDataUrl}
                title={a.title}
                className="w-full h-44 object-cover border-0 border-b border-sandstone-200 dark:border-ink-800"
              />
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-bronze-700 dark:text-bronze-300">
                      {a.accessionId}
                    </span>
                    <StatusBadge status={a.status} />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-ink-900 dark:text-sandstone-50 mt-1 leading-snug">
                    {a.title}
                  </h3>
                  <p className="text-xs text-ink-500 dark:text-sandstone-400 mt-0.5">{a.category}</p>
                </div>
                <div className="text-[11px] text-ink-500 dark:text-sandstone-400 pt-2 border-t border-sandstone-100 dark:border-ink-800 flex items-center justify-between">
                  <span className="truncate">{locMap.get(a.currentLocationId)?.room ?? '—'}</span>
                  <span>v{a.version}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Accession New Artefact (Demo)"
        subtitle="Record fictional metadata only. Do not certify authenticity or enter real sensitive records."
        size="xl"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="create-artefact-form" className="btn-primary">Save Accession</button>
          </>
        }
      >
        <form id="create-artefact-form" onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/25 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-200">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="museum-label">Accession ID *</label>
              <input value={accessionId} onChange={(e) => setAccessionId(e.target.value)} className="museum-input font-mono" required />
            </div>
            <div>
              <label className="museum-label">Object Title *</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Chola-Style Brass Lamp Study" className="museum-input" required />
            </div>
            <div>
              <label className="museum-label">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="museum-input">
                {settings.dictionaries.categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="museum-label">Creator / Culture Label</label>
              <select value={culture} onChange={(e) => setCulture(e.target.value)} className="museum-input">
                {settings.dictionaries.cultures.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="museum-label">Period Label</label>
              <select value={period} onChange={(e) => setPeriod(e.target.value)} className="museum-input">
                {settings.dictionaries.periods.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="museum-label">Initial Storage / Gallery Location</label>
              <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="museum-input">
                {locations.map((l) => <option key={l.id} value={l.id}>{l.code} — {l.room} ({l.caseShelf})</option>)}
              </select>
            </div>
            <div>
              <label className="museum-label">Materials *</label>
              <input value={materials} onChange={(e) => setMaterials(e.target.value)} placeholder="e.g. Copper alloy, cast" className="museum-input" required />
            </div>
            <div>
              <label className="museum-label">Dimensions</label>
              <input value={dimensions} onChange={(e) => setDimensions(e.target.value)} placeholder="e.g. 42 × 28 × 18 cm" className="museum-input" />
            </div>
            <div>
              <label className="museum-label">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as ArtefactStatus)} className="museum-input">
                {ALL_STATUSES.filter((s) => s !== 'Archived').map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <div>
              <label className="museum-label">Demo Catalogue Preset Visual</label>
              <select value={artworkKey} onChange={(e) => setArtworkKey(e.target.value)} className="museum-input">
                {Object.values(ARTWORK_PRESETS).map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </div>
            <div>
              <label className="museum-label">Optional Local Image Preview</label>
              <input type="file" accept="image/*" onChange={(e) => handleImageFile(e.target.files?.[0])} className="museum-input text-xs py-1.5" />
            </div>
            <div>
              <label className="museum-label">Demo Reference Value (INR)</label>
              <input type="number" min={0} value={estValue} onChange={(e) => setEstValue(Number(e.target.value))} className="museum-input" />
            </div>
          </div>
          <div>
            <label className="museum-label">Provenance Note (Demo — No Certification)</label>
            <textarea
              rows={3}
              value={provenanceNote}
              onChange={(e) => setProvenanceNote(e.target.value)}
              placeholder="Fictional background note only..."
              className="museum-input"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (!archiveTarget) return;
          setArtefactArchive(archiveTarget.id, !archiveTarget.archived);
          addToast({
            type: 'info',
            title: archiveTarget.archived ? 'Artefact restored' : 'Artefact archived',
            description: archiveTarget.accessionId,
          });
        }}
        title={archiveTarget?.archived ? 'Restore Artefact?' : 'Archive Artefact?'}
        message={
          archiveTarget?.archived
            ? `Restore ${archiveTarget.accessionId} ("${archiveTarget.title}") back to active catalogue status.`
            : `Archive ${archiveTarget?.accessionId} ("${archiveTarget?.title}"). Historical movements, conditions, and exhibition links remain preserved.`
        }
        confirmLabel={archiveTarget?.archived ? 'Restore' : 'Archive'}
        danger={!archiveTarget?.archived}
      />
    </div>
  );
};
