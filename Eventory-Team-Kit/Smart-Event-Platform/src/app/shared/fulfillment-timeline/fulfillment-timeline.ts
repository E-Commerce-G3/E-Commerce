import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

type FulfillmentKind = 'order' | 'rental' | 'booking';
type Milestone = { id: string; label: string };

const milestones: Record<FulfillmentKind, Milestone[]> = {
  order: [
    { id: 'pending', label: 'Order placed' },
    { id: 'confirmed', label: 'Confirmed · Preparing' },
    { id: 'shipped', label: 'Out for delivery' },
    { id: 'delivered', label: 'Delivered' },
  ],
  rental: [
    { id: 'pending', label: 'Rental requested' },
    { id: 'approved', label: 'Approved · Preparing' },
    { id: 'shipped', label: 'Out for delivery' },
    { id: 'delivered', label: 'Delivered · On rent' },
    { id: 'returned', label: 'Equipment returned' },
  ],
  booking: [
    { id: 'pending', label: 'Booking requested' },
    { id: 'approved', label: 'Booking approved' },
    { id: 'completed', label: 'Service completed' },
  ],
};

@Component({
  selector: 'app-fulfillment-timeline',
  imports: [DatePipe],
  templateUrl: './fulfillment-timeline.html',
  styleUrl: './fulfillment-timeline.css',
})
export class FulfillmentTimeline {
  readonly kind = input.required<FulfillmentKind>();
  readonly status = input.required<string>();
  readonly dispatchedAt = input<string>();
  readonly deliveredOn = input<string>();
  readonly returnedOn = input<string>();
  protected readonly steps = computed(() => milestones[this.kind()]);
  protected readonly message = computed(() => {
    if (this.status() === 'cancelled') return 'Cancelled';
    if (this.status() === 'rejected') return 'Request declined';
    return '';
  });
  protected readonly current = computed(() => {
    const status = this.status() === 'returnedEarly' ? 'returned' : this.status();
    const current = status === 'approved' && this.kind() === 'rental' && this.dispatchedAt() ? 'shipped' : status;
    return this.steps().findIndex((step) => step.id === current);
  });
}
