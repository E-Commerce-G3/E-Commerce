import { Component } from '@angular/core';
import { ProviderCatalog } from '../../services/catalog/catalog';

@Component({
  selector: 'app-catering-listing',
  imports: [ProviderCatalog],
  templateUrl: './catering-listing.html',
})
export class CateringListing {}
