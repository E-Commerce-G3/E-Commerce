import { CurrencyPipe, TitleCasePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Booking } from '../../models/booking';
import { FulfillmentTimeline } from '../../shared/fulfillment-timeline/fulfillment-timeline';

import { StatusBadge } from '../../shared/status-badge/status-badge';
import { UiIcon } from '../../shared/ui';

@Component({
  selector: 'app-booking-summary',
  imports: [CurrencyPipe, TitleCasePipe, RouterLink, UiIcon, StatusBadge, FulfillmentTimeline],
  templateUrl: './booking-summary.html',
  styleUrl: './booking-summary.css',
})
export class BookingSummary {
  readonly booking = input.required<Booking>();
  readonly itemName = input('');
  readonly showEventLink = input(false);
}
