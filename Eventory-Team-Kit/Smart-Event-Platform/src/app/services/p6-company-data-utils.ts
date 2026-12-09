export interface CompanyLinkedRecord {
  companyId: string;
}

/** Exact companyId matching prevents P6 pages from showing another owner's data. */
export function filterRecordsByCompanyId<T extends CompanyLinkedRecord>(
  records: readonly T[],
  companyId: string,
): T[] {
  if (!companyId) return [];
  return records.filter((record) => record.companyId === companyId);
}
