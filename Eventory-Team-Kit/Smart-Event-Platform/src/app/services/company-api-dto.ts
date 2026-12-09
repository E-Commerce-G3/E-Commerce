import type {
  Company,
  CompanyContactInfo,
  CompanyStatus,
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

export type CompanyApiWriteDto = Omit<Company, 'id' | 'contactInfo' | 'gallery' | 'status' | 'deliveryPartner'> & {
  status?: CompanyVisibility;
  contactInfo: string;
  gallery: string;
  /** JSON string like the other nested fields, or null when there is no partner. */
  deliveryPartner: string | null;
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
    deliveryPartner: readDeliveryPartner(dto.deliveryPartner),
  };
}

export function companyToApiDto(company: Company | CreateCompanyInput | UpdateCompanyInput): Partial<CompanyApiWriteDto> {
  const { id: _generatedId, contactInfo, gallery, status, deliveryPartner, ...fields } = company as Company & {
    contactInfo?: CompanyContactInfo;
    gallery?: string[];
  };
  const payload: Record<string, unknown> = { ...fields };

  if (status === 'visible' || status === 'hidden') payload['status'] = status;
  if (contactInfo !== undefined) payload['contactInfo'] = JSON.stringify(readContactInfo(contactInfo));
  if (gallery !== undefined) payload['gallery'] = JSON.stringify(readGallery(gallery));
  if (deliveryPartner !== undefined) {
    const partner = readDeliveryPartner(deliveryPartner);
    payload['deliveryPartner'] = partner ? JSON.stringify(partner) : null;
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

function readDeliveryPartner(value: unknown): DeliveryPartnership | null {
  const parsed = typeof value === 'string' ? parseJson(value) : value;
  if (!isRecord(parsed)) return null;
  const providerId = readString(parsed['providerId']);
  const status = parsed['status'];
  const requestedAt = readString(parsed['requestedAt']);
  if (!providerId || !requestedAt || (status !== 'pending' && status !== 'accepted' && status !== 'declined')) {
    return null;
  }
  const respondedAt = readString(parsed['respondedAt']);
  return { providerId, status, requestedAt, ...(respondedAt ? { respondedAt } : {}) };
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

function readVisibility(value: unknown): CompanyStatus {
  if (value === 'visible' || value === 'hidden') return value;
  return 'unknown';
}

export type CompanyApiErrorKind = 'not-found' | 'network' | 'server' | 'request';

/** Classifies HTTP-like errors without turning failures into successful empty results. */
export function companyApiErrorKind(error: unknown): CompanyApiErrorKind {
  const status = isRecord(error) && typeof error['status'] === 'number' ? error['status'] : undefined;
  if (status === 404) return 'not-found';
  if (status === 0 || status === undefined) return 'network';
  if (status >= 500) return 'server';
  return 'request';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
