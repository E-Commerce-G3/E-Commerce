import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { companyTestParams } from '../../services/company-development-identity';
import { PAGE_DIRECTORY } from '../dev-page-directory/page-directory';

// Wraps the company / service provider dashboard (pages 41–50).
// The sidebar is temporary development navigation.
@Component({
  selector: 'app-company-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './company-layout.html',
  styleUrl: '../dashboard-layout.css',
})
export class CompanyLayout {
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  protected readonly companyParams = computed(() => companyTestParams(this.query().get('inventoryTestCompany') ?? ''));
  protected readonly pages = PAGE_DIRECTORY.find((section) => section.id === 'company')?.pages ?? [];
}
