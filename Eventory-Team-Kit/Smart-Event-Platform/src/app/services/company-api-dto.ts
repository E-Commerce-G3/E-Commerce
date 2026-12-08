import type { Company, CompanyContactInfo, CompanyVisibility, CreateCompanyInput, UpdateCompanyInput } from '../models/company';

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
}

export type CompanyApiWriteDto = Omit<Company, 'id' | 'contactInfo' | 'gallery'> & {
  contactInfo: string;
  gallery: string;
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
  };
}

export function companyToApiDto(company: Company | CreateCompanyInput | UpdateCompanyInput): Partial<CompanyApiWriteDto> {
  const { id: _generatedId, contactInfo, gallery, ...fields } = company as Company & {
    contactInfo?: CompanyContactInfo;
    gallery?: string[];
  };
  const payload: Record<string, unknown> = { ...fields };

  if (contactInfo !== undefined) payload['contactInfo'] = JSON.stringify(readContactInfo(contactInfo));
  if (gallery !== undefined) payload['gallery'] = JSON.stringify(readGallery(gallery));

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
