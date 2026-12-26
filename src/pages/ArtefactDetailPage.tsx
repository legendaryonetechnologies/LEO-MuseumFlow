import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardCheck,
  Edit3,
  History,
  Landmark,
  MoveRight,
  Printer,
} from 'lucide-react';
import { useMuseumStore } from '../store/useMuseumStore';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ArtefactThumbnail } from '../components/ui/ArtefactThumbnail';
import { Modal } from '../components/ui/Modal';
import { formatDate, formatDateTime, formatInr } from '../utils/format';
import { ROLES } from '../data/roles';
import type { ArtefactStatus } from '../types/domain';

export const ArtefactDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const artefact = useMuseumStore((s) => s.artefacts.find((a) => a.id === id));
  const locations = useMuseumStore((s) => s.locations);
  const branches = useMuseumStore((s) => s.branches);
  const movements = useMuseumStore((s) => s.movements.filter((m) => m.artefactId === id));
  const conditions = useMuseumStore((s) => s.conditions.filter((c) => c.artefactId === id));
  const exhibitions = useMuseumStore((s) =>
    s.exhibitions.filter((e) => id && e.assignedArtefactIds.includes(id))
  );
  const settings = useMuseumStore((s) => s.settings);
  const updateArtefact = useMuseumStore((s) => s.updateArtefact);
  const addToast = useMuseumStore((s) => s.addToast);

  const perms = ROLES[settings.activeRole].permissions.catalogue;
  const [editOpen, setEditOpen] = useState(false);
  const [title, setTitle] = useState(artefact?.title || '');
  const [status, setStatus] = useState<ArtefactStatus>(artefact?.status || 'Catalogued');
  const [materials, setMaterials] = useState(artefact?.materials || '');
  const [dimensions, setDimensions] = useState(artefact?.dimensions || '');
  const [provenanceNote, setProvenanceNote] = useState(artefact?.provenanceNote || '');
  const [summary, setSummary] = useState('');

  if (!artefact) {
    return (
      <div className="museum-card p-10 text-center">
        <p className="font-display text-xl">Artefact not found</p>
        <button type="button" onClick={() => navigate('/catalogue')} className="btn-secondary mt-4">
          Back to Catalogue
        </button>
      </div>
    );
  }

  const location = locations.find((l) => l.id === artefact.currentLocationId);
  const branch = branches.find((b) => b.id === artefact.branchId);

  const openEdit = () => {
    setTitle(artefact.title);
    setStatus(artefact.status);
    setMaterials(artefact.materials);
    setDimensions(artefact.dimensions);
    setProvenanceNote(artefact.provenanceNote);
    setSummary('');
    setEditOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateArtefact(
      artefact.id,
      { title, status, materials, dimensions, provenanceNote },
      summary || 'Edited metadata via detail view'
    );
    if (!res.ok) {
      addToast({ type: 'error', title: 'Update failed', description: res.error });
      return;
    }
    addToast({ type: 'success', title: 'Revision saved', description: `Saved v${res.data?.version} of ${artefact.accessionId}` });
    setEditOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <button type="button" onClick={() => navigate('/catalogue')} className="btn-ghost text-xs">
          <ArrowLeft className="w-4 h-4" /> Back to Catalogue
        </button>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => window.print()} className="btn-secondary text-xs py-1.5">
            <Printer className="w-3.5 h-3.5" /> Print Sheet (DEMO)
          </button>
          {perms.update && (
            <button type="button" onClick={openEdit} className="btn-primary text-xs py-1.5">
              <Edit3 className="w-3.5 h-3.5" /> Edit Metadata
            </button>
          )}
        </div>
      </div>

      {/* Main sheet (print-friendly with DEMO watermark) */}
      <div className="museum-card demo-watermark print-sheet p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div>
            <ArtefactThumbnail
              artworkKey={artefact.artworkKey}
              imageDataUrl={artefact.imageDataUrl}
              title={artefact.title}
              className="w-full h-56 sm:h-64 object-cover rounded-xl"
            />
            <p className="text-[11px] text-ink-500 mt-2">Image Ref: {artefact.imageRef || 'Demo preset'}</p>
          </div>
          <div className="lg:col-span-2 space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="font-mono text-xs font-semibold text-bronze-700 dark:text-bronze-300">
                  {artefact.accessionId}
                </span>
                <span className="text-ink-300">·</span>
                <span className="text-xs text-ink-500">{artefact.refCode}</span>
                <span className="text-ink-300">·</span>
                <span className="text-xs text-ink-500">Revision v{artefact.version}</span>
                <StatusBadge status={artefact.status} />
              </div>
              <h1 className="font-display text-3xl font-semibold text-ink-900 dark:text-sandstone-50">
                {artefact.title}
              </h1>
              <p className="text-sm text-ink-600 dark:text-sandstone-300 mt-0.5">
                {artefact.category} · {artefact.periodLabel}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2 border-t border-sandstone-200 dark:border-ink-800">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Creator / Culture Label</p>
                <p className="font-medium mt-0.5">{artefact.creatorCultureLabel}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Current Location</p>
                <p className="font-medium mt-0.5">
                  {location ? `${location.room} · ${location.caseShelf}` : 'Unassigned'}
                </p>
                <p className="text-xs text-ink-500">{branch?.name}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Materials</p>
                <p className="mt-0.5">{artefact.materials}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Dimensions</p>
                <p className="mt-0.5">{artefact.dimensions}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Demo Reference Value</p>
                <p className="font-medium mt-0.5">{formatInr(artefact.estimatedDisplayValueInr)} <span className="text-xs text-ink-400">(non-appraisal)</span></p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Last Updated</p>
                <p className="mt-0.5">{formatDateTime(artefact.updatedAt)}</p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-sandstone-50 dark:bg-ink-950/60 border border-sandstone-200 dark:border-ink-800">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400 mb-1">
                Provenance Note (Demo Record — No Authenticity Certification)
              </p>
              <p className="text-xs text-ink-700 dark:text-sandstone-200 leading-relaxed">
                {artefact.provenanceNote}
              </p>
            </div>
          </div>
        </div>
        <p className="text-[10px] text-ink-400 mt-5 pt-3 border-t border-sandstone-200 dark:border-ink-800">
          {settings.profile.printFooterNote}
        </p>
      </div>

      {/* Linked Records */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 no-print">
        <div className="museum-card overflow-hidden">
          <div className="px-4 py-3 border-b border-sandstone-200 dark:border-ink-800 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold flex items-center gap-1.5">
              <MoveRight className="w-4 h-4 text-bronze-600" /> Movements ({movements.length})
            </h2>
            <Link to={`/movements?new=1&artefact=${artefact.id}`} className="text-xs text-bronze-700 hover:underline">+ Move</Link>
          </div>
          <div className="divide-y divide-sandstone-100 dark:divide-ink-800 text-xs">
            {movements.length === 0 ? (
              <p className="p-4 text-ink-500">No movement history recorded.</p>
            ) : (
              movements.map((m) => (
                <Link key={m.id} to={`/movements/${m.id}`} className="block px-4 py-2.5 hover:bg-sandstone-50 dark:hover:bg-ink-800/50">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-bronze-700">{m.refCode}</span>
                    <StatusBadge status={m.status} />
                  </div>
                  <p className="text-ink-700 dark:text-sandstone-200 mt-0.5">{m.storageRoom} · {m.caseShelf}</p>
                  <p className="text-ink-400">{formatDate(m.movementDate, settings.profile.dateFormat)}</p>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="museum-card overflow-hidden">
          <div className="px-4 py-3 border-b border-sandstone-200 dark:border-ink-800 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-bronze-600" /> Conditions ({conditions.length})
            </h2>
            <Link to={`/conditions?new=1&artefact=${artefact.id}`} className="text-xs text-bronze-700 hover:underline">+ Log</Link>
          </div>
          <div className="divide-y divide-sandstone-100 dark:divide-ink-800 text-xs">
            {conditions.length === 0 ? (
              <p className="p-4 text-ink-500">No condition observations logged.</p>
            ) : (
              conditions.map((c) => (
                <Link key={c.id} to={`/conditions/${c.id}`} className="block px-4 py-2.5 hover:bg-sandstone-50 dark:hover:bg-ink-800/50">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold">{c.refCode}</span>
                    <StatusBadge status={c.conditionCategory} />
                  </div>
                  <p className="text-ink-700 dark:text-sandstone-200 mt-0.5 line-clamp-2">{c.observationNote}</p>
                  <p className="text-ink-400">Next review: {formatDate(c.nextReviewDate, settings.profile.dateFormat)}</p>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="museum-card overflow-hidden">
          <div className="px-4 py-3 border-b border-sandstone-200 dark:border-ink-800 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold flex items-center gap-1.5">
              <Landmark className="w-4 h-4 text-bronze-600" /> Exhibitions / Loans ({exhibitions.length})
            </h2>
          </div>
          <div className="divide-y divide-sandstone-100 dark:divide-ink-800 text-xs">
            {exhibitions.length === 0 ? (
              <p className="p-4 text-ink-500">Not assigned to any exhibition or loan.</p>
            ) : (
              exhibitions.map((ex) => (
                <Link key={ex.id} to={`/exhibitions/${ex.id}`} className="block px-4 py-2.5 hover:bg-sandstone-50 dark:hover:bg-ink-800/50">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-ink-900 dark:text-sandstone-100 truncate">{ex.title}</span>
                    <StatusBadge status={ex.displayStatus} />
                  </div>
                  <p className="text-ink-500 mt-0.5">{ex.recordType} · {formatDate(ex.startDate)} – {formatDate(ex.endDate)}</p>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Revision History */}
      <div className="museum-card overflow-hidden no-print">
        <div className="px-4 py-3 border-b border-sandstone-200 dark:border-ink-800">
          <h2 className="font-display text-lg font-semibold flex items-center gap-1.5">
            <History className="w-4 h-4 text-bronze-600" /> Revision History ({artefact.revisions.length})
          </h2>
        </div>
        <div className="divide-y divide-sandstone-100 dark:divide-ink-800 text-xs">
          {artefact.revisions.length === 0 ? (
            <p className="p-4 text-ink-500">Initial seeded record (no subsequent edits recorded yet).</p>
          ) : (
            [...artefact.revisions].reverse().map((rev) => (
              <div key={rev.version} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-bronze-700 mr-2">v{rev.version}</span>
                  <span className="text-ink-800 dark:text-sandstone-100 font-medium">{rev.summary}</span>
                  <div className="text-ink-500 mt-0.5">
                    Status: {rev.snapshot.status} · Title: {rev.snapshot.title}
                  </div>
                </div>
                <div className="text-ink-400 shrink-0">
                  {rev.updatedBy} · {formatDateTime(rev.updatedAt)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit ${artefact.accessionId}`}
        subtitle="Creates a new version snapshot in revision history"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setEditOpen(false)}>Cancel</button>
            <button type="submit" form="edit-art-form" className="btn-primary">Save Revision</button>
          </>
        }
      >
        <form id="edit-art-form" onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="museum-label">Object Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="museum-input" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="museum-label">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as ArtefactStatus)} className="museum-input">
                {(['Draft', 'Catalogued', 'In Storage', 'On Display', 'On Loan', 'Under Review'] as ArtefactStatus[]).map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="museum-label">Dimensions</label>
              <input value={dimensions} onChange={(e) => setDimensions(e.target.value)} className="museum-input" />
            </div>
          </div>
          <div>
            <label className="museum-label">Materials</label>
            <input value={materials} onChange={(e) => setMaterials(e.target.value)} className="museum-input" />
          </div>
          <div>
            <label className="museum-label">Provenance Note</label>
            <textarea rows={3} value={provenanceNote} onChange={(e) => setProvenanceNote(e.target.value)} className="museum-input" />
          </div>
          <div>
            <label className="museum-label">Revision Summary</label>
            <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Describe what changed…" className="museum-input" />
          </div>
        </form>
      </Modal>
    </div>
  );
};
