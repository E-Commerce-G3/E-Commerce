import { Component } from '@angular/core';
import { ProviderCatalog } from '../catalog/catalog';

@Component({
  selector: 'app-service-details',
  imports: [ProviderCatalog],
  templateUrl: './service-details.html',
})
export class ServiceDetails {}
