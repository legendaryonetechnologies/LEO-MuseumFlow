import type {
  Artefact,
  ExhibitionLoan,
  TicketSale,
  TicketSession,
} from '../types/domain';
import { datesOverlap, roundMoney, todayIso } from './format';

export interface OverlapConflict {
  exhibitionId: string;
  exhibitionRef: string;
  exhibitionTitle: string;
  artefactId: string;
  artefactTitle: string;
  startDate: string;
  endDate: string;
}

/**
 * Finds scheduling conflicts when assigning artefacts to an exhibition or loan.
 * Ignores Closed, Returned, Cancelled, or archived exhibitions.
 */
export function findExhibitionOverlaps(
  candidate: {
    id?: string;
    startDate: string;
    endDate: string;
    assignedArtefactIds: string[];
  },
  existingExhibitions: ExhibitionLoan[],
  artefacts: Artefact[]
): OverlapConflict[] {
  const conflicts: OverlapConflict[] = [];
  const artMap = new Map(artefacts.map((a) => [a.id, a]));

  for (const ex of existingExhibitions) {
    if (ex.archived) continue;
    if (candidate.id && ex.id === candidate.id) continue;
    if (ex.displayStatus === 'Closed' || ex.displayStatus === 'Returned' || ex.displayStatus === 'Cancelled') {
      continue;
    }
    if (!datesOverlap(candidate.startDate, candidate.endDate, ex.startDate, ex.endDate)) {
      continue;
    }
    for (const artId of candidate.assignedArtefactIds) {
      if (ex.assignedArtefactIds.includes(artId)) {
        const art = artMap.get(artId);
        conflicts.push({
          exhibitionId: ex.id,
          exhibitionRef: ex.refCode,
          exhibitionTitle: ex.title,
          artefactId: artId,
          artefactTitle: art?.title ?? artId,
          startDate: ex.startDate,
          endDate: ex.endDate,
        });
      }
    }
  }
  return conflicts;
}

/**
 * Calculates how many tickets remain for a given session.
 * Voided and Reversed tickets release capacity back to the session.
 */
export function getSessionAvailability(
  session: TicketSession,
  tickets: TicketSale[]
): { issued: number; remaining: number; occupancyPercent: number } {
  const issued = tickets
    .filter((t) => t.sessionId === session.id && t.status !== 'Voided' && t.status !== 'Reversed')
    .reduce((sum, t) => sum + t.issuedCount, 0);
  const remaining = Math.max(0, session.capacity - issued);
  const occupancyPercent = session.capacity > 0 ? Math.min(100, Math.round((issued / session.capacity) * 100)) : 0;
  return { issued, remaining, occupancyPercent };
}

/**
 * Reproducible INR ticket pricing calculation.
 */
export function calculateTicketTotal(
  unitPriceInr: number,
  issuedCount: number,
  discountPercent: number
): { subtotal: number; discountAmount: number; total: number } {
  const safePrice = Math.max(0, unitPriceInr);
  const safeCount = Math.max(0, Math.floor(issuedCount));
  const safeDiscount = Math.min(100, Math.max(0, discountPercent));
  const subtotal = roundMoney(safePrice * safeCount);
  const discountAmount = roundMoney((subtotal * safeDiscount) / 100);
  const total = roundMoney(Math.max(0, subtotal - discountAmount));
  return { subtotal, discountAmount, total };
}

/**
 * Checks whether an accession ID is already used by another artefact.
 */
export function isAccessionDuplicate(
  accessionId: string,
  artefacts: Artefact[],
  excludeId?: string
): boolean {
  const norm = accessionId.trim().toLowerCase();
  if (!norm) return false;
  return artefacts.some(
    (a) => a.id !== excludeId && a.accessionId.trim().toLowerCase() === norm
  );
}

/**
 * Checks whether an active loan is overdue relative to referenceDate (defaults to today).
 */
export function isLoanOverdue(exhibition: ExhibitionLoan, referenceDate = todayIso()): boolean {
  if (exhibition.archived) return false;
  if (exhibition.recordType === 'Exhibition') return false;
  if (exhibition.displayStatus === 'Returned' || exhibition.displayStatus === 'Closed' || exhibition.displayStatus === 'Cancelled') {
    return false;
  }
  return Boolean(exhibition.dueDate) && exhibition.dueDate < referenceDate;
}

/**
 * Checks whether a condition review record is overdue relative to referenceDate.
 */
export function isConditionReviewOverdue(
  nextReviewDate: string,
  status: string,
  referenceDate = todayIso()
): boolean {
  if (status === 'Closed' || status === 'Rejected') return false;
  return Boolean(nextReviewDate) && nextReviewDate < referenceDate;
}
