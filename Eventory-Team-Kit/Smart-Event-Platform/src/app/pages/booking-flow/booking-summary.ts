import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Booking } from '../../models/booking';
import { FulfillmentTimeline } from '../../shared/fulfillment-timeline/fulfillment-timeline';

@Component({
  selector: 'app-booking-summary',
  imports: [DecimalPipe, TitleCasePipe, RouterLink, FulfillmentTimeline],
  templateUrl: './booking-summary.html',
  styleUrl: './eventory-flow.css',
})
export class BookingSummary {
  readonly booking = input.required<Booking>();
  readonly itemName = input('');
  readonly showEventLink = input(false);
}
