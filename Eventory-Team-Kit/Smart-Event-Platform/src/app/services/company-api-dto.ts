import type {
  Company,
  CompanyContactInfo,
  CompanyVisibility,
  CreateCompanyInput,
  DeliveryPartnership,
  UpdateCompanyInput,
} from '../models/company';

/** MockAPI stores nested company fields as JSON-encoded strings. */
export interface CompanyApiDto {
  id?: unknown;
  userId?: unknown;
  name?: unknown;
  type?: unknown;
  logo?: unknown;
  coverImage?: unknown;
  description?: unknown;
  location?: unknown;
  contactInfo?: unknown;
  status?: unknown;
  gallery?: unknown;
  categoryId?: unknown;
  deliveryPartner?: unknown;
}

export type CompanyApiWriteDto = Omit<Company, 'id' | 'contactInfo' | 'gallery' | 'deliveryPartnerships'> & {
  contactInfo: string;
  gallery: string;
  /** JSON array stored in the existing MockAPI field. */
  deliveryPartner: string;
};

export function companyFromApiDto(dto: CompanyApiDto): Company {
  const status = readVisibility(dto.status);

  return {
    id: readString(dto.id),
    userId: readString(dto.userId),
    name: readString(dto.name),
    type: readString(dto.type),
    logo: readString(dto.logo),
    coverImage: readString(dto.coverImage),
    description: readString(dto.description),
    location: readString(dto.location),
    contactInfo: readContactInfo(dto.contactInfo),
    status,
    gallery: readGallery(dto.gallery),
    categoryId: readString(dto.categoryId),
    deliveryPartnerships: readDeliveryPartnerships(dto.deliveryPartner),
  };
}

export function companyToApiDto(company: Company | CreateCompanyInput | UpdateCompanyInput): Partial<CompanyApiWriteDto> {
  const { id: _generatedId, contactInfo, gallery, deliveryPartnerships, ...fields } = company as Company & {
    contactInfo?: CompanyContactInfo;
    gallery?: string[];
  };
  const payload: Record<string, unknown> = { ...fields };

  if (contactInfo !== undefined) payload['contactInfo'] = JSON.stringify(readContactInfo(contactInfo));
  if (gallery !== undefined) payload['gallery'] = JSON.stringify(readGallery(gallery));
  if (deliveryPartnerships !== undefined) {
    payload['deliveryPartner'] = JSON.stringify(readDeliveryPartnerships(deliveryPartnerships));
  }

  return payload as Partial<CompanyApiWriteDto>;
}

function readContactInfo(value: unknown): CompanyContactInfo {
  const parsed = typeof value === 'string' ? parseJson(value) : value;
  if (!isRecord(parsed)) return { email: '', phone: '' };

  return {
    email: readString(parsed['email']),
    phone: readString(parsed['phone']),
  };
}

export function readDeliveryPartnerships(value: unknown): DeliveryPartnership[] {
  const parsed = typeof value === 'string' ? parseJson(value) : value;
  const partnerships = new Map<string, DeliveryPartnership>();
  for (const entry of Array.isArray(parsed) ? parsed : [parsed]) {
    if (!isRecord(entry)) continue;
    const providerId = readString(entry['providerId']).trim();
    const requestedAt = readString(entry['requestedAt']);
    const respondedAt = readString(entry['respondedAt']);
    const rawStatus = entry['status'];
    // The old automatic selection gave both timestamps the same value.
    const status = rawStatus === 'accepted'
      ? (respondedAt && respondedAt !== requestedAt ? 'approved' : 'pending')
      : rawStatus === 'declined' ? 'rejected' : rawStatus;
    if (!providerId || !requestedAt || (status !== 'pending' && status !== 'approved' && status !== 'rejected')) continue;
    partnerships.set(providerId, { providerId, status, requestedAt, ...(status !== 'pending' && respondedAt ? { respondedAt } : {}) });
  }
  return [...partnerships.values()];
}

function readGallery(value: unknown): string[] {
  const parsed = Array.isArray(value) ? value : parseJson(value);
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
}

function parseJson(value: unknown): unknown {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function readVisibility(value: unknown): CompanyVisibility {
  if (value === 'visible' || value === 'hidden') return value;
  throw new Error('Companies API returned an unsupported company visibility status.');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
