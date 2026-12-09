/** Returns true for two valid ISO calendar dates where the start is not after the end. */
export function isValidDateRange(start: string, end: string): boolean {
  return isCalendarDate(start) && isCalendarDate(end) && start <= end;
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
