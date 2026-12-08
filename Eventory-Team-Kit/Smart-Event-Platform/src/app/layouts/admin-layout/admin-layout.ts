import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PAGE_DIRECTORY } from '../dev-page-directory/page-directory';

// Wraps the admin dashboard (pages 51–59, all owned by Ruaa).
// The sidebar is temporary development navigation.
@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-layout.html',
  styleUrl: '../dashboard-layout.css',
})
export class AdminLayout {
  protected readonly pages = PAGE_DIRECTORY.find((section) => section.id === 'admin')?.pages ?? [];
}
