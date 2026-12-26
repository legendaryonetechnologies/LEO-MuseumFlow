export type UserRole =
  | 'admin'
  | 'curator'
  | 'registrar'
  | 'exhibition_coordinator'
  | 'ticket_desk';

export interface RoleDefinition {
  id: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  actorAlias: string;
  permissions: {
    catalogue: ActionSet;
    movements: ActionSet;
    conditions: ActionSet;
    exhibitions: ActionSet;
    tickets: ActionSet;
    programs: ActionSet;
    reports: { read: boolean; export: boolean };
    settings: { read: boolean; update: boolean; reset: boolean };
  };
}

export interface ActionSet {
  read: boolean;
  create: boolean;
  update: boolean;
  approve: boolean;
  archive: boolean;
  export: boolean;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  openingHours: string;
}

export interface StorageLocation {
  id: string;
  code: string;
  branchId: string;
  room: string;
  caseShelf: string;
  zoneType: 'Gallery' | 'Vault' | 'Study Room' | 'Conservation Bay' | 'Transit Hold';
  capacity: number;
  climateNote: string;
}

export type ArtefactStatus =
  | 'Draft'
  | 'Catalogued'
  | 'In Storage'
  | 'On Display'
  | 'On Loan'
  | 'Under Review'
  | 'Archived';

export interface ArtefactRevision {
  version: number;
  updatedAt: string;
  updatedBy: string;
  summary: string;
  snapshot: {
    title: string;
    category: string;
    periodLabel: string;
    materials: string;
    status: ArtefactStatus;
    provenanceNote: string;
  };
}

export interface Artefact {
  id: string;
  refCode: string;
  accessionId: string;
  title: string;
  category: string;
  creatorCultureLabel: string;
  periodLabel: string;
  materials: string;
  dimensions: string;
  provenanceNote: string;
  imageRef: string;
  imageDataUrl?: string;
  artworkKey?: string;
  branchId: string;
  currentLocationId: string;
  status: ArtefactStatus;
  estimatedDisplayValueInr: number;
  version: number;
  revisions: ArtefactRevision[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MovementStatus =
  | 'Requested'
  | 'Approved'
  | 'In Transit'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export interface MovementRecord {
  id: string;
  refCode: string;
  artefactId: string;
  fromLocationId: string;
  toLocationId: string;
  storageRoom: string;
  caseShelf: string;
  movementDate: string;
  reason: string;
  movementType: 'Internal Transfer' | 'Gallery Install' | 'Gallery De-install' | 'Loan Dispatch' | 'Loan Return';
  handlerAlias: string;
  reviewerAlias: string;
  status: MovementStatus;
  reviewNote: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ConditionCategory =
  | 'Excellent'
  | 'Good'
  | 'Fair'
  | 'Fragile'
  | 'Attention Required';

export type ConditionStatus =
  | 'Scheduled'
  | 'Recorded'
  | 'Exception Open'
  | 'Approved'
  | 'Rejected'
  | 'Closed';

export interface ConditionRecord {
  id: string;
  refCode: string;
  artefactId: string;
  inspectionDate: string;
  conditionCategory: ConditionCategory;
  observationNote: string;
  imageRef: string;
  imageDataUrl?: string;
  reviewerAlias: string;
  nextReviewDate: string;
  exceptionFlag: boolean;
  status: ConditionStatus;
  reviewDecisionNote: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ExhibitionStatus =
  | 'Planned'
  | 'Active'
  | 'Loan Pending'
  | 'Closed'
  | 'Returned'
  | 'Cancelled';

export interface ExhibitionLoan {
  id: string;
  refCode: string;
  title: string;
  recordType: 'Exhibition' | 'Outgoing Loan' | 'Incoming Loan';
  branchId: string;
  venue: string;
  startDate: string;
  endDate: string;
  dueDate: string;
  returnedDate?: string;
  assignedArtefactIds: string[];
  loanPartnerAlias: string;
  agreementNote: string;
  displayStatus: ExhibitionStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TicketSession {
  id: string;
  code: string;
  exhibitionId: string;
  branchId: string;
  sessionDate: string;
  timeSlot: string;
  capacity: number;
  basePriceInr: number;
  active: boolean;
}

export type TicketStatus = 'Issued' | 'Checked In' | 'Voided' | 'Reversed';

export interface TicketSale {
  id: string;
  refCode: string;
  receiptNo: string;
  exhibitionId: string;
  sessionId: string;
  ticketType: string;
  unitPriceInr: number;
  discountPercent: number;
  issuedCount: number;
  totalAmountInr: number;
  visitorAlias: string;
  paymentMethod: 'Demo Cash' | 'Demo UPI' | 'Demo Card' | 'Complimentary';
  paymentRef: string;
  saleDate: string;
  status: TicketStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export type ProgramStatus = 'Scheduled' | 'Open' | 'Completed' | 'Cancelled';

export interface ProgramEvent {
  id: string;
  refCode: string;
  title: string;
  exhibitionId?: string;
  branchId: string;
  date: string;
  audienceType: string;
  bookingCount: number;
  capacity: number;
  attendanceCount: number;
  staffAlias: string;
  expensesInr: number;
  feedbackNote: string;
  status: ProgramStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  actorRole: UserRole;
  actorAlias: string;
  module:
    | 'catalogue'
    | 'movements'
    | 'conditions'
    | 'exhibitions'
    | 'tickets'
    | 'programs'
    | 'settings';
  entityId: string;
  entityRef: string;
  action: string;
  summary: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'urgent';
  route: string;
  read: boolean;
  createdAt: string;
}

export interface Dictionaries {
  categories: string[];
  cultures: string[];
  periods: string[];
  ticketTypes: { name: string; multiplier: number; defaultDiscount: number }[];
  audienceTypes: string[];
  movementReasons: string[];
}

export interface NumberingFormats {
  accessionPrefix: string;
  movementPrefix: string;
  conditionPrefix: string;
  exhibitionPrefix: string;
  ticketPrefix: string;
  programPrefix: string;
}

export interface BusinessProfile {
  organizationName: string;
  legalNote: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  email: string;
  website: string;
  currencyCode: string;
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy';
  printFooterNote: string;
  defaultConditionReviewDays: number;
  maxTicketBatchSize: number;
  taxRateDemoPercent: number;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  activeBranchFilter: string;
  activeRole: UserRole;
  profile: BusinessProfile;
  numbering: NumberingFormats;
  dictionaries: Dictionaries;
  notificationsEnabled: {
    overdueLoans: boolean;
    conditionReviews: boolean;
    highCapacitySessions: boolean;
  };
}

export interface MuseumDatabase {
  schemaVersion: number;
  lastSeededAt: string;
  branches: Branch[];
  locations: StorageLocation[];
  artefacts: Artefact[];
  movements: MovementRecord[];
  conditions: ConditionRecord[];
  exhibitions: ExhibitionLoan[];
  sessions: TicketSession[];
  tickets: TicketSale[];
  programs: ProgramEvent[];
  activities: ActivityEntry[];
  notifications: NotificationItem[];
  settings: AppSettings;
}
