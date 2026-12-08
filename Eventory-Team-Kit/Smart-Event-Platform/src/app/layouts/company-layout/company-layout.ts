import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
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
  protected readonly pages = PAGE_DIRECTORY.find((section) => section.id === 'company')?.pages ?? [];
}
