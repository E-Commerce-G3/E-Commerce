// Display helpers shared by Ghaith's rental pages (11–15, 43, 47). Owner: Ghaith (P2).
import { IsoDate, Rental } from '../../models/rental';
import { todayIso } from '../../services/rental-rules';

const jod = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });
const longDate = new Intl.DateTimeFormat('en', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const shortDate = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const shortDateWithYear = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function money(value: number): string {
  return `${jod.format(value)} JOD`;
}

/** "Sun, Dec 20, 2026" */
export function longDateLabel(iso: IsoDate): string {
  return longDate.format(new Date(`${iso}T00:00:00Z`));
}

/** "Dec 20" */
export function shortDateLabel(iso: IsoDate): string {
  const date = new Date(`${iso}T00:00:00Z`);
  // Show the year only when it isn't the current one, so dates in another year aren't misread.
  return (date.getUTCFullYear() === new Date().getUTCFullYear() ? shortDate : shortDateWithYear).format(date);
}

/** Statuses still in progress for the customer (shown under "Current"). */
export const ACTIVE_STATUSES: readonly string[] = ['pending', 'approved', 'delivered'];

/** Out with the customer after the planned end date. */
export function isOverdue(rental: Pick<Rental, 'status' | 'endDate'>, today: IsoDate = todayIso()): boolean {
  return rental.status === 'delivered' && rental.endDate < today;
}

/** What happens next, by status (customer wording). */
export const NEXT_STEP: Record<string, string> = {
  pending: 'The company reviews your request and approves or rejects it. Nothing is charged until then.',
  approved: 'The company approved your request. They will contact you about delivery.',
  rejected: 'The company could not accept this request. Try other dates or another company.',
  delivered: 'The equipment is with you. Return it by the end date.',
  returned: 'The equipment was returned. Your deposit is refunded after the company checks it.',
  returnedEarly: 'The equipment was returned early. You pay only for the days you used.',
  cancelled: 'This rental was cancelled.',
};
