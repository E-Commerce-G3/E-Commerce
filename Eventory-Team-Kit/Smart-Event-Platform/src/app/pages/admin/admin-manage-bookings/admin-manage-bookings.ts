import { Component } from '@angular/core';

@Component({
  selector: 'app-admin-manage-bookings',
  templateUrl: './admin-manage-bookings.html',
  styleUrl: './admin-manage-bookings.css',
})
export class AdminManageBookings {
  protected readonly columns = [
    'Booking ID',
    'Type (values TBD)',
    'Customer ID',
    'Listing ID',
    'Provider ID',
    'Scheduled date & time',
    'Guests',
    'Amount (JOD)',
    'Status (values proposed)',
  ] as const;
}
