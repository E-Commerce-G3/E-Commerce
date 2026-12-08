// Proposed for ABD-01 and AMA-06. Each profile keeps its own address IDs.
export interface UserAddress {
  id: string;
  label: string;
  city: string;
  addressLine1: string;
  addressLine2?: string;
  postalCode?: string;
  country?: string;
  kind?: 'delivery' | 'event';
}

export interface UserProfileDetails {
  name: string;
  email: string;
  phone?: string;
  addresses: readonly UserAddress[];
}

export interface NewUserProfile extends UserProfileDetails {
  firebaseUid: string;
}

export interface UserProfile extends NewUserProfile {
  id: string;
}
