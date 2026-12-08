export interface UserProfileDetails {
  name: string;
  email: string;
  phone?: string;
  // Amani owns the address fields. Preserve entries until the team agrees their shape.
  addresses: readonly unknown[];
}

export interface NewUserProfile extends UserProfileDetails {
  firebaseUid: string;
}

export interface UserProfile extends NewUserProfile {
  id: string;
}
