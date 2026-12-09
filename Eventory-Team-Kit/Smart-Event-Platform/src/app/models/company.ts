export type CompanyVisibility = 'visible' | 'hidden';

export type DeliveryPartnershipStatus = 'pending' | 'approved' | 'rejected';

export interface DeliveryPartnership {
  /** The delivery provider's `companies` id. */
  providerId: string;
  status: DeliveryPartnershipStatus;
  /** ISO date-time. */
  requestedAt: string;
  /** ISO date-time of the provider's decision. */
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
  status: CompanyVisibility;
  gallery: string[];
  /** Service providers only: their service category id (`categories`, type `service`). */
  categoryId?: string;
  /** Companies (sellers) only. Each provider appears at most once. */
  deliveryPartnerships?: DeliveryPartnership[];
}

export type CreateCompanyInput = Omit<Company, 'id'>;
export type UpdateCompanyInput = Partial<Omit<Company, 'id' | 'userId' | 'status'>>;

export interface CompanyQuery {
  userId?: string;
  status?: CompanyVisibility;
  type?: string;
}
