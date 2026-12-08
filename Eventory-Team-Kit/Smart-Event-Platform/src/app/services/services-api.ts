import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { Service } from '../models/service';
import { CatalogResource, demoCompanyId } from './catalog-resource';

// Demo photo (conference-planning): https://www.pexels.com/photo/38786013/
// Demo photo (event-photography): https://www.pexels.com/photo/18999581/
const examples = [
  {
    id: 'demo-planning',
    categoryId: 'Event planning',
    name: 'Conference planning',
    description:
      'Coordinate your venue, suppliers, and run of show with a dedicated event planner.',
    price: 250,
    location: 'Amman',
    images: ['/images/catalog-demo/conference-planning.jpg'],
  },
  {
    id: 'demo-photography',
    categoryId: 'Photography',
    name: 'Event photography',
    description: 'Candid and key moments captured throughout your event.',
    price: 140,
    location: 'Amman',
    images: ['/images/catalog-demo/event-photography.jpg'],
  },
];

@Injectable({ providedIn: 'root' })
export class ServicesApi extends CatalogResource<Service> {
  constructor() {
    super(
      inject(HttpClient),
      environment.api.services,
      'services',
      examples.map((record) => ({
        ...record,
        companyId: demoCompanyId,
        availableDates: ['2027-01-15', '2027-02-12', '2027-03-19'],
      })),
    );
  }
}
