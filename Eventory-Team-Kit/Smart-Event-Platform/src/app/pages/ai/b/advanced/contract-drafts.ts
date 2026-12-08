// Builds a draft digital contract (brief 24) from an accepted RFQ bid (brief 22) or from one of
// Ghaith's rentals. Agent B. Only the contract record is written; rentals stay read-only here.
import type { Rental } from '../../../../models/rental';
import type { Bid, Contract, Rfq } from './advanced-models';
import { roundJod } from './advanced-models';

export type NewContract = Omit<Contract, 'id' | 'createdAt'>;

const DEFAULT_CANCELLATION =
  'Free cancellation up to 7 days before the start date. Cancelling within 7 days keeps 50% of the deposit. ' +
  'Cancelling within 48 hours keeps the full deposit.';
const DEFAULT_PAYMENT =
  'The deposit is paid when both sides sign. The balance is paid on delivery. The deposit is refunded within 7 days ' +
  'of return, minus any agreed damage or late-return charges.';
const DEFAULT_CONDITIONS =
  'The customer returns the equipment in the condition recorded at delivery, allowing for normal wear. ' +
  'Damage or missing items are charged at repair or replacement cost, documented in the return report.';

function base(): Pick<NewContract, 'cancellationPolicy' | 'paymentTerms' | 'conditions' | 'signatures' | 'conditionReports' | 'status'> {
  return {
    cancellationPolicy: DEFAULT_CANCELLATION,
    paymentTerms: DEFAULT_PAYMENT,
    conditions: DEFAULT_CONDITIONS,
    signatures: { company: null, customer: null },
    conditionReports: { before: null, after: null },
    status: 'draft',
  };
}

export function contractFromBid(rfq: Rfq, bid: Bid): NewContract {
  return {
    ...base(),
    customerId: rfq.customerId,
    companyId: bid.companyId,
    title: rfq.title,
    rentalId: null,
    rfqId: rfq.id,
    bidId: bid.id,
    lines: bid.lines.map((l) => ({ ...l })),
    startDate: rfq.eventDate,
    endDate: rfq.eventDate,
    total: bid.total,
    deposit: { amount: bid.deposit, status: 'pending', deductions: [] },
    conditions: bid.terms.trim() ? `${bid.terms.trim()}\n\n${DEFAULT_CONDITIONS}` : DEFAULT_CONDITIONS,
  };
}

export function contractFromRental(rental: Rental, productName: string): NewContract {
  const unit = rental.quantity > 0 ? roundJod(rental.totalPrice / rental.quantity) : rental.totalPrice;
  return {
    ...base(),
    customerId: rental.customerId,
    companyId: rental.companyId,
    title: `Rental #${rental.id}: ${productName}`,
    rentalId: rental.id,
    rfqId: null,
    bidId: null,
    lines: [{ label: productName, quantity: rental.quantity, unitPrice: unit }],
    startDate: rental.startDate,
    endDate: rental.endDate,
    total: rental.totalPrice,
    deposit: { amount: rental.deposit ?? 0, status: 'pending', deductions: [] },
  };
}
