import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { Catering } from '../models/catering';
import { CatalogResource, demoCompanyId } from './catalog-resource';

// Demo photo (buffet): https://www.pexels.com/photo/35783751/
// Demo photo (coffee-break): https://www.pexels.com/photo/37826453/
const examples = [
  {
    id: 'demo-buffet',
    name: 'Jordanian buffet',
    menu: ['Seasonal salads', 'Mixed grill', 'Rice and vegetables', 'Dessert'],
    pricePerPerson: 14,
    minimumOrder: 25,
    images: ['/images/catalog-demo/buffet.jpg'],
  },
  {
    id: 'demo-coffee',
    name: 'Conference coffee break',
    menu: ['Arabic coffee', 'Tea', 'Mini pastries', 'Fruit'],
    pricePerPerson: 6,
    minimumOrder: 15,
    images: ['/images/catalog-demo/coffee-break.jpg'],
  },
];

@Injectable({ providedIn: 'root' })
export class CateringApi extends CatalogResource<Catering> {
  constructor() {
    super(
      inject(HttpClient),
      environment.api.venuesCatering,
      'catering',
      examples.map((record) => ({
        ...record,
        companyId: demoCompanyId,
        availableDates: ['2027-01-15', '2027-02-12', '2027-03-19'],
      })),
    );
  }
}
