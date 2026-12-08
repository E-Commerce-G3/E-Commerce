// Agent A's AI pages. Agent B: don't edit (use ai-b.routes.ts).
// Public routes sit under PublicLayout, company routes under /company, admin routes under /admin.
import { PLANNER_TOOLS } from './a/event-planner/planner-tools';
import type { AiRoute } from './ai-route-info';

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
  { path: 'ai/plan', pathMatch: 'full', redirectTo: 'ai/plan/design', data: { ai: { brief: [], title: '', summary: '', audience: 'customer' } } },
  ...PLANNER_TOOLS.map(
    (t): AiRoute => ({
      path: `ai/plan/${t.path}`,
      title: `AI ${t.title} · Eventory`,
      data: { tool: t.tool, ai: { brief: [t.brief], title: t.title, summary: t.summary, audience: 'customer' } },
      loadComponent: () => import('./a/event-planner/event-planner').then((m) => m.EventPlannerPage),
    }),
  ),
];

export const aiACompanyRoutes: AiRoute[] = [];

export const aiAAdminRoutes: AiRoute[] = [];
