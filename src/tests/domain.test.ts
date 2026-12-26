import { describe, expect, it } from 'vitest';
import { createSeedDatabase } from '../data/seed';
import {
  calculateTicketTotal,
  findExhibitionOverlaps,
  getSessionAvailability,
  isAccessionDuplicate,
  isLoanOverdue,
} from '../utils/rules';
import { validateBackupJson } from '../utils/validation';

describe('LEO MuseumFlow Domain Rules', () => {
  it('detects duplicate accession IDs case-insensitively', () => {
    const db = createSeedDatabase();
    expect(isAccessionDuplicate('acc-2024-001', db.artefacts)).toBe(true);
    expect(isAccessionDuplicate('ACC-2024-001', db.artefacts, 'art-1')).toBe(false);
    expect(isAccessionDuplicate('ACC-2099-999', db.artefacts)).toBe(false);
  });

  it('detects overlapping artefact assignments in active exhibitions', () => {
    const db = createSeedDatabase();
    const conflicts = findExhibitionOverlaps(
      {
        startDate: '2026-12-01',
        endDate: '2027-01-15',
        assignedArtefactIds: ['art-1'],
      },
      db.exhibitions,
      db.artefacts
    );
    expect(conflicts.length).toBeGreaterThan(0);
    expect(conflicts[0].exhibitionRef).toBe('EXH-1001');
  });

  it('calculates reproducible INR ticket pricing with discounts', () => {
    expect(calculateTicketTotal(150, 4, 0)).toEqual({
      subtotal: 600,
      discountAmount: 0,
      total: 600,
    });
    expect(calculateTicketTotal(100, 10, 10)).toEqual({
      subtotal: 1000,
      discountAmount: 100,
      total: 900,
    });
  });

  it('computes session availability excluding voided and reversed tickets', () => {
    const db = createSeedDatabase();
    const ses4 = db.sessions.find((s) => s.id === 'ses-4')!;
    const avail = getSessionAvailability(ses4, db.tickets);
    // ses-4 has tkt-5 (12 valid) and tkt-10 (3 voided)
    expect(avail.issued).toBe(12);
    expect(avail.remaining).toBe(ses4.capacity - 12);
  });

  it('flags overdue outgoing loans correctly', () => {
    const db = createSeedDatabase();
    const loan = db.exhibitions.find((e) => e.id === 'exh-5')!;
    expect(isLoanOverdue(loan, '2026-12-26')).toBe(true);
    expect(isLoanOverdue(loan, '2026-12-10')).toBe(false);
  });

  it('validates good JSON backups and rejects broken references', () => {
    const db = createSeedDatabase();
    const ok = validateBackupJson(JSON.stringify(db));
    expect(ok.valid).toBe(true);
    expect(ok.summary?.artefacts).toBe(12);

    const bad = JSON.parse(JSON.stringify(db));
    bad.artefacts[0].currentLocationId = 'loc-missing';
    const fail = validateBackupJson(JSON.stringify(bad));
    expect(fail.valid).toBe(false);
    expect(fail.errors.length).toBeGreaterThan(0);

    const badJson = validateBackupJson('{not-json');
    expect(badJson.valid).toBe(false);
  });
});
