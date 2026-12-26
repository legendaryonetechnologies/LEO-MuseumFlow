import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useMuseumStore } from '../store/useMuseumStore';
import { PageHeader } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { downloadJsonFile } from '../utils/export';
import { validateBackupJson, type BackupValidationResult } from '../utils/validation';
import { ROLE_LIST, ROLES } from '../data/roles';

export const SettingsPage: React.FC = () => {
  const state = useMuseumStore();
  const { settings, branches, locations } = state;
  const perms = ROLES[settings.activeRole].permissions.settings;

  const [tab, setTab] = useState<'profile' | 'roles' | 'numbering' | 'data'>('profile');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  // Profile state
  const [orgName, setOrgName] = useState(settings.profile.organizationName);
  const [address, setAddress] = useState(settings.profile.address);
  const [city, setCity] = useState(settings.profile.city);
  const [phone, setPhone] = useState(settings.profile.phone);
  const [printFooterNote, setPrintFooterNote] = useState(settings.profile.printFooterNote);
  const [dateFormat, setDateFormat] = useState(settings.profile.dateFormat);
  const [maxTicketBatchSize, setMaxTicketBatchSize] = useState(settings.profile.maxTicketBatchSize);

  // Numbering state
  const [accPrefix, setAccPrefix] = useState(settings.numbering.accessionPrefix);
  const [movPrefix, setMovPrefix] = useState(settings.numbering.movementPrefix);
  const [cndPrefix, setCndPrefix] = useState(settings.numbering.conditionPrefix);
  const [exhPrefix, setExhPrefix] = useState(settings.numbering.exhibitionPrefix);
  const [tktPrefix, setTktPrefix] = useState(settings.numbering.ticketPrefix);
  const [prgPrefix, setPrgPrefix] = useState(settings.numbering.programPrefix);

  // Backup restore state
  const [restorePreview, setRestorePreview] = useState<BackupValidationResult | null>(null);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    state.updateProfile({
      organizationName: orgName,
      address,
      city,
      phone,
      printFooterNote,
      dateFormat,
      maxTicketBatchSize: Math.max(1, Number(maxTicketBatchSize)),
    });
    state.addToast({ type: 'success', title: 'Profile saved', description: 'Changes apply immediately to printable documents.' });
  };

  const handleSaveNumbering = (e: React.FormEvent) => {
    e.preventDefault();
    state.updateNumbering({
      accessionPrefix: accPrefix,
      movementPrefix: movPrefix,
      conditionPrefix: cndPrefix,
      exhibitionPrefix: exhPrefix,
      ticketPrefix: tktPrefix,
      programPrefix: prgPrefix,
    });
    state.addToast({ type: 'success', title: 'Numbering formats saved' });
  };

  const handleBackupDownload = () => {
    const payload = {
      schemaVersion: state.schemaVersion,
      lastSeededAt: state.lastSeededAt,
      branches: state.branches,
      locations: state.locations,
      artefacts: state.artefacts,
      movements: state.movements,
      conditions: state.conditions,
      exhibitions: state.exhibitions,
      sessions: state.sessions,
      tickets: state.tickets,
      programs: state.programs,
      activities: state.activities,
      notifications: state.notifications,
      settings: state.settings,
    };
    downloadJsonFile(`leo-museumflow-backup-${new Date().toISOString().slice(0, 10)}.json`, payload);
    state.addToast({ type: 'info', title: 'JSON backup downloaded' });
  };

  const handleRestoreFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = validateBackupJson(String(reader.result));
      setRestorePreview(res);
    };
    reader.readAsText(file);
  };

  const confirmRestore = () => {
    if (!restorePreview?.valid || !restorePreview.data) return;
    state.restoreDatabase(restorePreview.data);
    setRestorePreview(null);
    state.addToast({ type: 'success', title: 'Backup restored', description: 'All validated records imported locally.' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Local Data"
        subtitle="Configure organization profile, numbering formats, demo role permissions, and browser backups."
      />

      <div className="flex flex-wrap gap-1.5 border-b border-sandstone-200 dark:border-ink-800 pb-3">
        {[
          { id: 'profile', label: 'Organization & Print' },
          { id: 'roles', label: 'Roles & Permissions' },
          { id: 'numbering', label: 'Numbering & Sites' },
          { id: 'data', label: 'Backup, Restore & Reset' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'bg-ink-900 text-white dark:bg-bronze-500 dark:text-ink-950'
                : 'text-ink-600 dark:text-sandstone-300 hover:bg-sandstone-100 dark:hover:bg-ink-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="museum-card p-5 space-y-4 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="museum-label">Organization Name (Demo)</label>
              <input value={orgName} onChange={(e) => setOrgName(e.target.value)} disabled={!perms.update} className="museum-input" />
            </div>
            <div>
              <label className="museum-label">Address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} disabled={!perms.update} className="museum-input" />
            </div>
            <div>
              <label className="museum-label">City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} disabled={!perms.update} className="museum-input" />
            </div>
            <div>
              <label className="museum-label">Phone (Demo)</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} disabled={!perms.update} className="museum-input" />
            </div>
            <div>
              <label className="museum-label">Date Display Format</label>
              <select value={dateFormat} onChange={(e) => setDateFormat(e.target.value as typeof dateFormat)} disabled={!perms.update} className="museum-input">
                <option value="dd MMM yyyy">26 Dec 2026</option>
                <option value="yyyy-MM-dd">2026-12-26</option>
                <option value="dd/MM/yyyy">26/12/2026</option>
              </select>
            </div>
            <div>
              <label className="museum-label">Max Ticket Batch Size</label>
              <input type="number" min={1} max={100} value={maxTicketBatchSize} onChange={(e) => setMaxTicketBatchSize(Number(e.target.value))} disabled={!perms.update} className="museum-input" />
            </div>
            <div className="sm:col-span-2">
              <label className="museum-label">Printable Footer Note</label>
              <input value={printFooterNote} onChange={(e) => setPrintFooterNote(e.target.value)} disabled={!perms.update} className="museum-input" />
            </div>
          </div>
          {perms.update && (
            <button type="submit" className="btn-primary text-xs">Save Organization Settings</button>
          )}
        </form>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-bronze-50 dark:bg-bronze-900/20 border border-bronze-200 dark:border-bronze-800 text-xs text-bronze-900 dark:text-bronze-100 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              <strong>Simulated Frontend Permissions:</strong> Role switching is provided purely to demonstrate workflow visibility. This is not production-grade authentication or security.
            </p>
          </div>
          <div className="museum-card overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-sandstone-50 dark:bg-ink-950/60">
                <tr>
                  <th className="museum-table-th">Role</th>
                  <th className="museum-table-th">Catalogue</th>
                  <th className="museum-table-th">Movements</th>
                  <th className="museum-table-th">Conditions</th>
                  <th className="museum-table-th">Exhibitions</th>
                  <th className="museum-table-th">Tickets</th>
                  <th className="museum-table-th">Programs</th>
                  <th className="museum-table-th">Settings</th>
                </tr>
              </thead>
              <tbody>
                {ROLE_LIST.map((r) => {
                  const fmt = (p: { read: boolean; create: boolean; approve: boolean }) =>
                    !p.read ? '—' : p.approve ? 'Full / Approve' : p.create ? 'Read / Create' : 'Read Only';
                  return (
                    <tr key={r.id} className={r.id === settings.activeRole ? 'bg-bronze-50/50 dark:bg-bronze-900/15' : ''}>
                      <td className="museum-table-td">
                        <div className="font-semibold">{r.label}</div>
                        <div className="text-[10px] text-ink-500">{r.actorAlias}</div>
                      </td>
                      <td className="museum-table-td">{fmt(r.permissions.catalogue)}</td>
                      <td className="museum-table-td">{fmt(r.permissions.movements)}</td>
                      <td className="museum-table-td">{fmt(r.permissions.conditions)}</td>
                      <td className="museum-table-td">{fmt(r.permissions.exhibitions)}</td>
                      <td className="museum-table-td">{fmt(r.permissions.tickets)}</td>
                      <td className="museum-table-td">{fmt(r.permissions.programs)}</td>
                      <td className="museum-table-td">{r.permissions.settings.update ? 'Admin' : r.permissions.settings.read ? 'Read' : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'numbering' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={handleSaveNumbering} className="museum-card p-5 space-y-3.5">
            <h2 className="font-display text-xl font-semibold">Reference Numbering Prefixes</h2>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="museum-label">Accession</label><input value={accPrefix} onChange={(e) => setAccPrefix(e.target.value)} disabled={!perms.update} className="museum-input font-mono" /></div>
              <div><label className="museum-label">Movement</label><input value={movPrefix} onChange={(e) => setMovPrefix(e.target.value)} disabled={!perms.update} className="museum-input font-mono" /></div>
              <div><label className="museum-label">Condition</label><input value={cndPrefix} onChange={(e) => setCndPrefix(e.target.value)} disabled={!perms.update} className="museum-input font-mono" /></div>
              <div><label className="museum-label">Exhibition</label><input value={exhPrefix} onChange={(e) => setExhPrefix(e.target.value)} disabled={!perms.update} className="museum-input font-mono" /></div>
              <div><label className="museum-label">Ticket</label><input value={tktPrefix} onChange={(e) => setTktPrefix(e.target.value)} disabled={!perms.update} className="museum-input font-mono" /></div>
              <div><label className="museum-label">Program</label><input value={prgPrefix} onChange={(e) => setPrgPrefix(e.target.value)} disabled={!perms.update} className="museum-input font-mono" /></div>
            </div>
            {perms.update && <button type="submit" className="btn-primary text-xs">Save Prefixes</button>}
          </form>

          <div className="museum-card p-5 space-y-3">
            <h2 className="font-display text-xl font-semibold">Sites ({branches.length}) &amp; Storage Rooms ({locations.length})</h2>
            <div className="space-y-2 text-xs">
              {branches.map((b) => (
                <div key={b.id} className="p-2.5 rounded-lg bg-sandstone-50 dark:bg-ink-950/60 border border-sandstone-200 dark:border-ink-800">
                  <div className="font-semibold">{b.name} <span className="font-mono text-bronze-700">({b.code})</span></div>
                  <div className="text-ink-500">{b.address} · {b.openingHours}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="museum-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-bronze-600" />
              <h2 className="font-display text-xl font-semibold">Local Backup &amp; Validated Restore</h2>
            </div>
            <p className="text-xs text-ink-600 dark:text-sandstone-400 leading-relaxed">
              All records persist in your browser&apos;s LocalStorage. Export a JSON snapshot before testing major changes. Invalid backups are rejected without overwriting existing data.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleBackupDownload} className="btn-secondary text-xs">
                <Download className="w-3.5 h-3.5" /> Export JSON Backup
              </button>
              <label className="btn-secondary text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Validate Restore File
                <input type="file" accept=".json,application/json" onChange={(e) => handleRestoreFile(e.target.files?.[0])} className="hidden" />
              </label>
            </div>

            {restorePreview && (
              <div className={`p-3.5 rounded-lg border text-xs space-y-2 ${restorePreview.valid ? 'bg-verdigris-50 border-verdigris-500/40 dark:bg-verdigris-700/20' : 'bg-red-50 border-red-300 dark:bg-red-900/25'}`}>
                {restorePreview.valid && restorePreview.summary ? (
                  <>
                    <div className="font-semibold flex items-center gap-1.5 text-verdigris-700 dark:text-verdigris-100">
                      <CheckCircle2 className="w-4 h-4" /> Backup Validated — Ready to Restore
                    </div>
                    <p>
                      Artefacts: {restorePreview.summary.artefacts} · Movements: {restorePreview.summary.movements} · Conditions: {restorePreview.summary.conditions} · Exhibitions: {restorePreview.summary.exhibitions} · Tickets: {restorePreview.summary.tickets} · Programs: {restorePreview.summary.programs}
                    </p>
                    <div className="flex gap-2">
                      <button type="button" onClick={confirmRestore} className="btn-primary text-xs py-1">Apply Restore</button>
                      <button type="button" onClick={() => setRestorePreview(null)} className="btn-ghost text-xs py-1">Cancel</button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-semibold text-red-700 dark:text-red-200">Validation Failed (Existing data untouched)</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-red-700 dark:text-red-200">
                      {restorePreview.errors.map((err, i) => <li key={i}>{err}</li>)}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="museum-card p-5 space-y-4">
            <h2 className="font-display text-xl font-semibold text-red-700 dark:text-red-300">Reset Demo Data</h2>
            <p className="text-xs text-ink-600 dark:text-sandstone-400 leading-relaxed">
              Restore the original seeded fictional collection, exhibitions, movement history, condition observations, tickets, and programs. All local edits will be replaced.
            </p>
            <button type="button" onClick={() => setResetConfirmOpen(true)} disabled={!perms.reset} className="btn-danger text-xs">
              <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={state.resetDemoData}
        title="Reset all demo data?"
        message="This will clear any records you added or edited in this browser and restore the initial synthetic museum dataset."
        confirmLabel="Reset Everything"
        danger
      />
    </div>
  );
};
