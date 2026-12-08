import { Component, computed, signal } from '@angular/core';

type ListingType = 'services' | 'venues' | 'catering';

@Component({
  selector: 'app-admin-manage-services-venues',
  templateUrl: './admin-manage-services-venues.html',
  styleUrl: './admin-manage-services-venues.css',
})
export class AdminManageServicesVenues {
  protected readonly listingTypes = [
    {
      key: 'services',
      label: 'Services',
      resource: 'services',
      description: 'Service listings offered by event providers.',
      columns: ['Service', 'Provider', 'Category', 'Price (JOD)', 'Availability', 'Actions'],
    },
    {
      key: 'venues',
      label: 'Venues',
      resource: 'venues',
      description: 'Venue listings with location and capacity details.',
      columns: ['Venue', 'Provider', 'Location', 'Capacity', 'Price (JOD)', 'Availability', 'Actions'],
    },
    {
      key: 'catering',
      label: 'Catering',
      resource: 'catering',
      description: 'Catering listings with menu and guest pricing details.',
      columns: ['Catering', 'Provider', 'Price per person (JOD)', 'Minimum order', 'Availability', 'Actions'],
    },
  ] as const;

  protected readonly activeType = signal<ListingType>('services');
  protected readonly activeListing = computed(
    () => this.listingTypes.find((type) => type.key === this.activeType()) ?? this.listingTypes[0],
  );

  protected selectType(type: ListingType): void {
    this.activeType.set(type);
  }
}
