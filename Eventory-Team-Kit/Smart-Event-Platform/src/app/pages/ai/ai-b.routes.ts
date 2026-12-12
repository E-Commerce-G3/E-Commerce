// Agent B's AI and advanced pages. Agent A: don't edit (use ai-a.routes.ts).
// Public routes sit under PublicLayout, company routes under /company, admin routes under /admin.
// Give every route `data: { ai: {...} }` so the AI hub (/ai) lists it. Put pages in ./b/.
import { customerGuard } from '../../guards/account-access';
import type { AiRoute } from './ai-route-info';

export const aiBPublicRoutes: AiRoute[] = [
  {
    path: 'rfqs',
    title: 'Quote requests · Eventory',
    canActivate: [customerGuard],
    data: {
      ai: {
        brief: [22],
        title: 'Request quotes (RFQ)',
        summary: 'Send one request to several suppliers, compare their offers, negotiate and accept the best one.',
        audience: 'customer',
      },
    },
    loadComponent: () => import('./b/rfq/rfq-list').then((m) => m.RfqListPage),
  },
  {
    path: 'rfqs/new',
    title: 'New quote request · Eventory',
    canActivate: [customerGuard],
    data: {
      ai: {
        brief: [],
        title: 'New quote request',
        summary: 'Describe your event; AI drafts the item list for suppliers to quote on.',
        audience: 'customer',
      },
    },
    loadComponent: () => import('./b/rfq/rfq-new').then((m) => m.RfqNewPage),
  },
  {
    path: 'rfqs/:id',
    title: 'Quote request · Eventory',
    canActivate: [customerGuard],
    data: { ai: { brief: [22, 18], title: 'Quote request', summary: 'Compare offers side by side.', audience: 'customer' } },
    loadComponent: () => import('./b/rfq/rfq-detail').then((m) => m.RfqDetailPage),
  },
  {
    path: 'contracts',
    title: 'My contracts · Eventory',
    canActivate: [customerGuard],
    data: {
      role: 'customer',
      ai: {
        brief: [24],
        title: 'My rental contracts',
        summary: 'Review and e-sign rental agreements, pay the deposit and see the condition reports.',
        audience: 'customer',
      },
    },
    loadComponent: () => import('./b/contracts/contracts-list').then((m) => m.ContractsListPage),
  },
  {
    path: 'contracts/:id',
    title: 'Contract · Eventory',
    canActivate: [customerGuard],
    data: { role: 'customer', ai: { brief: [24], title: 'Contract', summary: 'One rental contract.', audience: 'customer' } },
    loadComponent: () => import('./b/contracts/contract-detail').then((m) => m.ContractDetailPage),
  },
  {
    path: 'ai/quote-analyzer',
    title: 'AI Contract & Quote Analyzer · Eventory',
    data: {
      ai: {
        brief: [18],
        title: 'Contract & quote analyzer',
        summary: 'Paste or photograph quotes and contracts; AI extracts the terms, flags hidden costs and compares offers.',
        audience: 'customer',
      },
    },
    loadComponent: () => import('./b/quotes/quote-analyzer').then((m) => m.QuoteAnalyzerPage),
  },
  {
    path: 'ai/visual-search',
    title: 'AI Visual Product Search · Eventory',
    data: {
      ai: {
        brief: [15],
        title: 'Search by photo',
        summary: 'Upload a photo of an item you saw elsewhere; find similar products to rent or buy.',
        audience: 'customer',
      },
    },
    loadComponent: () => import('./b/visual-search/visual-search').then((m) => m.VisualSearchPage),
  },
];

