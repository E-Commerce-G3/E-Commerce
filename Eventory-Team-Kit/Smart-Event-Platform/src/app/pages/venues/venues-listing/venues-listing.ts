import { Component } from '@angular/core';
import { ProviderCatalog } from '../../services/catalog/catalog';

@Component({
  selector: 'app-venues-listing',
  imports: [ProviderCatalog],
  templateUrl: './venues-listing.html',
})
export class VenuesListing {}
