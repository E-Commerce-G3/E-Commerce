// TEMPORARY values for page 42 (SAI-02). All of these are open team decisions
// (docs/shared-contracts.md). Change them here once the team agrees.

/** TBD (team decision): `products.offerType`. The brief says sale / rent / both. */
export const OFFER_TYPES = [
  { value: 'sale', label: 'Sale only' },
  { value: 'rent', label: 'Rent only' },
  { value: 'both', label: 'Sale and rent' },
] as const;

/** TBD (team decision): `products.condition` values. */
export const CONDITIONS = ['new', 'used'] as const;

/** Sample categories until Ruaa publishes `categories` (RUA-02). Delete when integrating. */
export const SAMPLE_CATEGORIES = [
  { id: 'test-category-1', name: 'TEST Furniture' },
  { id: 'test-category-2', name: 'TEST Audio and video' },
  { id: 'test-category-3', name: 'TEST Decoration' },
];

/** Test company until Abdallah's auth service and Amani's `companies` exist (ABD-05). */
export const CURRENT_COMPANY_ID = 'test-company-1';

export function offerLabel(value: string): string {
  return OFFER_TYPES.find((o) => o.value === value)?.label ?? value;
}

/** Sample companies until Amani publishes `companies` (AMA-01). Delete when integrating. */
export const SAMPLE_COMPANIES = [
  { id: 'test-company-1', name: 'TEST Company One', location: 'Amman' },
  { id: 'test-company-2', name: 'TEST Company Two', location: 'Irbid' },
];

/** TBD (team decision): `reviews.targetType` value for products and the rating range. */
export const PRODUCT_TARGET_TYPE = 'product';
export const MAX_RATING = 5;

/** TBD (team decision): `wishlists.itemType` value for products. */
export const PRODUCT_ITEM_TYPE = 'product';
/** Test customer until Abdallah's auth service provides the signed-in uid. */
export const TEST_CUSTOMER_ID = 'test-customer-1';

// Temporary until the team decides: text length limit for reviews and comments.
export const MAX_TEXT = 500;

// Temporary until the team decides: most products compared at once.
export const MAX_COMPARE = 4;
