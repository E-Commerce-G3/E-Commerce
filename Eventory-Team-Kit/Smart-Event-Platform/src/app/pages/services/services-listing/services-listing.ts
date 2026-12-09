import { Component } from '@angular/core';
import { ProviderCatalog } from '../catalog/catalog';

@Component({
  selector: 'app-services-listing',
  imports: [ProviderCatalog],
  templateUrl: './services-listing.html',
})
export class ServicesListing {}
