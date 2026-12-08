// Client-side checks shared by Agent A's AI pages (the server checks again).

export function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

/** Errors for a start/end date pair: both required, valid, start not in the past, end ≥ start. */
export function dateErrors(start: string, end: string): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!isIsoDate(start)) errors['startDate'] = 'Choose a valid start date.';
  else if (start < todayIso()) errors['startDate'] = "The start date can't be in the past.";
  if (!isIsoDate(end)) errors['endDate'] = 'Choose a valid end date.';
  else if (isIsoDate(start) && end < start) errors['endDate'] = 'The end date must be on or after the start date.';
  return errors;
}

export function wholeNumber(value: unknown, min: number, max: number): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}
