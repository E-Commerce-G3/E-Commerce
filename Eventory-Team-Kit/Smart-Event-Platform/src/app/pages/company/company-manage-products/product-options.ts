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

export function offerLabel(value: string): string {
  return OFFER_TYPES.find((o) => o.value === value)?.label ?? value;
}

/** TBD (team decision): `reviews.targetType` value for products and the rating range. */
export const PRODUCT_TARGET_TYPE = 'product';
export const MAX_RATING = 5;

/** TBD (team decision): `wishlists.itemType` value for products. */
export const PRODUCT_ITEM_TYPE = 'product';

// Temporary until the team decides: text length limit for reviews and comments.
export const MAX_TEXT = 500;

// Temporary until the team decides: most products compared at once.
export const MAX_COMPARE = 4;
