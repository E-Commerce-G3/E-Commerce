import { Component } from '@angular/core';
import { BookingRequest } from '../../booking-flow/booking-request';

@Component({
  selector: 'app-catering-booking',
  imports: [BookingRequest],
  templateUrl: './catering-booking.html',
})
export class CateringBooking {}
