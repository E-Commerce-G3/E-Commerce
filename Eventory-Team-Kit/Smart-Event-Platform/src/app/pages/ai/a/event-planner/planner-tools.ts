// The seven planner tools (brief 1, 5, 13, 16, 17, 20, 21); one route each. Agent A.
import type { PlannerTool } from '../../../../services/ai-api.a';

export const PLANNER_TOOLS: { tool: PlannerTool; path: string; brief: number; title: string; summary: string }[] = [
  { tool: 'designer', path: 'design', brief: 1, title: 'Event designer', summary: 'A layout for tables, chairs, stage, screens, lighting, sound and decor, with the real equipment to build it.' },
  { tool: 'budget', path: 'budget', brief: 5, title: 'Budget planner', summary: 'Split your budget across venue, equipment, food, decor and services, with cheaper options and over-budget alerts.' },
  { tool: 'schedule', path: 'schedule', brief: 13, title: 'Schedule generator', summary: 'A timetable from your start and end times, sessions, speakers and breaks. Edit it and save it to your event.' },
  { tool: 'feasibility', path: 'feasibility', brief: 16, title: 'Feasibility check', summary: 'Checks your plan against real stock, venues and prices, and lists challenges and gaps before you book.' },
  { tool: 'layout', path: 'layout', brief: 17, title: 'Venue layout optimizer', summary: 'A to-scale floor plan for your room with seating style, capacity, safety and accessibility.' },
  { tool: 'risks', path: 'risks', brief: 20, title: 'Risk and contingency plan', summary: 'What could go wrong (suppliers, equipment, delivery, weather, schedule) and the backup for each.' },
  { tool: 'sustainability', path: 'sustainability', brief: 21, title: 'Sustainability advisor', summary: 'Greener choices: reusable rentals, efficient equipment, less waste, and what they cost or save.' },
];
