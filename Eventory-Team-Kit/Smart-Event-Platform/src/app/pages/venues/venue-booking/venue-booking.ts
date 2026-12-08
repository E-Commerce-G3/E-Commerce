import { Component } from '@angular/core';
import { BookingRequest } from '../../booking-flow/booking-request';

@Component({
  selector: 'app-venue-booking',
  imports: [BookingRequest],
  templateUrl: './venue-booking.html',
})
export class VenueBooking {}
