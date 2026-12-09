import { Component } from '@angular/core';
import { ProviderCatalog } from '../../services/catalog/catalog';

@Component({
  selector: 'app-venue-details',
  imports: [ProviderCatalog],
  templateUrl: './venue-details.html',
})
export class VenueDetails {}
