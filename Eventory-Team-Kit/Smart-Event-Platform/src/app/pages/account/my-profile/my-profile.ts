import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FirebaseError } from 'firebase/app';
import type { Booking } from '../../../models/booking';
import type { Company } from '../../../models/company';
import type { Order } from '../../../models/order';
import type { Rental } from '../../../models/rental';
import type { UserProfile } from '../../../models/user-profile';
import { AuthService, type AccountRecord } from '../../../services/auth';
import { BookingsApi } from '../../../services/bookings-api';
import { CompaniesApi } from '../../../services/companies-api';
import { OrdersApi } from '../../../services/orders-api';
import { RentalsApi } from '../../../services/rentals-api';
import { UsersApi } from '../../../services/users-api';

type LoadState = 'loading' | 'ready' | 'missing' | 'error';
type ActivityState = 'loading' | 'ready' | 'error';

/**
 * Page 38 (P6 Amani). The profile is Abdallah's MockAPI `users` record, found by the signed-in
 * Firebase uid (integration 2026-12-09). The email is the Firebase sign-in email, so it is shown
 * read-only; the account type and approval status stay in Firebase.
 */
@Component({
  selector: 'app-my-profile',
  imports: [FormsModule, RouterLink],
  templateUrl: './my-profile.html',
  styleUrl: './my-profile.css',
})
export class MyProfile {
  private readonly auth = inject(AuthService);
  private readonly usersApi = inject(UsersApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly bookingsApi = inject(BookingsApi);
  private readonly companiesApi = inject(CompaniesApi);

  protected readonly profile = { name: '', email: '', phone: '' };
  protected readonly state = signal<LoadState>('loading');
  protected readonly saving = signal(false);
  protected readonly successMessage = signal('');
  protected readonly errorMessage = signal('');
  protected password = { current: '', next: '', confirm: '' };
  protected readonly changingPassword = signal(false);
  protected readonly passwordError = signal('');
  protected readonly passwordSuccess = signal('');
  protected readonly activityState = signal<ActivityState>('loading');
  protected readonly orders = signal<Order[]>([]);
  protected readonly rentals = signal<Rental[]>([]);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly companies = signal<Company[]>([]);
  private record: UserProfile | null = null;
  private account: AccountRecord | null = null;
  private uid = '';

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    this.errorMessage.set('');
    try {
      const access = await this.auth.sessionAccess();
      if (!access) throw new Error('signed out');
      this.uid = access.user.uid;
      this.account = access.account;
      this.record = await this.usersApi.findByFirebaseUid(this.uid);
      this.fill(this.record);
      this.state.set(this.record ? 'ready' : 'missing');
      void this.loadActivity(this.uid);
    } catch {
      this.state.set('error');
    }
  }

  /** Finishes a registration whose profile write failed. UsersApi.create returns an existing match. */
  protected async createProfile(): Promise<void> {
    if (!this.uid || this.saving()) return;
    this.saving.set(true);
    this.errorMessage.set('');
    try {
      const email = this.auth.currentUser()?.email ?? this.account?.email ?? '';
      this.record = await this.usersApi.create({
        firebaseUid: this.uid,
        name: this.account?.fullName || email.split('@')[0] || 'Eventory user',
        email,
        phone: this.account?.phone ?? '',
        addresses: [],
      });
      this.fill(this.record);
      this.state.set('ready');
      this.successMessage.set('تم إنشاء ملفك الشخصي.');
    } catch {
      this.errorMessage.set('تعذر إنشاء الملف الشخصي. حاول مرة أخرى.');
    } finally {
      this.saving.set(false);
    }
  }

  protected async save(form: NgForm): Promise<void> {
    this.successMessage.set('');
    this.errorMessage.set('');

    if (form.invalid || !this.record) {
      form.form.markAllAsTouched();
      this.errorMessage.set('تحقق من الحقول المطلوبة قبل المتابعة.');
      return;
    }

    this.saving.set(true);
    try {
      // Re-read so another tab's address changes are not overwritten by this form.
      const latest = await this.usersApi.findByFirebaseUid(this.uid);
      if (!latest) throw new Error('missing');
      this.record = await this.usersApi.update(latest.id, {
        name: this.profile.name.trim(),
        phone: this.profile.phone.trim(),
        email: latest.email,
        addresses: latest.addresses ?? [],
      });
      this.fill(this.record);
      this.successMessage.set('تم حفظ التغييرات.');
    } catch {
      this.errorMessage.set('لم تُحفظ التغييرات. تحقق من الاتصال وحاول مرة أخرى.');
    } finally {
      this.saving.set(false);
    }
  }

  protected async changePassword(form: NgForm): Promise<void> {
    this.passwordError.set('');
    this.passwordSuccess.set('');
    const { current, next, confirm } = this.password;
    if (form.invalid || !current || next.length < 8) {
      form.form.markAllAsTouched();
      this.passwordError.set('أدخل كلمة المرور الحالية وكلمة مرور جديدة من 8 أحرف على الأقل.');
      return;
    }
    if (next !== confirm) {
      this.passwordError.set('كلمتا المرور الجديدتان غير متطابقتين.');
      return;
    }
    if (next === current) {
      this.passwordError.set('اختر كلمة مرور مختلفة عن الحالية.');
      return;
    }

    this.changingPassword.set(true);
    try {
      await this.auth.changePassword(current, next);
      form.resetForm();
      this.password = { current: '', next: '', confirm: '' };
      this.passwordSuccess.set('تم تغيير كلمة المرور.');
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : '';
      this.passwordError.set(
        code === 'auth/wrong-password' || code === 'auth/invalid-credential'
          ? 'كلمة المرور الحالية غير صحيحة.'
          : code === 'auth/weak-password'
            ? 'كلمة المرور الجديدة ضعيفة. اختر كلمة أقوى.'
            : code === 'auth/too-many-requests'
              ? 'محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.'
              : 'لم تتغير كلمة المرور. تحقق من الاتصال وحاول مرة أخرى.',
      );
    } finally {
      this.changingPassword.set(false);
    }
  }

  private fill(record: UserProfile | null): void {
    this.profile.name = record?.name ?? this.account?.fullName ?? '';
    this.profile.email = record?.email ?? this.auth.currentUser()?.email ?? '';
    this.profile.phone = record?.phone ?? '';
  }

  protected async loadActivity(uid = this.uid): Promise<void> {
    if (!uid) return;
    this.activityState.set('loading');
    try {
      const [orders, rentals, bookings, companies] = await Promise.all([
        firstValueFrom(this.ordersApi.listByCustomer(uid)),
        firstValueFrom(this.rentalsApi.listByCustomer(uid)),
        this.bookingsApi.list({ customerId: uid }),
        firstValueFrom(this.companiesApi.getCompaniesByUserId(uid)),
      ]);
      this.orders.set(orders);
      this.rentals.set(rentals);
      this.bookings.set(bookings);
      this.companies.set(companies.filter((company) => company.userId === uid));
      this.activityState.set('ready');
    } catch {
      this.activityState.set('error');
    }
  }
}
