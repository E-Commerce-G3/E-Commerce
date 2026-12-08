import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { PAGE_DIRECTORY } from './page-directory';

// Development navigation only (not page 60). Remove before release.
@Component({
  selector: 'app-dev-page-directory',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './dev-page-directory.html',
  styleUrl: './dev-page-directory.css',
})
export class DevPageDirectory {
  protected readonly sections = PAGE_DIRECTORY;
}
