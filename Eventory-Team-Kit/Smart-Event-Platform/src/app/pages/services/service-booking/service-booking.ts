import { Component } from '@angular/core';
import { BookingRequest } from '../../booking-flow/booking-request';

@Component({
  selector: 'app-service-booking',
  imports: [BookingRequest],
  templateUrl: './service-booking.html',
})
export class ServiceBooking {}
