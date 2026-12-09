export type CompanyVisibility = 'visible' | 'hidden';
/** Status values outside the agreed visibility contract are kept private in the UI model. */
export type CompanyStatus = CompanyVisibility | 'unknown';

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
}

export type CreateCompanyInput = Omit<Company, 'id' | 'status'> & { status: CompanyVisibility };
export type UpdateCompanyInput = Partial<Omit<Company, 'id' | 'userId' | 'status'>>;

export interface CompanyQuery {
  userId?: string;
  status?: CompanyVisibility;
  type?: string;
}
