import { UiEmptyState, UiIcon, UiPageHeader } from '../../../shared/ui';
import { Component, inject, type OnInit, signal } from '@angular/core';
import { EventPlannerPage } from '../../ai/a/event-planner/event-planner';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../services/auth';
import { EventsApi } from '../../../services/events-api';
import { isCalendarDate } from '../../../services/booking-events-client';
import { isBookableDate, locationLabel, todayInJordan } from '../../booking-flow/booking-rules';

@Component({
  selector: 'app-create-event',
  imports: [ReactiveFormsModule, RouterLink, EventPlannerPage, UiPageHeader, UiIcon, UiEmptyState],
  templateUrl: './create-event.html',
  styleUrls: ['../events.css', './create-event.css'],
})
export class CreateEvent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly events = inject(EventsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private originalLocation: unknown;
  private originalDate = '';
  protected readonly editId = this.route.snapshot.queryParamMap.get('edit')?.trim() ?? '';
  protected readonly firstDate = todayInJordan();
  protected readonly loading = signal(Boolean(this.editId));
  protected readonly available = signal(!this.editId);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    type: ['', [Validators.required, Validators.maxLength(80)]],
    date: ['', Validators.required],
    location: ['', [Validators.required, Validators.maxLength(180)]],
    attendees: [1, [Validators.required, Validators.min(1)]],
    budget: [0, [Validators.required, Validators.min(0)]],
    description: ['', Validators.maxLength(1000)],
    image: ['', Validators.pattern(/^https?:\/\/\S+$/i)],
  });

  ngOnInit(): void {
    if (this.editId) void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const user = await this.auth.ready();
      const event = user ? await this.events.findForCustomer(this.editId, user.uid) : null;
      if (!event) throw new Error('This event could not be found in your account.');
      this.originalLocation = event.location;
      this.originalDate = event.date;
      this.form.setValue({
        name: event.name, type: event.type, date: event.date, location: locationLabel(event.location),
        attendees: event.attendees, budget: event.budget, description: event.description,
        image: /^https?:\/\/\S+$/i.test(event.image ?? '') ? event.image ?? '' : '',
      });
      this.available.set(true);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not load the event.');
    } finally {
      this.loading.set(false);
    }
  }

  protected async save(): Promise<void> {
    if (this.busy() || !this.available()) return;
    this.form.markAllAsTouched();
    this.error.set('');
    const values = this.form.getRawValue();
    if (this.form.invalid || !values.name.trim() || !values.type.trim() || !values.location.trim()) {
      this.error.set('Add a name, type, valid date and location. Check the attendee count, budget and photo URL.');
      return;
    }
    if (!(isBookableDate(values.date) || (values.date === this.originalDate && isCalendarDate(values.date)))) {
      this.error.set('Choose a valid date today or later.');
      return;
    }
    if (!Number.isInteger(values.attendees) || !Number.isFinite(values.budget)) {
      this.error.set('Guests must be a whole number and budget must be a finite amount.');
      return;
    }

    this.busy.set(true);
    try {
      const user = await this.auth.ready();
      if (!user) throw new Error('Log in to save an event.');
      const fields = {
        ...values,
        name: values.name.trim(), type: values.type.trim(),
        location: typeof this.originalLocation === 'object' &&
          values.location.trim() === locationLabel(this.originalLocation)
          ? this.originalLocation as Readonly<Record<string, unknown>>
          : values.location.trim(),
        image: values.image.trim(),
        description: values.description.trim(),
      };
      if (this.editId && !(await this.events.findForCustomer(this.editId, user.uid))) {
        throw new Error('This event could not be found in your account.');
      }
      const saved = this.editId
        ? await this.events.update(this.editId, fields)
        : await this.events.create({ ...fields, customerId: user.uid, requirements: [] });
      await this.router.navigate(['/events', saved.id]);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not save the event.');
    } finally {
      this.busy.set(false);
    }
  }
}
