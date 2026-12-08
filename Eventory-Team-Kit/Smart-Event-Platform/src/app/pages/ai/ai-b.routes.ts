// Agent B's AI and advanced pages. Agent A: don't edit (use ai-a.routes.ts).
// Public routes sit under PublicLayout, company routes under /company, admin routes under /admin.
// Give every route `data: { ai: {...} }` so the AI hub (/ai) lists it. Put pages in ./b/.
import type { AiRoute } from './ai-route-info';

export const aiBPublicRoutes: AiRoute[] = [];

export const aiBCompanyRoutes: AiRoute[] = [];

export const aiBAdminRoutes: AiRoute[] = [];
