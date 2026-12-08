export interface CartItem {
  productId: string;
  quantity: number;
}

export interface RentalDates {
  startDate: string;
  endDate: string;
}

export type CartSelection = { items: CartItem[] } & (
  | { type: 'sale'; rentalDates: null }
  | { type: 'rent'; rentalDates: RentalDates }
);

export type CartDraft = CartSelection & { customerId: string };

export type Cart = CartDraft & {
  id: string;
  createdAt: string;
  quantity: number;
};
