// Record shapes for brief 22 (RFQs and bids), 23 (equipment units) and 24 (digital contracts). Agent B.
// Proposed to Ghaith for the new "Eventory Advanced" MockAPI project (see docs/ai-features-status.md).
import type { StoredRecord } from './advanced-store';

// ---- 22 · RFQ & Vendor Bidding ----

export interface RfqItem {
  label: string;
  quantity: number;
  notes: string;
}

export type BidStatus = 'submitted' | 'countered' | 'accepted' | 'rejected' | 'withdrawn';

export interface BidLine {
  label: string;
  quantity: number;
  /** JOD per unit for the whole event. */
  unitPrice: number;
}

export interface BidMessage {
  from: 'customer' | 'company';
  text: string;
  at: string;
}

export interface Bid {
  id: string;
  companyId: string;
  lines: BidLine[];
  deliveryFee: number;
  deposit: number;
  /** Sum of lines + delivery fee, JOD. */
  total: number;
  terms: string;
  validUntil: string;
  status: BidStatus;
  messages: BidMessage[];
  createdAt: string;
  updatedAt: string;
}

export type RfqStatus = 'open' | 'awarded' | 'closed' | 'cancelled';

export interface Rfq extends StoredRecord {
  customerId: string;
  title: string;
  eventType: string;
  eventDate: string;
  location: string;
  attendees: number;
  budget: number;
  deadline: string;
  items: RfqItem[];
  /** Empty: open to every company. */
  invitedCompanyIds: string[];
  status: RfqStatus;
  bids: Bid[];
  awardedBidId: string | null;
  contractId: string | null;
}

// ---- 24 · Digital Contracts & Rental Deposits ----

export type ContractStatus = 'draft' | 'sent' | 'signed' | 'active' | 'closed' | 'cancelled';
export type DepositStatus = 'pending' | 'held' | 'refunded' | 'partiallyRefunded' | 'forfeited';
export type ConditionRating = 'new' | 'good' | 'fair' | 'worn' | 'damaged';

export interface ConditionReport {
  rating: ConditionRating;
  notes: string;
  at: string;
}

export interface Signature {
  name: string;
  at: string;
}

export interface Contract extends StoredRecord {
  customerId: string;
  companyId: string;
  title: string;
  rentalId: string | null;
  rfqId: string | null;
  bidId: string | null;
  lines: BidLine[];
  startDate: string;
  endDate: string;
  total: number;
  deposit: {
    amount: number;
    status: DepositStatus;
    deductions: { reason: string; amount: number }[];
  };
  cancellationPolicy: string;
  paymentTerms: string;
  conditions: string;
  signatures: { company: Signature | null; customer: Signature | null };
  conditionReports: { before: ConditionReport | null; after: ConditionReport | null };
  status: ContractStatus;
}

// ---- 23 · Smart Inventory & Equipment Tracking ----

export type UnitStatus = 'inStock' | 'rented' | 'maintenance' | 'retired';

export interface UnitEvent {
  at: string;
  action: string;
  note: string;
}

export interface EquipmentUnit extends StoredRecord {
  companyId: string;
  productId: string;
  assetTag: string;
  location: string;
  condition: ConditionRating;
  status: UnitStatus;
  currentRentalId: string | null;
  notes: string;
  history: UnitEvent[];
}

export const CONDITION_LABELS: Record<ConditionRating, string> = {
  new: 'New',
  good: 'Good',
  fair: 'Fair',
  worn: 'Worn',
  damaged: 'Damaged',
};

export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = {
  inStock: 'In stock',
  rented: 'Rented out',
  maintenance: 'Maintenance',
  retired: 'Retired',
};

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  draft: 'Draft',
  sent: 'Awaiting signatures',
  signed: 'Signed',
  active: 'Equipment delivered',
  closed: 'Closed',
  cancelled: 'Cancelled',
};

export const DEPOSIT_STATUS_LABELS: Record<DepositStatus, string> = {
  pending: 'Not paid yet',
  held: 'Held',
  refunded: 'Refunded',
  partiallyRefunded: 'Partly refunded',
  forfeited: 'Kept by supplier',
};

// ---- Validation and formatting shared by the advanced pages ----

export function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function isWholeQuantity(value: unknown, min = 1): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= 100_000;
}

export function isAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10_000_000;
}

/** Rounds to fils (3 decimals), the JOD minor unit. */
export function roundJod(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function jod(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 3 })} JOD`;
}

export function bidTotal(lines: BidLine[], deliveryFee: number): number {
  return roundJod(lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0) + deliveryFee);
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
