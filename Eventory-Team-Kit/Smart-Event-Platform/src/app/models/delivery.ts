export interface DeliveryAddress {
  city: string;
  area: string;
  street: string;
  building: string;
  instructions?: string;
}

export const deliveryStatuses = {
  awaitingCompany: 'Awaiting company approval',
  requested: 'Awaiting delivery provider',
  accepted: 'Accepted by delivery provider',
  reassignmentRequired: 'Delivery reassignment required',
  shipped: 'Shipped',
  delivered: 'Delivered',
  received: 'Receipt confirmed',
  cancelled: 'Delivery cancelled',
} as const;

export type DeliveryStatus = keyof typeof deliveryStatuses;

export interface Delivery {
  providerId: string;
  status: DeliveryStatus;
  address: DeliveryAddress;
  contact?: { fullName: string; email: string; phone: string };
  subtotal: number;
  fee: number;
  rejected: { providerId: string; rejectedAt: string }[];
  shippedAt?: string;
  deliveredAt?: string;
  receivedAt?: string;
}

export function readDeliveryAddress(value: Partial<DeliveryAddress> | undefined): DeliveryAddress | null {
  const fields = ['city', 'area', 'street', 'building'] as const;
  if (!value || fields.some(field => typeof value[field] !== 'string'
    || !value[field]?.trim() || value[field]!.trim().length > 100)) return null;
  const instructions = value.instructions;
  if (instructions != null && (typeof instructions !== 'string' || instructions.trim().length > 250)) return null;
  return {
    city: value.city!.trim(), area: value.area!.trim(), street: value.street!.trim(),
    building: value.building!.trim(), ...(instructions?.trim() ? { instructions: instructions.trim() } : {}),
  };
}

export function deliveryStreet(address: DeliveryAddress): string {
  return `${address.street}, building ${address.building}, ${address.area}`;
}

export function deliveryAddressLine(address: DeliveryAddress): string {
  return [deliveryStreet(address), address.city, address.instructions].filter(Boolean).join(', ');
}

export function openDelivery(
  providerId: string, address: DeliveryAddress, subtotal: number, fee: number, contact?: Delivery['contact'],
): Delivery {
  return { providerId, address, contact, subtotal, fee, status: 'awaitingCompany', rejected: [] };
}

const deliveryActions = {
  accept: ['requested', 'accepted'],
  reject: ['requested', 'reassignmentRequired'],
  ship: ['accepted', 'shipped'],
  deliver: ['shipped', 'delivered'],
  receive: ['delivered', 'received'],
} as const;

export type DeliveryAction = keyof typeof deliveryActions;
export type ProviderDeliveryAction = Exclude<DeliveryAction, 'receive'>;

export function advanceDelivery(delivery: Delivery, action: DeliveryAction, now: string): Delivery {
  const [from, status] = deliveryActions[action];
  if (delivery.status !== from) throw new Error('This delivery changed. Refresh it before trying again.');
  const updated: Delivery = { ...delivery, status };
  if (action === 'reject') updated.rejected = [...delivery.rejected, { providerId: delivery.providerId, rejectedAt: now }];
  if (action === 'ship') updated.shippedAt = now;
  if (action === 'deliver') updated.deliveredAt = now;
  if (action === 'receive') updated.receivedAt = now;
  return updated;
}

export function reassignDelivery(delivery: Delivery, providerId: string): Delivery {
  if (delivery.status !== 'reassignmentRequired' || !providerId || providerId === delivery.providerId
    || delivery.rejected.some(entry => entry.providerId === providerId)) {
    throw new Error('Choose an approved partner who has not rejected this delivery.');
  }
  return { ...delivery, providerId, status: 'requested' };
}
