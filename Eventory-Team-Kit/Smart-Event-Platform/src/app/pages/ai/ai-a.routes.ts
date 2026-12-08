// Agent A's AI pages. Agent B: don't edit (use ai-b.routes.ts).
// Public routes sit under PublicLayout, company routes under /company, admin routes under /admin.
import { PLANNER_TOOLS } from './a/event-planner/planner-tools';
import { EVENT_PAGES } from './a/events/events-nav';
import type { AiRoute } from './ai-route-info';


const EVENT_COMPONENTS: Record<string, AiRoute['loadComponent']> = {
  'ai/events': () => import('./a/events/event-dashboard').then((m) => m.EventDashboardPage),
  'ai/events/all': () => import('./a/events/event-overview').then((m) => m.EventOverviewPage),
  'ai/events/alerts': () => import('./a/events/event-alerts').then((m) => m.EventAlertsPage),
  'ai/events/team': () => import('./a/events/event-team').then((m) => m.EventTeamPage),
  'ai/events/report': () => import('./a/events/event-report').then((m) => m.EventReportPage),
};

export const aiAPublicRoutes: AiRoute[] = [
  {
    path: 'ai',
    title: 'AI tools · Eventory',
    data: { ai: { brief: [], title: 'AI tools', summary: 'Every AI and advanced feature in one place.', audience: 'customer' } },
    loadComponent: () => import('./ai-hub/ai-hub').then((m) => m.AiHub),
  },
  {
    path: 'ai/shopping-assistant',
    title: 'AI Shopping Assistant · Eventory',
    data: {
      ai: {
        brief: [3, 6],
        title: 'Shopping assistant',
        summary: 'Describe your event or what you need; get real equipment with prices, availability and rent or buy buttons.',
        audience: 'customer',
      },
    },
    loadComponent: () => import('./a/shopping-assistant/shopping-assistant').then((m) => m.ShoppingAssistantPage),
  },
  {
    path: 'ai/compare',
    title: 'AI Offer Comparison · Eventory',
    data: { ai: { brief: [4], title: 'Compare offers', summary: 'Compare the same item across companies on price, stock for your dates, rating and terms.', audience: 'customer' } },
    loadComponent: () => import('./a/offer-comparison/offer-comparison').then((m) => m.OfferComparisonPage),
  },
  {
    path: 'ai/rent-or-buy',
    title: 'AI Rental Advisor · Eventory',
    data: { ai: { brief: [7], title: 'Rent or buy?', summary: 'The real cost of renting against buying for how often you use it.', audience: 'customer' } },
    loadComponent: () => import('./a/rental-advisor/rental-advisor').then((m) => m.RentalAdvisorPage),
  },
  {
    path: 'ai/availability',
    title: 'AI Availability Assistant · Eventory',
    data: { ai: { brief: [8], title: 'Is it available?', summary: 'Ask in your own words; get stock for every day and a split across companies if needed.', audience: 'customer' } },
    loadComponent: () => import('./a/availability-assistant/availability-assistant').then((m) => m.AvailabilityAssistantPage),
  },
  {
    path: 'ai/support',
    title: 'AI Customer Support · Eventory',
    data: { ai: { brief: [14], title: 'Customer support', summary: 'Answers about orders, rentals, bookings, delivery and cancellation, using your own records.', audience: 'customer' } },
    loadComponent: () => import('./a/customer-support/customer-support').then((m) => m.CustomerSupportPage),
  },
  {
    path: 'ai/language-currency',
    title: 'Language and currency · Eventory',
    data: { ai: { brief: [31], title: 'Language and currency', summary: 'Choose your language and see prices in JOD, USD, EUR, SAR or AED (fixed rates).', audience: 'customer' } },
    loadComponent: () => import('./a/locale/locale-page').then((m) => m.LocalePage),
  },
  {
    path: 'ai/room-scanner',
    title: 'AI Room Scanner · Eventory',
    data: { ai: { brief: [2], title: 'Room scanner', summary: 'Upload a photo of your space; get its size, capacity per seating style and the equipment to rent.', audience: 'customer' } },
    loadComponent: () => import('./a/room-scanner/room-scanner').then((m) => m.RoomScannerPage),
  },
  {
    path: 'ai/suppliers',
    title: 'AI Supplier Scores · Eventory',
    data: { ai: { brief: [29], title: 'Supplier scores', summary: 'How reliable each supplier is, from real rentals, bookings, reviews and listings.', audience: 'customer' } },
    loadComponent: () => import('./a/supplier-score/supplier-score').then((m) => m.SupplierScorePage),
  },
  { path: 'ai/plan', pathMatch: 'full', redirectTo: 'ai/plan/design', data: { ai: { brief: [], title: '', summary: '', audience: 'customer' } } },
  ...PLANNER_TOOLS.map(
    (t): AiRoute => ({
      path: `ai/plan/${t.path}`,
      title: `AI ${t.title} · Eventory`,
      data: { tool: t.tool, ai: { brief: [t.brief], title: t.title, summary: t.summary, audience: 'customer' } },
      loadComponent: () => import('./a/event-planner/event-planner').then((m) => m.EventPlannerPage),
    }),
  ),
  // Brief 25, 26, 27, 28, 30: the signed-in customer's events.
  ...EVENT_PAGES.map(
    (p): AiRoute => ({
      path: p.path,
      title: `${p.title} · Eventory`,
      data: { ai: { brief: [p.brief], title: p.title, summary: p.summary, audience: 'customer' } },
      loadComponent: EVENT_COMPONENTS[p.path],
    }),
  ),
];

export const aiACompanyRoutes: AiRoute[] = [];

export const aiAAdminRoutes: AiRoute[] = [];
