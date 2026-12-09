import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Company } from '../models/company';
import type { Review } from '../models/review';
import { AiApiA } from '../services/ai-api.a';
import { AiApiB } from '../services/ai-api.b';
import { AuthService } from '../services/auth';
import { CompaniesApi } from '../services/companies-api';
import { P6CompanyDataApi } from '../services/p6-company-data';
import { ReviewsApi } from '../services/reviews-api';
import { AdvancedSession } from './ai/b/advanced/advanced-session';
import { CompanyFinancialReports } from './company/company-financial-reports/company-financial-reports';
import { CompaniesListing } from './public/companies-listing/companies-listing';
import { CompanyProfile } from './public/company-profile/company-profile';
import { MyReviews } from './account/my-reviews/my-reviews';
import { CompanyMetrics } from './company/company-metrics';

const company: Company = {
  id: 'company-1', userId: 'firebase-user-1', name: 'Sample Events', type: 'Event Planning',
  logo: '', coverImage: '', description: 'A sample public company for isolated tests.', location: 'Amman',
  contactInfo: { email: 'sample@example.test', phone: '' }, status: 'visible', gallery: [],
};

const aiCompanyScore = {
  id: company.id, name: company.name, inCompanies: true, score: null, confidence: 'none' as const,
  parts: [], summary: 'No performance data is available.', strengths: [], improvements: [],
};

afterEach(() => {
  TestBed.resetTestingModule();
  vi.restoreAllMocks();
});

describe('P6 AI page integrations', () => {
  it('validates required event budget inputs before calling the planner', async () => {
    const plan = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: CompanyMetrics, useValue: { load: vi.fn().mockResolvedValue(null) } },
        { provide: AiApiA, useValue: { plan } },
        { provide: AiApiB, useValue: { pricingAdvisor: vi.fn() } },
        { provide: AdvancedSession, useValue: { companyId: vi.fn().mockResolvedValue('company-1') } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new CompanyFinancialReports()) as any;

    await page.runBudget();

    expect(page.budgetErrors().type).toBeTruthy();
    expect(page.budgetErrors().budget).toBeTruthy();
    expect(plan).not.toHaveBeenCalled();
  });

  it('sends a separate event budget to the existing budget planner and stores its response', async () => {
    const advice = { budget: 1200, allocation: [{ category: 'Venue', amount: 600, percent: 50, notes: 'Main hall' }], estimatedNeed: 1100, overBudget: false, savings: [], warnings: [], summary: 'Within budget.', cards: [] };
    const plan = vi.fn().mockReturnValue(of(advice));
    TestBed.configureTestingModule({
      providers: [
        { provide: CompanyMetrics, useValue: { load: vi.fn().mockResolvedValue(null) } },
        { provide: AiApiA, useValue: { plan } },
        { provide: AiApiB, useValue: { pricingAdvisor: vi.fn() } },
        { provide: AdvancedSession, useValue: { companyId: vi.fn().mockResolvedValue('company-1') } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new CompanyFinancialReports()) as any;
    page.budgetEvent.type = 'Conference';
    page.budgetEvent.guests = 80;
    page.budgetEvent.budget = 1200;
    page.budgetEvent.location = 'Amman';

    await page.runBudget();

    expect(plan).toHaveBeenCalledWith('budget', expect.objectContaining({ type: 'Conference', guests: 80, budget: 1200, location: 'Amman' }));
    expect(page.budgetAdvice()).toEqual(advice);
  });

  it('requests pricing advice with the current company id and keeps the result read-only', async () => {
    const pricing = { summary: 'Review suggested prices.', season: 'Spring', products: [] };
    const pricingAdvisor = vi.fn().mockReturnValue(of(pricing));
    TestBed.configureTestingModule({
      providers: [
        { provide: CompanyMetrics, useValue: { load: vi.fn().mockResolvedValue(null) } },
        { provide: AiApiA, useValue: { plan: vi.fn() } },
        { provide: AiApiB, useValue: { pricingAdvisor } },
        { provide: AdvancedSession, useValue: { companyId: vi.fn().mockResolvedValue(company.id) } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new CompanyFinancialReports()) as any;

    await page.runPricing();

    expect(pricingAdvisor).toHaveBeenCalledWith({ companyId: company.id });
    expect(page.pricingAdvice()).toEqual(pricing);
  });

  it('rejects sustainability input without an event type and passes event context only', async () => {
    const plan = vi.fn().mockReturnValue(of({ score: 70, summary: 'Reuse equipment.', actions: [], avoid: [], cards: [] }));
    TestBed.configureTestingModule({
      providers: [
        { provide: CompaniesApi, useValue: { getCompanies: vi.fn().mockReturnValue(of([])) } },
        { provide: P6CompanyDataApi, useValue: { getProducts: () => of([]), getServices: () => of([]), getReviews: () => of([]), getVenues: () => of([]), getCatering: () => of([]) } },
        { provide: AiApiA, useValue: { plan } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new CompaniesListing()) as any;

    await page.runSustainability();
    expect(page.sustainabilityErrors().type).toBeTruthy();
    expect(plan).not.toHaveBeenCalled();

    page.sustainabilityEvent.type = 'Conference';
    page.sustainabilityEvent.guests = 75;
    page.sustainabilityEvent.location = 'Amman';
    await page.runSustainability();
    expect(plan).toHaveBeenCalledWith('sustainability', expect.objectContaining({ type: 'Conference', guests: 75, location: 'Amman' }));
    expect(plan.mock.calls[0][1]).not.toHaveProperty('companyId');
  });

  it('loads supplier analysis using the exact public company id and accepts no-data results', async () => {
    const supplierScore = vi.fn().mockReturnValue(of({ suppliers: [], selected: aiCompanyScore }));
    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: company.id })) } },
        { provide: CompaniesApi, useValue: { getCompanyById: vi.fn().mockReturnValue(of(company)) } },
        { provide: P6CompanyDataApi, useValue: { getProducts: () => of([]), getServices: () => of([]), getPackages: () => of([]), getReviews: () => of([]), getVenues: () => of([]), getCatering: () => of([]) } },
        { provide: AiApiA, useValue: { supplierScore } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new CompanyProfile()) as any;
    await Promise.resolve();
    await Promise.resolve();

    expect(supplierScore).toHaveBeenCalledWith(company.id);
    expect(page.supplierScore()?.score).toBeNull();
  });

  it('links company reviews to supplier analysis only after an exact visible-company lookup', async () => {
    const review: Review = { id: 'review-1', customerId: 'firebase-user-1', targetId: company.id, targetType: 'company', rating: 5, review: 'Helpful team.' };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { ready: vi.fn().mockResolvedValue({ uid: review.customerId }) } },
        { provide: ReviewsApi, useValue: { list: vi.fn().mockReturnValue(of([review])) } },
        { provide: CompaniesApi, useValue: { getCompanyById: vi.fn().mockReturnValue(of(company)) } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new MyReviews()) as any;
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(page.targetLink(review)).toEqual(['/companies', company.id]);
  });
});
