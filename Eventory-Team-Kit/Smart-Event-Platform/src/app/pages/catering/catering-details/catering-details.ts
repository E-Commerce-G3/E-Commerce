import { Component } from '@angular/core';
import { ProviderCatalog } from '../../services/catalog/catalog';

@Component({
  selector: 'app-catering-details',
  imports: [ProviderCatalog],
  templateUrl: './catering-details.html',
})
export class CateringDetails {}
