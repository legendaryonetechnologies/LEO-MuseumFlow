import { z } from 'zod';
import type { MuseumDatabase } from '../types/domain';

export const backupSchema = z.object({
  schemaVersion: z.number().int().positive(),
  branches: z.array(z.object({ id: z.string(), code: z.string(), name: z.string() }).passthrough()).min(1),
  locations: z.array(z.object({ id: z.string(), branchId: z.string(), room: z.string() }).passthrough()).min(1),
  artefacts: z.array(z.object({ id: z.string(), accessionId: z.string(), title: z.string(), currentLocationId: z.string() }).passthrough()),
  movements: z.array(z.object({ id: z.string(), artefactId: z.string(), toLocationId: z.string() }).passthrough()),
  conditions: z.array(z.object({ id: z.string(), artefactId: z.string() }).passthrough()),
  exhibitions: z.array(z.object({ id: z.string(), title: z.string(), assignedArtefactIds: z.array(z.string()) }).passthrough()),
  sessions: z.array(z.object({ id: z.string(), exhibitionId: z.string(), capacity: z.number().nonnegative() }).passthrough()),
  tickets: z.array(z.object({ id: z.string(), sessionId: z.string(), issuedCount: z.number().nonnegative() }).passthrough()),
  programs: z.array(z.object({ id: z.string(), title: z.string() }).passthrough()),
  activities: z.array(z.any()),
  notifications: z.array(z.any()),
  settings: z.object({ profile: z.object({ organizationName: z.string() }).passthrough() }).passthrough(),
});

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  data?: MuseumDatabase;
  summary?: {
    artefacts: number;
    movements: number;
    conditions: number;
    exhibitions: number;
    tickets: number;
    programs: number;
  };
}

export function validateBackupJson(rawText: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, errors: ['Invalid JSON syntax. Please check the file format.'] };
  }

  const res = backupSchema.safeParse(parsed);
  if (!res.success) {
    return {
      valid: false,
      errors: res.error.issues.slice(0, 6).map((i) => `${i.path.join('.') || 'root'}: ${i.message}`),
    };
  }

  const db = parsed as MuseumDatabase;
  const errors: string[] = [];
  const locIds = new Set(db.locations.map((l) => l.id));
  const artIds = new Set(db.artefacts.map((a) => a.id));
  const sesIds = new Set(db.sessions.map((s) => s.id));
  const accSet = new Set<string>();

  for (const a of db.artefacts) {
    if (!locIds.has(a.currentLocationId)) {
      errors.push(`Artefact ${a.accessionId} links to missing location ${a.currentLocationId}.`);
    }
    const key = a.accessionId.trim().toLowerCase();
    if (accSet.has(key)) {
      errors.push(`Duplicate accession ID detected: ${a.accessionId}.`);
    }
    accSet.add(key);
  }

  for (const m of db.movements) {
    if (!artIds.has(m.artefactId)) {
      errors.push(`Movement ${m.refCode} links to missing artefact ${m.artefactId}.`);
    }
  }

  for (const t of db.tickets) {
    if (!sesIds.has(t.sessionId)) {
      errors.push(`Ticket ${t.refCode} links to missing session ${t.sessionId}.`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors: errors.slice(0, 8) };
  }

  return {
    valid: true,
    errors: [],
    data: db,
    summary: {
      artefacts: db.artefacts.length,
      movements: db.movements.length,
      conditions: db.conditions.length,
      exhibitions: db.exhibitions.length,
      tickets: db.tickets.length,
      programs: db.programs.length,
    },
  };
}
