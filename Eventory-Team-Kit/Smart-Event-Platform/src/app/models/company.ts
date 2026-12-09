export type CompanyVisibility = 'visible' | 'hidden';
/** Status values outside the agreed visibility contract are kept private in the UI model. */
export type CompanyStatus = CompanyVisibility | 'unknown';

/**
 * Integration 2026-12-09 (decided by Ahmad, P1): a company asks one Delivery service provider to
 * prepare and deliver its orders and rentals; the provider accepts or declines. One partner at a
 * time. Stored on the company's own record (services/delivery-partners.ts).
 */
export type DeliveryPartnershipStatus = 'pending' | 'accepted' | 'declined';

export interface DeliveryPartnership {
  /** The delivery provider's `companies` id. */
  providerId: string;
  status: DeliveryPartnershipStatus;
  /** ISO date-time. */
  requestedAt: string;
  /** ISO date-time of the accept or decline. Earnings count from the accept. */
  respondedAt?: string;
}

export interface CompanyContactInfo {
  email: string;
  phone: string;
}

/** Local/UI company shape. `type` remains an open string until the team agrees its values. */
export interface Company {
  id: string;
  userId: string;
  name: string;
  type: string;
  logo: string;
  coverImage: string;
  description: string;
  location: string;
  contactInfo: CompanyContactInfo;
  status: CompanyStatus;
  gallery: string[];
  /** Service providers only: their service category id (`categories`, type `service`). */
  categoryId?: string;
  /** Companies (sellers) only: their delivery partner, or null/absent. */
  deliveryPartner?: DeliveryPartnership | null;
}

export type CreateCompanyInput = Omit<Company, 'id' | 'status'> & { status: CompanyVisibility };
export type UpdateCompanyInput = Partial<Omit<Company, 'id' | 'userId' | 'status'>>;

export interface CompanyQuery {
  userId?: string;
  status?: CompanyVisibility;
  type?: string;
}
