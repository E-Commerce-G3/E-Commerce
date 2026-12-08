// Agent B's AI feature calls (brief 2, 9–12, 15, 18, 19, 22–24, 29, 31). Agent A: don't edit.
import { Injectable, inject } from '@angular/core';
import { AiApi, type AiCard } from './ai-api';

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

  /** 9: drafts a product listing from a photo. */
  sellerAssistant(body: { image: string; notes?: string }) {
    return this.ai.call<SellerDraft>('seller-assistant', body);
  }

  /** 10: the vision model picks the in-browser edits for a product photo. */
  imageAdvice(body: { image: string }) {
    return this.ai.call<ImageAdvice>('image-advice', body);
  }

  /** 15: finds catalog products similar to the item in a photo. */
  visualSearch(body: { image: string; offerType?: 'sale' | 'rent' }) {
    return this.ai.call<VisualSearchResult>('visual-search', body);
  }

  /** 12: suggests a package from the company's own catalog. */
  packageBuilder(body: { companyId: string; eventType: string; attendees: number; days?: number; budget?: number; notes?: string }) {
    return this.ai.call<PackageSuggestion>('package-builder', body);
  }

  /** 19: price advice for each of the company's products, from demand, stock, competitors and season. */
  pricingAdvisor(body: { companyId: string }) {
    return this.ai.call<PricingAdvice>('pricing-advisor', body);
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

// ---- 9 · Seller Assistant ----

export interface SellerDraft {
  name: string;
  description: string;
  category: string;
  categoryId: string;
  keywords: string[];
  specifications: Record<string, string>;
  offerType: 'sale' | 'rent' | 'both';
  condition: 'new' | 'used';
  pricing: {
    salePrice: number;
    dailyRentalPrice: number;
    weeklyRentalPrice: number;
    basis: string;
    similar: { id: string; name: string; company: string; salePrice: number; dailyRentalPrice: number }[];
  };
}

// ---- 10 · Product Image Enhancer ----

export interface ImageAdvice {
  quality: 'poor' | 'fair' | 'good';
  issues: string[];
  tips: string[];
  edits: { autoLevels: boolean; brightness: number; sharpen: number; whiteBackground: boolean; crop: boolean };
}

// ---- 15 · Visual Product Search ----

export interface VisualSearchResult {
  itemType: string;
  description: string;
  attributes: string[];
  queries: string[];
  cards: AiCard[];
}

// ---- 12 · Package Builder ----

export interface PackageLine {
  kind: 'product' | 'service' | 'custom';
  id: string | null;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  note: string;
}

export interface PackageSuggestion {
  name: string;
  description: string;
  items: PackageLine[];
  gaps: string[];
  subtotal: number;
  discountPct: number;
  suggestedPrice: number;
  overBudget: boolean;
}

// ---- 19 · Dynamic Pricing Advisor ----

export interface ProductPriceAdvice {
  id: string;
  name: string;
  offerType: 'sale' | 'rent' | 'both';
  stock: number;
  salePrice: number;
  dailyRentalPrice: number;
  weeklyRentalPrice: number;
  rentalRequests180d: number;
  rejectedOrCancelled: number;
  pending: number;
  upcomingConfirmed: number;
  avgRentalDays: number | null;
  /** Percent of stock-days booked over the 180-day window, e.g. 0.4 means 0.4%. */
  utilisationPct: number;
  unitsSold90d: number;
  competitors: number;
  competitorAvgDaily: number | null;
  competitorAvgSale: number | null;
  suggestedDaily: number | null;
  suggestedWeekly: number | null;
  suggestedSale: number | null;
  longRentalDiscountPct: number;
  confidence: 'low' | 'medium' | 'high';
  reasons: string[];
}

export interface PricingAdvice {
  summary: string;
  season: string;
  products: ProductPriceAdvice[];
}
