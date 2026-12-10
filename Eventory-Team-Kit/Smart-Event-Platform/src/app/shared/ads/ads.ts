import { IconName } from '../ui';

/**
 * Site ads: the campaigns in the home page banner and the messages in the announcement bar.
 * Edit this file to change what the ads say, where they link, or which photo they use.
 * Keep every claim true for how Eventory works today (no discount codes checkout can't honour).
 */

export interface Campaign {
  id: string;
  /** Short label above the title, e.g. the season. */
  tag: string;
  icon: IconName;
  title: string;
  text: string;
  cta: string;
  link: string;
  query?: Record<string, string>;
  /** Photo under public/, e.g. /images/venue.jpg. */
  image: string;
}

export interface Announcement {
  id: string;
  text: string;
  linkLabel?: string;
  link?: string;
}

export const CAMPAIGNS: Campaign[] = [
  {
    id: 'wedding-season',
    tag: 'Wedding season',
    icon: 'ring',
    title: 'Halls and gardens for the big day',
    text: 'Compare venues across Jordan, check the date and book it in one place.',
    cta: 'Find a venue',
    link: '/venues',
    image: '/images/venue.jpg',
  },
  {
    id: 'rent-equipment',
    tag: 'Rent, don’t buy',
    icon: 'tent',
    title: 'Party equipment for exactly your event days',
    text: 'Chairs, tents, lighting and sound, with delivery already in the price.',
    cta: 'Rent equipment',
    link: '/products',
    image: '/images/balloons.jpg',
  },
  {
    id: 'catering',
    tag: 'Food and catering',
    icon: 'cake',
    title: 'Menus for every guest list',
    text: 'From coffee breaks to full buffets, booked with the rest of your event.',
    cta: 'See catering',
    link: '/catering',
    image: '/images/catering.jpg',
  },
  {
    id: 'ai-planner',
    tag: 'New on Eventory',
    icon: 'sparkles',
    title: 'Plan your whole event in minutes',
    text: 'Tell the AI planner about your event and get a plan, a budget and a shopping list.',
    cta: 'Try the AI planner',
    link: '/ai/plan',
    image: '/images/conference.jpg',
  },
];

/** Bump this when the messages change, so people who closed the bar see the new ones. */
export const ANNOUNCEMENTS_VERSION = '2026-12-10';

export const ANNOUNCEMENTS: Announcement[] = [
  { id: 'delivery', text: 'Delivery is included in every price you see.' },
  { id: 'rent', text: 'Rent equipment for exactly your event days.', linkLabel: 'Browse equipment', link: '/products' },
  { id: 'ai', text: 'New: plan your whole event with the AI planner.', linkLabel: 'Try it', link: '/ai/plan' },
];
