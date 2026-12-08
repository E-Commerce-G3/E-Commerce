// Agent A's AI pages. Agent B: don't edit (use ai-b.routes.ts).
// Public routes sit under PublicLayout, company routes under /company, admin routes under /admin.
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
];

export const aiACompanyRoutes: AiRoute[] = [];

export const aiAAdminRoutes: AiRoute[] = [];
