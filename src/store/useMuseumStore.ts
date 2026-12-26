import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActivityEntry,
  AppSettings,
  Artefact,
  ArtefactStatus,
  Branch,
  ConditionRecord,
  ConditionStatus,
  ExhibitionLoan,
  ExhibitionStatus,
  MovementRecord,
  MovementStatus,
  MuseumDatabase,
  ProgramEvent,
  StorageLocation,
  TicketSale,
  TicketSession,
  TicketStatus,
  UserRole,
} from '../types/domain';
import { createSeedDatabase, SCHEMA_VERSION } from '../data/seed';
import { ROLES } from '../data/roles';
import { nextRefCode, todayIso, uid } from '../utils/format';
import {
  calculateTicketTotal,
  findExhibitionOverlaps,
  getSessionAvailability,
  isAccessionDuplicate,
} from '../utils/rules';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface MuseumStoreState extends MuseumDatabase {
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Settings & Session
  setRole: (role: UserRole) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setBranchFilter: (branchId: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  updateProfile: (partial: Partial<AppSettings['profile']>) => void;
  updateNumbering: (partial: Partial<AppSettings['numbering']>) => void;
  updateDictionaries: (partial: Partial<AppSettings['dictionaries']>) => void;
  addBranch: (branch: Omit<Branch, 'id'>) => ActionResult<Branch>;
  addLocation: (loc: Omit<StorageLocation, 'id'>) => ActionResult<StorageLocation>;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // 01. Catalogue
  createArtefact: (
    input: Omit<Artefact, 'id' | 'refCode' | 'version' | 'revisions' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<Artefact>;
  updateArtefact: (
    id: string,
    updates: Partial<Omit<Artefact, 'id' | 'refCode' | 'revisions' | 'version'>>,
    revisionSummary?: string
  ) => ActionResult<Artefact>;
  duplicateArtefact: (id: string) => ActionResult<Artefact>;
  setArtefactArchive: (id: string, archived: boolean) => ActionResult;
  bulkUpdateArtefactStatus: (ids: string[], status: ArtefactStatus) => ActionResult;

  // 02. Storage & Object Movements
  createMovement: (
    input: Omit<MovementRecord, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<MovementRecord>;
  transitionMovement: (
    id: string,
    status: MovementStatus,
    reviewNote?: string
  ) => ActionResult<MovementRecord>;
  setMovementArchive: (id: string, archived: boolean) => ActionResult;

  // 03. Condition & Review Records
  createCondition: (
    input: Omit<ConditionRecord, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<ConditionRecord>;
  updateCondition: (
    id: string,
    updates: Partial<Omit<ConditionRecord, 'id' | 'refCode'>>
  ) => ActionResult<ConditionRecord>;
  transitionCondition: (
    id: string,
    status: ConditionStatus,
    decisionNote?: string
  ) => ActionResult<ConditionRecord>;
  setConditionArchive: (id: string, archived: boolean) => ActionResult;

  // 04. Exhibitions & Loans
  createExhibition: (
    input: Omit<ExhibitionLoan, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>,
    allowConflictOverride?: boolean
  ) => ActionResult<ExhibitionLoan>;
  updateExhibition: (
    id: string,
    updates: Partial<Omit<ExhibitionLoan, 'id' | 'refCode'>>,
    allowConflictOverride?: boolean
  ) => ActionResult<ExhibitionLoan>;
  transitionExhibition: (
    id: string,
    status: ExhibitionStatus,
    returnedDate?: string
  ) => ActionResult<ExhibitionLoan>;
  setExhibitionArchive: (id: string, archived: boolean) => ActionResult;

  // 05. Tickets & Visits
  createSession: (input: Omit<TicketSession, 'id'>) => ActionResult<TicketSession>;
  issueTickets: (input: {
    exhibitionId: string;
    sessionId: string;
    ticketType: string;
    unitPriceInr: number;
    discountPercent: number;
    issuedCount: number;
    visitorAlias: string;
    paymentMethod: TicketSale['paymentMethod'];
    saleDate?: string;
    note?: string;
  }) => ActionResult<TicketSale>;
  transitionTicket: (id: string, status: TicketStatus, note?: string) => ActionResult<TicketSale>;

  // 06. Programs
  createProgram: (
    input: Omit<ProgramEvent, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<ProgramEvent>;
  updateProgram: (
    id: string,
    updates: Partial<Omit<ProgramEvent, 'id' | 'refCode'>>
  ) => ActionResult<ProgramEvent>;
  setProgramArchive: (id: string, archived: boolean) => ActionResult;

  // Persistence / Backup
  restoreDatabase: (db: MuseumDatabase) => ActionResult;
  resetDemoData: () => void;
}

const STORAGE_KEY = 'leo-museumflow-db-v1';

function buildActivity(
  state: MuseumStoreState,
  module: ActivityEntry['module'],
  entityId: string,
  entityRef: string,
  action: string,
  summary: string
): ActivityEntry {
  const role = ROLES[state.settings.activeRole];
  return {
    id: uid('act'),
    timestamp: new Date().toISOString(),
    actorRole: role.id,
    actorAlias: role.actorAlias,
    module,
    entityId,
    entityRef,
    action,
    summary,
  };
}

export const useMuseumStore = create<MuseumStoreState>()(
  persist(
    (set, get) => ({
      ...createSeedDatabase(),
      toasts: [],

      addToast: (toast) => {
        const id = uid('tst');
        set((s) => ({ toasts: [...s.toasts.slice(-4), { ...toast, id }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, 4200);
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      setRole: (role) =>
        set((s) => ({
          settings: { ...s.settings, activeRole: role },
        })),

      toggleTheme: () =>
        set((s) => ({
          settings: {
            ...s.settings,
            theme: s.settings.theme === 'dark' ? 'light' : 'dark',
          },
        })),

      setSidebarCollapsed: (collapsed) =>
        set((s) => ({
          settings: { ...s.settings, sidebarCollapsed: collapsed },
        })),

      setBranchFilter: (branchId) =>
        set((s) => ({
          settings: { ...s.settings, activeBranchFilter: branchId },
        })),

      updateSettings: (partial) =>
        set((s) => ({
          settings: { ...s.settings, ...partial },
          activities: [
            buildActivity(s, 'settings', 'settings', 'SETTINGS', 'Updated', 'Updated workspace preferences'),
            ...s.activities.slice(0, 149),
          ],
        })),

      updateProfile: (partial) =>
        set((s) => ({
          settings: {
            ...s.settings,
            profile: { ...s.settings.profile, ...partial },
          },
          activities: [
            buildActivity(s, 'settings', 'profile', 'PROFILE', 'Updated', 'Updated organization profile & print settings'),
            ...s.activities.slice(0, 149),
          ],
        })),

      updateNumbering: (partial) =>
        set((s) => ({
          settings: {
            ...s.settings,
            numbering: { ...s.settings.numbering, ...partial },
          },
          activities: [
            buildActivity(s, 'settings', 'numbering', 'NUMBERS', 'Updated', 'Updated reference numbering formats'),
            ...s.activities.slice(0, 149),
          ],
        })),

      updateDictionaries: (partial) =>
        set((s) => ({
          settings: {
            ...s.settings,
            dictionaries: { ...s.settings.dictionaries, ...partial },
          },
          activities: [
            buildActivity(s, 'settings', 'dictionaries', 'DICTS', 'Updated', 'Updated configurable dictionaries'),
            ...s.activities.slice(0, 149),
          ],
        })),

      addBranch: (branch) => {
        const s = get();
        if (!branch.name.trim() || !branch.code.trim()) {
          return { ok: false, error: 'Branch code and name are required.' };
        }
        const created: Branch = { ...branch, id: uid('br') };
        set({
          branches: [...s.branches, created],
          activities: [
            buildActivity(s, 'settings', created.id, created.code, 'Created', `Added site branch ${created.name}`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: created };
      },

      addLocation: (loc) => {
        const s = get();
        if (!loc.room.trim() || !loc.caseShelf.trim() || !loc.code.trim()) {
          return { ok: false, error: 'Code, room, and case/shelf are required.' };
        }
        const created: StorageLocation = { ...loc, id: uid('loc') };
        set({
          locations: [...s.locations, created],
          activities: [
            buildActivity(s, 'settings', created.id, created.code, 'Created', `Added storage location ${created.room} · ${created.caseShelf}`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: created };
      },

      markNotificationRead: (id) =>
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        })),

      createArtefact: (input) => {
        const s = get();
        if (!input.accessionId.trim() || !input.title.trim()) {
          return { ok: false, error: 'Accession ID and object title are required.' };
        }
        if (isAccessionDuplicate(input.accessionId, s.artefacts)) {
          return { ok: false, error: `Accession ID "${input.accessionId}" already exists.` };
        }
        const loc = s.locations.find((l) => l.id === input.currentLocationId);
        if (!loc) {
          return { ok: false, error: 'Please select a valid storage or gallery location.' };
        }
        const now = new Date().toISOString();
        const role = ROLES[s.settings.activeRole];
        const created: Artefact = {
          ...input,
          id: uid('art'),
          refCode: nextRefCode('OBJ', s.artefacts.map((a) => a.refCode)),
          accessionId: input.accessionId.trim(),
          title: input.title.trim(),
          branchId: loc.branchId,
          version: 1,
          revisions: [
            {
              version: 1,
              updatedAt: now,
              updatedBy: role.actorAlias,
              summary: 'Initial accession record created.',
              snapshot: {
                title: input.title.trim(),
                category: input.category,
                periodLabel: input.periodLabel,
                materials: input.materials,
                status: input.status,
                provenanceNote: input.provenanceNote,
              },
            },
          ],
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        set({
          artefacts: [created, ...s.artefacts],
          activities: [
            buildActivity(s, 'catalogue', created.id, created.accessionId, 'Accessioned', `Added artefact "${created.title}"`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: created };
      },

      updateArtefact: (id, updates, revisionSummary) => {
        const s = get();
        const existing = s.artefacts.find((a) => a.id === id);
        if (!existing) return { ok: false, error: 'Artefact record not found.' };
        if (updates.accessionId && isAccessionDuplicate(updates.accessionId, s.artefacts, id)) {
          return { ok: false, error: `Accession ID "${updates.accessionId}" already exists.` };
        }
        const now = new Date().toISOString();
        const role = ROLES[s.settings.activeRole];
        const nextVersion = existing.version + 1;
        const merged: Artefact = {
          ...existing,
          ...updates,
          version: nextVersion,
          updatedAt: now,
          revisions: [
            ...existing.revisions,
            {
              version: nextVersion,
              updatedAt: now,
              updatedBy: role.actorAlias,
              summary: revisionSummary || 'Updated catalogue metadata.',
              snapshot: {
                title: updates.title ?? existing.title,
                category: updates.category ?? existing.category,
                periodLabel: updates.periodLabel ?? existing.periodLabel,
                materials: updates.materials ?? existing.materials,
                status: updates.status ?? existing.status,
                provenanceNote: updates.provenanceNote ?? existing.provenanceNote,
              },
            },
          ],
        };
        set({
          artefacts: s.artefacts.map((a) => (a.id === id ? merged : a)),
          activities: [
            buildActivity(s, 'catalogue', merged.id, merged.accessionId, 'Updated', `Saved v${nextVersion} for "${merged.title}"`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: merged };
      },

      duplicateArtefact: (id) => {
        const s = get();
        const src = s.artefacts.find((a) => a.id === id);
        if (!src) return { ok: false, error: 'Artefact not found.' };
        const copyNum = s.artefacts.length + 1;
        return get().createArtefact({
          accessionId: `${src.accessionId}-COPY-${copyNum}`,
          title: `${src.title} (Copy)`,
          category: src.category,
          creatorCultureLabel: src.creatorCultureLabel,
          periodLabel: src.periodLabel,
          materials: src.materials,
          dimensions: src.dimensions,
          provenanceNote: src.provenanceNote,
          imageRef: src.imageRef,
          imageDataUrl: src.imageDataUrl,
          artworkKey: src.artworkKey,
          branchId: src.branchId,
          currentLocationId: src.currentLocationId,
          status: 'Draft',
          estimatedDisplayValueInr: src.estimatedDisplayValueInr,
        });
      },

      setArtefactArchive: (id, archived) => {
        const s = get();
        const target = s.artefacts.find((a) => a.id === id);
        if (!target) return { ok: false, error: 'Artefact not found.' };
        const now = new Date().toISOString();
        set({
          artefacts: s.artefacts.map((a) =>
            a.id === id ? { ...a, archived, status: archived ? 'Archived' : 'In Storage', updatedAt: now } : a
          ),
          activities: [
            buildActivity(s, 'catalogue', target.id, target.accessionId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} "${target.title}"`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true };
      },

      bulkUpdateArtefactStatus: (ids, status) => {
        const s = get();
        const setIds = new Set(ids);
        const now = new Date().toISOString();
        set({
          artefacts: s.artefacts.map((a) => (setIds.has(a.id) ? { ...a, status, updatedAt: now } : a)),
          activities: [
            buildActivity(s, 'catalogue', 'bulk', `${ids.length} ITEMS`, 'Bulk Status', `Updated ${ids.length} objects to ${status}`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true };
      },

      createMovement: (input) => {
        const s = get();
        const art = s.artefacts.find((a) => a.id === input.artefactId);
        if (!art) return { ok: false, error: 'Select a valid collection object.' };
        const toLoc = s.locations.find((l) => l.id === input.toLocationId);
        if (!toLoc) return { ok: false, error: 'Select a valid destination location.' };
        if (input.fromLocationId === input.toLocationId) {
          return { ok: false, error: 'Destination location must differ from current location.' };
        }
        const now = new Date().toISOString();
        const created: MovementRecord = {
          ...input,
          id: uid('mov'),
          refCode: nextRefCode(s.settings.numbering.movementPrefix, s.movements.map((m) => m.refCode)),
          fromLocationId: art.currentLocationId,
          storageRoom: toLoc.room,
          caseShelf: toLoc.caseShelf,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };

        let artefacts = s.artefacts;
        if (created.status === 'Completed') {
          artefacts = s.artefacts.map((a) =>
            a.id === art.id
              ? {
                  ...a,
                  currentLocationId: toLoc.id,
                  branchId: toLoc.branchId,
                  status: toLoc.zoneType === 'Gallery' ? 'On Display' : created.movementType === 'Loan Dispatch' ? 'On Loan' : 'In Storage',
                  updatedAt: now,
                }
              : a
          );
        }

        set({
          movements: [created, ...s.movements],
          artefacts,
          activities: [
            buildActivity(s, 'movements', created.id, created.refCode, created.status, `Movement logged for ${art.accessionId} → ${toLoc.room}`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: created };
      },

      transitionMovement: (id, status, reviewNote) => {
        const s = get();
        const existing = s.movements.find((m) => m.id === id);
        if (!existing) return { ok: false, error: 'Movement record not found.' };
        const art = s.artefacts.find((a) => a.id === existing.artefactId);
        const toLoc = s.locations.find((l) => l.id === existing.toLocationId);
        const role = ROLES[s.settings.activeRole];
        const now = new Date().toISOString();

        const updated: MovementRecord = {
          ...existing,
          status,
          reviewerAlias: role.actorAlias,
          reviewNote: reviewNote !== undefined ? reviewNote : existing.reviewNote,
          updatedAt: now,
        };

        let artefacts = s.artefacts;
        // Atomic location update when movement completes
        if (status === 'Completed' && art && toLoc) {
          artefacts = s.artefacts.map((a) =>
            a.id === art.id
              ? {
                  ...a,
                  currentLocationId: toLoc.id,
                  branchId: toLoc.branchId,
                  status: toLoc.zoneType === 'Gallery' ? 'On Display' : existing.movementType === 'Loan Dispatch' ? 'On Loan' : 'In Storage',
                  updatedAt: now,
                }
              : a
          );
        }

        set({
          movements: s.movements.map((m) => (m.id === id ? updated : m)),
          artefacts,
          activities: [
            buildActivity(s, 'movements', updated.id, updated.refCode, status, `Moved ${art?.accessionId ?? 'object'} to status ${status}`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: updated };
      },

      setMovementArchive: (id, archived) => {
        const s = get();
        set({
          movements: s.movements.map((m) => (m.id === id ? { ...m, archived, updatedAt: new Date().toISOString() } : m)),
        });
        return { ok: true };
      },

      createCondition: (input) => {
        const s = get();
        const art = s.artefacts.find((a) => a.id === input.artefactId);
        if (!art) return { ok: false, error: 'Select a valid collection object.' };
        const now = new Date().toISOString();
        const created: ConditionRecord = {
          ...input,
          id: uid('cnd'),
          refCode: nextRefCode(s.settings.numbering.conditionPrefix, s.conditions.map((c) => c.refCode)),
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        const artefacts = input.exceptionFlag
          ? s.artefacts.map((a) => (a.id === art.id ? { ...a, status: 'Under Review' as ArtefactStatus, updatedAt: now } : a))
          : s.artefacts;
        set({
          conditions: [created, ...s.conditions],
          artefacts,
          activities: [
            buildActivity(s, 'conditions', created.id, created.refCode, created.status, `Condition record logged (${created.conditionCategory}) for ${art.accessionId}`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: created };
      },

      updateCondition: (id, updates) => {
        const s = get();
        const existing = s.conditions.find((c) => c.id === id);
        if (!existing) return { ok: false, error: 'Condition record not found.' };
        const now = new Date().toISOString();
        const updated: ConditionRecord = { ...existing, ...updates, updatedAt: now };
        set({
          conditions: s.conditions.map((c) => (c.id === id ? updated : c)),
          activities: [
            buildActivity(s, 'conditions', updated.id, updated.refCode, 'Updated', `Updated observation note for ${updated.refCode}`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: updated };
      },

      transitionCondition: (id, status, decisionNote) => {
        const s = get();
        const existing = s.conditions.find((c) => c.id === id);
        if (!existing) return { ok: false, error: 'Condition record not found.' };
        const now = new Date().toISOString();
        const updated: ConditionRecord = {
          ...existing,
          status,
          exceptionFlag: status === 'Exception Open' ? true : status === 'Approved' || status === 'Closed' ? false : existing.exceptionFlag,
          reviewDecisionNote: decisionNote !== undefined ? decisionNote : existing.reviewDecisionNote,
          updatedAt: now,
        };
        set({
          conditions: s.conditions.map((c) => (c.id === id ? updated : c)),
          activities: [
            buildActivity(s, 'conditions', updated.id, updated.refCode, status, `Condition ${updated.refCode} marked ${status}`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: updated };
      },

      setConditionArchive: (id, archived) => {
        const s = get();
        set({
          conditions: s.conditions.map((c) => (c.id === id ? { ...c, archived, updatedAt: new Date().toISOString() } : c)),
        });
        return { ok: true };
      },

      createExhibition: (input, allowConflictOverride = false) => {
        const s = get();
        if (!input.title.trim()) return { ok: false, error: 'Exhibition / loan title is required.' };
        if (input.endDate < input.startDate) {
          return { ok: false, error: 'End date cannot precede start date.' };
        }
        const conflicts = findExhibitionOverlaps(
          { startDate: input.startDate, endDate: input.endDate, assignedArtefactIds: input.assignedArtefactIds },
          s.exhibitions,
          s.artefacts
        );
        if (conflicts.length > 0 && !allowConflictOverride) {
          return {
            ok: false,
            error: `Object conflict: "${conflicts[0].artefactTitle}" is already assigned to ${conflicts[0].exhibitionRef} (${conflicts[0].startDate} to ${conflicts[0].endDate}).`,
          };
        }
        const now = new Date().toISOString();
        const created: ExhibitionLoan = {
          ...input,
          id: uid('exh'),
          refCode: nextRefCode(s.settings.numbering.exhibitionPrefix, s.exhibitions.map((e) => e.refCode)),
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        // Update linked artefact status if exhibition is active or loan pending
        let artefacts = s.artefacts;
        if (created.displayStatus === 'Active' || created.displayStatus === 'Loan Pending') {
          const assignedSet = new Set(created.assignedArtefactIds);
          const nextArtStatus: ArtefactStatus =
            created.recordType === 'Exhibition' ? 'On Display' : 'On Loan';
          artefacts = s.artefacts.map((a) =>
            assignedSet.has(a.id) ? { ...a, status: nextArtStatus, updatedAt: now } : a
          );
        }
        set({
          exhibitions: [created, ...s.exhibitions],
          artefacts,
          activities: [
            buildActivity(s, 'exhibitions', created.id, created.refCode, created.displayStatus, `Created ${created.recordType}: "${created.title}"`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: created };
      },

      updateExhibition: (id, updates, allowConflictOverride = false) => {
        const s = get();
        const existing = s.exhibitions.find((e) => e.id === id);
        if (!existing) return { ok: false, error: 'Exhibition/loan record not found.' };
        const startDate = updates.startDate ?? existing.startDate;
        const endDate = updates.endDate ?? existing.endDate;
        const assignedArtefactIds = updates.assignedArtefactIds ?? existing.assignedArtefactIds;
        if (endDate < startDate) {
          return { ok: false, error: 'End date cannot precede start date.' };
        }
        const conflicts = findExhibitionOverlaps(
          { id, startDate, endDate, assignedArtefactIds },
          s.exhibitions,
          s.artefacts
        );
        if (conflicts.length > 0 && !allowConflictOverride) {
          return {
            ok: false,
            error: `Object conflict: "${conflicts[0].artefactTitle}" is already assigned to ${conflicts[0].exhibitionRef}.`,
          };
        }
        const now = new Date().toISOString();
        const updated: ExhibitionLoan = { ...existing, ...updates, updatedAt: now };
        set({
          exhibitions: s.exhibitions.map((e) => (e.id === id ? updated : e)),
          activities: [
            buildActivity(s, 'exhibitions', updated.id, updated.refCode, 'Updated', `Updated "${updated.title}"`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: updated };
      },

      transitionExhibition: (id, status, returnedDate) => {
        const s = get();
        const existing = s.exhibitions.find((e) => e.id === id);
        if (!existing) return { ok: false, error: 'Record not found.' };
        const now = new Date().toISOString();
        const updated: ExhibitionLoan = {
          ...existing,
          displayStatus: status,
          returnedDate: status === 'Returned' ? returnedDate || todayIso() : existing.returnedDate,
          updatedAt: now,
        };
        let artefacts = s.artefacts;
        if (status === 'Returned' || status === 'Closed' || status === 'Cancelled') {
          const assignedSet = new Set(existing.assignedArtefactIds);
          artefacts = s.artefacts.map((a) =>
            assignedSet.has(a.id) ? { ...a, status: 'In Storage' as ArtefactStatus, updatedAt: now } : a
          );
        }
        set({
          exhibitions: s.exhibitions.map((e) => (e.id === id ? updated : e)),
          artefacts,
          activities: [
            buildActivity(s, 'exhibitions', updated.id, updated.refCode, status, `Marked "${updated.title}" as ${status}`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: updated };
      },

      setExhibitionArchive: (id, archived) => {
        const s = get();
        set({
          exhibitions: s.exhibitions.map((e) => (e.id === id ? { ...e, archived, updatedAt: new Date().toISOString() } : e)),
        });
        return { ok: true };
      },

      createSession: (input) => {
        const s = get();
        if (input.capacity <= 0) return { ok: false, error: 'Session capacity must be greater than zero.' };
        const created: TicketSession = { ...input, id: uid('ses') };
        set({
          sessions: [created, ...s.sessions],
          activities: [
            buildActivity(s, 'tickets', created.id, created.code, 'Session Added', `Created session ${created.code} (${created.timeSlot})`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: created };
      },

      issueTickets: (input) => {
        const s = get();
        const session = s.sessions.find((ses) => ses.id === input.sessionId);
        if (!session) return { ok: false, error: 'Select a valid admission session.' };
        if (input.issuedCount <= 0) return { ok: false, error: 'Ticket quantity must be at least 1.' };
        if (input.issuedCount > s.settings.profile.maxTicketBatchSize) {
          return { ok: false, error: `Maximum ${s.settings.profile.maxTicketBatchSize} tickets per single issuance.` };
        }
        const avail = getSessionAvailability(session, s.tickets);
        if (input.issuedCount > avail.remaining) {
          return {
            ok: false,
            error: `Insufficient session capacity. Only ${avail.remaining} seat(s) left in ${session.code}.`,
          };
        }
        const calc = calculateTicketTotal(input.unitPriceInr, input.issuedCount, input.discountPercent);
        const now = new Date().toISOString();
        const refCode = nextRefCode(s.settings.numbering.ticketPrefix, s.tickets.map((t) => t.refCode));
        const receiptNo = `DEMO-RCP-${2600 + s.tickets.length + 1}`;
        const payRef = input.paymentMethod === 'Complimentary'
          ? `DEMO-CMP-${Math.floor(100 + Math.random() * 899)}`
          : `DEMO-${input.paymentMethod.replace('Demo ', '').toUpperCase().slice(0, 3)}-${Math.floor(1000 + Math.random() * 8999)}`;

        const created: TicketSale = {
          id: uid('tkt'),
          refCode,
          receiptNo,
          exhibitionId: input.exhibitionId,
          sessionId: input.sessionId,
          ticketType: input.ticketType,
          unitPriceInr: input.unitPriceInr,
          discountPercent: input.discountPercent,
          issuedCount: input.issuedCount,
          totalAmountInr: calc.total,
          visitorAlias: input.visitorAlias.trim() || 'Walk-in Visitor',
          paymentMethod: input.paymentMethod,
          paymentRef: payRef,
          saleDate: input.saleDate || todayIso(),
          status: 'Issued',
          note: input.note || '',
          createdAt: now,
          updatedAt: now,
        };
        set({
          tickets: [created, ...s.tickets],
          activities: [
            buildActivity(s, 'tickets', created.id, created.refCode, 'Issued', `Issued ${created.issuedCount} ${created.ticketType} ticket(s) — ₹${created.totalAmountInr} demo`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: created };
      },

      transitionTicket: (id, status, note) => {
        const s = get();
        const existing = s.tickets.find((t) => t.id === id);
        if (!existing) return { ok: false, error: 'Ticket record not found.' };
        const now = new Date().toISOString();
        const updated: TicketSale = {
          ...existing,
          status,
          note: note !== undefined ? note : existing.note,
          updatedAt: now,
        };
        set({
          tickets: s.tickets.map((t) => (t.id === id ? updated : t)),
          activities: [
            buildActivity(s, 'tickets', updated.id, updated.refCode, status, `Ticket ${updated.receiptNo} marked ${status}`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: updated };
      },

      createProgram: (input) => {
        const s = get();
        if (!input.title.trim()) return { ok: false, error: 'Program title is required.' };
        if (input.bookingCount < 0 || input.attendanceCount < 0 || input.expensesInr < 0) {
          return { ok: false, error: 'Counts and expenses must be non-negative.' };
        }
        const now = new Date().toISOString();
        const created: ProgramEvent = {
          ...input,
          id: uid('prg'),
          refCode: nextRefCode(s.settings.numbering.programPrefix, s.programs.map((p) => p.refCode)),
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        set({
          programs: [created, ...s.programs],
          activities: [
            buildActivity(s, 'programs', created.id, created.refCode, created.status, `Scheduled program "${created.title}"`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: created };
      },

      updateProgram: (id, updates) => {
        const s = get();
        const existing = s.programs.find((p) => p.id === id);
        if (!existing) return { ok: false, error: 'Program not found.' };
        const now = new Date().toISOString();
        const updated: ProgramEvent = { ...existing, ...updates, updatedAt: now };
        set({
          programs: s.programs.map((p) => (p.id === id ? updated : p)),
          activities: [
            buildActivity(s, 'programs', updated.id, updated.refCode, 'Updated', `Updated program "${updated.title}"`),
            ...s.activities.slice(0, 149),
          ],
        });
        return { ok: true, data: updated };
      },

      setProgramArchive: (id, archived) => {
        const s = get();
        set({
          programs: s.programs.map((p) => (p.id === id ? { ...p, archived, updatedAt: new Date().toISOString() } : p)),
        });
        return { ok: true };
      },

      restoreDatabase: (db) => {
        set({
          ...db,
          schemaVersion: SCHEMA_VERSION,
          toasts: [],
        });
        return { ok: true };
      },

      resetDemoData: () => {
        const seed = createSeedDatabase();
        set({
          ...seed,
          toasts: [
            {
              id: uid('tst'),
              type: 'info',
              title: 'Demo data restored',
              description: 'All fictional museum records have been reset to defaults.',
            },
          ],
        });
      },
    }),
    {
      name: STORAGE_KEY,
      partialize: (state) => ({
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
      }),
    }
  )
);
