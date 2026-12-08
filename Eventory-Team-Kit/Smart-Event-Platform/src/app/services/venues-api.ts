import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { Venue } from '../models/venue';
import { CatalogResource, demoCompanyId } from './catalog-resource';

// Demo photo (garden-hall): https://www.pexels.com/photo/31107309/
// Demo photo (workshop-studio): https://www.pexels.com/photo/17739893/
const examples = [
  {
    id: 'demo-hall',
    name: 'The Garden Hall',
    location: 'Amman',
    capacity: 120,
    price: 420,
    amenities: ['Accessible entrance', 'Parking', 'Wi-Fi'],
    terms: 'Confirm the guest count before booking.',
    description: 'A flexible venue for receptions, meetings, and private events.',
    eventTypes: ['Reception', 'Meeting'],
    images: ['/images/catalog-demo/garden-hall.jpg'],
  },
  {
    id: 'demo-studio',
    name: 'The Workshop Studio',
    location: 'Irbid',
    capacity: 35,
    price: 120,
    amenities: ['Projector', 'Wi-Fi'],
    terms: 'Setup time is included in the rental period.',
    eventTypes: ['Workshop'],
    images: ['/images/catalog-demo/workshop-studio.jpg'],
  },
];

@Injectable({ providedIn: 'root' })
export class VenuesApi extends CatalogResource<Venue> {
  constructor() {
    super(
      inject(HttpClient),
      environment.api.venuesCatering,
      'venues',
      examples.map((record) => ({
        ...record,
        companyId: demoCompanyId,
        availableDates: ['2027-01-15', '2027-02-12', '2027-03-19'],
      })),
    );
  }
}