export const aiBCompanyRoutes: AiRoute[] = [
  {
    path: 'ai/image-enhancer',
    title: 'AI Image Enhancer · Eventory',
    data: {
      ai: {
        brief: [10],
        title: 'Product image enhancer',
        summary: 'AI picks the fixes for a product photo: lighting, sharpness, white background and crop. Runs in your browser.',
        audience: 'company',
      },
    },
    loadComponent: () => import('./b/enhancer/image-enhancer').then((m) => m.ImageEnhancerPage),
  },
  {
    path: 'equipment',
    title: 'Equipment tracking · Eventory',
    data: {
      ai: {
        brief: [23],
        title: 'Equipment tracking (QR)',
        summary: 'Tag every item with a QR code; track location, condition and rental status; record handover, return and maintenance.',
        audience: 'company',
      },
    },
    loadComponent: () => import('./b/equipment/equipment-tracking').then((m) => m.EquipmentTrackingPage),
  },
  {
    path: 'rfqs',
    title: 'Quote requests · Eventory',
    data: {
      ai: {
        brief: [22],
        title: 'Quote requests (RFQ bidding)',
        summary: "Bid on customers' quote requests, with AI pricing from your catalog, and negotiate.",
        audience: 'company',
      },
    },
    loadComponent: () => import('./b/rfq/company-rfqs').then((m) => m.CompanyRfqsPage),
  },
  {
    path: 'contracts',
    title: 'Rental contracts · Eventory',
    data: {
      role: 'company',
      ai: {
        brief: [24],
        title: 'Digital contracts & deposits',
        summary: 'Draft rental contracts, e-sign them, hold deposits and record condition at delivery and return.',
        audience: 'company',
      },
    },
    loadComponent: () => import('./b/contracts/contracts-list').then((m) => m.ContractsListPage),
  },
  {
    path: 'contracts/:id',
    title: 'Contract · Eventory',
    data: { role: 'company', ai: { brief: [24], title: 'Contract', summary: 'One rental contract.', audience: 'company' } },
    loadComponent: () => import('./b/contracts/contract-detail').then((m) => m.ContractDetailPage),
  },
  {
    path: 'ai/seller-assistant',
    title: 'AI Seller Assistant · Eventory',
    data: {
      ai: {
        brief: [9],
        title: 'Seller assistant',
        summary: 'Upload a product photo; AI drafts the name, description, category, specs and a starting price for you to review and publish.',
        audience: 'company',
      },
    },
    loadComponent: () => import('./b/seller/seller-assistant').then((m) => m.SellerAssistantPage),
  },
  {
    path: 'ai/condition-check',
    title: 'AI Condition Checker · Eventory',
    data: {
      ai: {
        brief: [11],
        title: 'Equipment condition checker',
        summary: 'Upload a product photo; AI spots scratches, damage and wear and suggests a condition rating.',
        audience: 'company',
      },
    },
    loadComponent: () => import('./b/condition/condition-page').then((m) => m.ConditionPage),
  },
  {
    path: 'ai/pricing-advisor',
    title: 'AI Pricing Advisor · Eventory',
    data: {
      ai: {
        brief: [19],
        title: 'Dynamic pricing advisor',
        summary: 'AI reads demand, stock use, competitor prices and the season, and suggests rental and sale prices for each of your products.',
        audience: 'company',
      },
    },
    loadComponent: () => import('./b/pricing/pricing-advisor').then((m) => m.PricingAdvisorPage),
  },
];

// Service providers (/provider, integration 2026-12-09): packages are built from services.
export const aiBProviderRoutes: AiRoute[] = [
  {
    // Customers can invite service providers to a quote request (rfq-new), so they get the same
    // inbox as companies. `area` hides the company-only links on the page.
    path: 'rfqs',
    title: 'Quote requests · Eventory',
    data: {
      area: 'provider',
      ai: {
        brief: [22],
        title: 'Quote requests (RFQ bidding)',
        summary: "Bid on customers' quote requests, with AI pricing from your services, and negotiate.",
        audience: 'company',
      },
    },
    loadComponent: () => import('./b/rfq/company-rfqs').then((m) => m.CompanyRfqsPage),
  },
  {
    path: 'ai/package-builder',
    title: 'AI Package Builder · Eventory',
    data: {
      ai: {
        brief: [12],
        title: 'Package builder',
        summary: 'Give the event type and guest count; AI builds a package from your own products and services with a starting price to edit and publish.',
        audience: 'company',
      },
    },
    loadComponent: () => import('./b/packages/package-builder').then((m) => m.PackageBuilderPage),
  },
];

export const aiBAdminRoutes: AiRoute[] = [];
