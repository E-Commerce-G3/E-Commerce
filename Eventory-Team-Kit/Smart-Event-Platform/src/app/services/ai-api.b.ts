// Agent B's AI feature calls (brief 2, 9–12, 15, 18, 19, 22–24, 29, 31). Agent A: don't edit.
import { Injectable, inject } from '@angular/core';
import { AiApi } from './ai-api';

export interface RfqDraft {
  title: string;
  items: { label: string; quantity: number; notes: string }[];
}

export interface BidSuggestion {
  lines: { label: string; quantity: number; unitPrice: number; productId: string | null; note: string }[];
  terms: string;
}

@Injectable({ providedIn: 'root' })
export class AiApiB {
  private readonly ai = inject(AiApi);

  /** 22: event description → RFQ items. */
  rfqDraft(body: { description: string; eventType?: string; attendees?: number | null }) {
    return this.ai.call<RfqDraft>('rfq-draft', body);
  }

  /** 22: drafts a supplier's bid from its own catalog prices. */
  rfqSuggestBid(body: { companyId: string; days: number; budget?: number; items: { label: string; quantity: number }[] }) {
    return this.ai.call<BidSuggestion>('rfq-suggest-bid', body);
  }

  /** 18: extracts terms and hidden costs from quotes/contracts and compares them. */
  quoteAnalyzer(body: { offers: QuoteDocument[]; context?: string }) {
    return this.ai.call<QuoteAnalysis>('quote-analyzer', body);
  }

  /** 11: suggests a condition rating from a photo. */
  conditionCheck(body: { image: string; productName?: string }) {
    return this.ai.call<ConditionAnalysis>('condition-check', body);
  }
}

// ---- 18 · Contract & Quote Analyzer ----

export interface OfferAnalysis {
  name: string;
  documentType: string;
  total: number | null;
  items: { label: string; quantity: number | null; price: number | null }[];
  deposit: number | null;
  deliveryFee: number | null;
  validUntil: string | null;
  paymentTerms: string;
  cancellationPolicy: string;
  hiddenCosts: string[];
  keyTerms: string[];
  risks: string[];
  missing: string[];
}

export interface QuoteAnalysis {
  offers: OfferAnalysis[];
  recommended: string | null;
  reasons: string[];
  summary: string;
}

export interface QuoteDocument {
  name: string;
  text?: string;
  image?: string;
}

// ---- 11 · Equipment Condition Checker ----

export interface ConditionAnalysis {
  isEquipment: boolean;
  itemType: string;
  rating: 'new' | 'good' | 'fair' | 'worn' | 'damaged';
  confidence: 'low' | 'medium' | 'high';
  findings: { issue: string; location: string; severity: 'minor' | 'moderate' | 'severe' }[];
  summary: string;
  photoQuality: string;
  rentalAdvice: string;
}
