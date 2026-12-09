import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { Package } from '../models/package';
import { CatalogResource, demoCompanyId } from './catalog-resource';

const examples = [
  {
    id: 'demo-package',
    name: 'Conference essentials',
    description: 'A bundled option for a small conference.',
    price: 360,
    items: ['Planning consultation', 'Photography', 'Coffee break'],
  },
];

@Injectable({ providedIn: 'root' })
export class PackagesApi extends CatalogResource<Package> {
  constructor() {
    super(
      inject(HttpClient),
      environment.api.services,
      'packages',
      examples.map((record) => ({
        ...record,
        companyId: demoCompanyId,
      })),
    );
  }
}
