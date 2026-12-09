import type { Company } from '../models/company';

/** Fictional local fixtures. These are not records from the team's MockAPI. */
export const MOCK_COMPANIES: Company[] = [
  {
    id: 'company-001',
    userId: 'firebase-demo-001',
    name: 'Cedar & Sage Events',
    type: 'Event Planning',
    logo: '',
    coverImage: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1600&q=85',
    description: 'Thoughtful wedding and celebration planning, shaped around the people and moments that matter.',
    location: 'Amman, Jordan',
    contactInfo: { email: 'hello@cedarandsage.example', phone: '+962 6 555 0184' },
    status: 'visible',
    gallery: [
      'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1507504031003-b417219a0fde?auto=format&fit=crop&w=900&q=80',
    ],
  },
  {
    id: 'company-002',
    userId: 'firebase-demo-002',
    name: 'Olive Grove Studio',
    type: 'Decor & Styling',
    logo: '',
    coverImage: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1600&q=85',
    description: 'Warm, modern event styling with locally inspired details for gatherings of every size.',
    location: 'Fuheis, Jordan',
    contactInfo: { email: 'studio@olivegrove.example', phone: '+962 79 555 0142' },
    status: 'visible',
    gallery: [
      'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=900&q=80',
    ],
  },
  {
    id: 'company-003',
    userId: 'firebase-demo-003',
    name: 'Juniper Table Co.',
    type: 'Catering',
    logo: '',
    coverImage: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1600&q=85',
    description: 'Seasonal menus and attentive service for private dinners, weddings and team celebrations.',
    location: 'Amman, Jordan',
    contactInfo: { email: 'events@junipertable.example', phone: '+962 78 555 0196' },
    status: 'hidden',
    gallery: ['https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=80'],
  },
];
