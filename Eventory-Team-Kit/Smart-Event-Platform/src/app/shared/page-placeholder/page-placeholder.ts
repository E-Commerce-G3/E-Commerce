import { Component, input } from '@angular/core';

// Static assignment card shown by every page until its owner builds the real page.
export interface PageAssignment {
  number: string;
  title: string;
  owner: string;
  area: string;
  briefSection: string;
  intendedUser: string;
  route: string;
  responsibilities: readonly string[];
  ownResources: string;
  sharedResources: string;
  relatedPages: string;
  tasks: string;
  taskFile: string;
}

@Component({
  selector: 'app-page-placeholder',
  templateUrl: './page-placeholder.html',
  styleUrl: './page-placeholder.css',
})
export class PagePlaceholder {
  readonly assignment = input.required<PageAssignment>();
}
