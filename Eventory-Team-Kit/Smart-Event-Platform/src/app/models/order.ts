import type { CartItem } from './cart';

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export const orderStatuses: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export interface OrderItem extends CartItem {
  companyId: string;
  productName: string;
  unitPrice: number;
}

export interface OrderAddress {
  line1: string;
  city: string;
  line2?: string;
}

export interface MockPayment {
  method: 'mockCard' | 'cashOnDelivery';
}

export interface OrderDraft {
  customerId: string;
  items: OrderItem[];
  totalPrice: number;
  address: OrderAddress;
  payment: MockPayment;
  eventId?: string | null;
  checkoutRef?: string;
}

export interface Order extends OrderDraft {
  id: string;
  createdAt: string;
  status: OrderStatus;
}
