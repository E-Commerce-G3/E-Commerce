// Agent A's AI feature calls (brief 1, 3–8, 13, 14, 16, 17, 20, 21, 25–28, 30). Agent B: don't edit.
import { Injectable, inject } from '@angular/core';
import { AiApi, type AiCard, type AiChatReply, type AiChatTurn } from './ai-api';

export interface OfferComparisonRequest {
  query?: string;
  productIds?: string[];
  mode: 'rent' | 'buy';
  quantity: number;
  startDate?: string;
  endDate?: string;
  criteria?: string;
}

export interface OfferComparisonResult {
  summary: string;
  offers: {
    rank: number;
    verdict: string;
    reasons: string[];
    offer: Record<string, any> & { name: string; company: string; enoughStock: boolean };
    card: AiCard;
  }[];
}

export interface RentalAdvice {
  product: string;
  quantity: number;
  totalUses: number;
  rent: { perUse: number; total: number; refundableDepositPerUse: number } | null;
  buy: { unitPrice: number; total: number; includes: string } | false;
  breakEvenUses: number | null;
  recommendation: 'rent' | 'buy';
  savings: number | null;
  explanation: string;
  card: AiCard;
}

export interface AvailabilityAnswer {
  request: { item: string; quantity: number; startDate: string; endDate: string; days: number };
  status: 'available' | 'split' | 'partial' | 'unavailable';
  shortBy: number;
  plan: { productId: string; name: string; company: string; quantity: number }[];
  candidates: { name: string; company: string; availableForAllDays: number; stock: number; dailyPrice: number }[];
  reply: string;
  cards: AiCard[];
}

/** The event form every planner feature shares (brief 1, 5, 13, 16, 17, 20, 21). */
export interface PlannerEvent {
  type: string;
  guests: number;
  date?: string;
  budget?: number;
  location?: string;
  venueArea?: number;
  style?: string;
  needs?: string;
  name?: string;
}

@Injectable({ providedIn: 'root' })
export class AiApiA {
  private readonly ai = inject(AiApi);

  /** Brief 3 + 6: shopping assistant chat. */
  shoppingAssistant(messages: AiChatTurn[]) {
    return this.ai.call<AiChatReply>('shopping-assistant', { messages });
  }

  /** Brief 4: compare offers from different companies. */
  compareOffers(request: OfferComparisonRequest) {
    return this.ai.call<OfferComparisonResult>('offer-comparison', request);
  }

  /** Brief 7: rent or buy? */
  rentalAdvice(request: { productId: string; quantity: number; daysPerUse: number; usesPerYear: number; years: number; transportPerUse?: number; storagePerYear?: number }) {
    return this.ai.call<RentalAdvice>('rental-advisor', request);
  }

  /** Brief 8: availability for a free-text request (form fields override what the AI reads). */
  checkAvailability(request: { request: string; item?: string; quantity?: number; startDate?: string; endDate?: string }) {
    return this.ai.call<AvailabilityAnswer>('availability-assistant', request);
  }

  /** Brief 14: customer support chat; customerId lets it read the customer's own records. */
  customerSupport(messages: AiChatTurn[], customerId: string | null) {
    return this.ai.call<AiChatReply>('customer-support', { messages, customerId: customerId ?? '' });
  }

  /** Brief 1, 5, 13, 16, 17, 20, 21: one planner tool per call. */
  plan<T>(tool: PlannerTool, event: PlannerEvent, extra: object = {}) {
    return this.ai.call<T>(`planner-${tool}`, { event, ...extra });
  }

  /** Brief 29: supplier scores; with companyId, one supplier in detail with AI advice. */
  supplierScore<T>(companyId?: string) {
    return this.ai.call<T>('supplier-score', companyId ? { companyId } : {});
  }

  /** Brief 2: room scanner (photo of the space plus the event). */
  roomScan<T>(body: object) {
    return this.ai.call<T>('room-scanner', body);
  }

  /** Brief 25, 27, 28, 30: event features for the signed-in customer. */
  events<T>(feature: 'event-dashboard' | 'multi-event' | 'notifications' | 'post-event-facts' | 'post-event-report' | 'team-plan', body: object) {
    return this.ai.call<T>(feature, body);
  }
}

export type PlannerTool = 'designer' | 'budget' | 'schedule' | 'feasibility' | 'layout' | 'risks' | 'sustainability';
