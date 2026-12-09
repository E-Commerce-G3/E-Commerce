import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Booking } from '../../../models/booking';
import type { Company } from '../../../models/company';
import type { Order } from '../../../models/order';
import type { Rental } from '../../../models/rental';
import { AuthService } from '../../../services/auth';
import { BookingsApi } from '../../../services/bookings-api';
import { CompaniesApi } from '../../../services/companies-api';
import { OrdersApi } from '../../../services/orders-api';
import { RentalsApi } from '../../../services/rentals-api';
import { UsersApi } from '../../../services/users-api';

type ActivityState = 'loading' | 'loaded' | 'error';

@Component({
  selector: 'app-my-profile',
  imports: [FormsModule, RouterLink],
  templateUrl: './my-profile.html',
  styleUrl: './my-profile.css',
})
export class MyProfile {
  private readonly auth = inject(AuthService);
  private readonly usersApi = inject(UsersApi);
  private readonly companiesApi = inject(CompaniesApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly bookingsApi = inject(BookingsApi);
  private profileId = '';
  private uid = '';

  protected readonly profile = { name: '', email: '', phone: '' };
  protected readonly companies = signal<Company[]>([]);
  protected readonly orders = signal<Order[]>([]);
  protected readonly rentals = signal<Rental[]>([]);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly activityStates = signal({ orders: 'loading' as ActivityState, rentals: 'loading' as ActivityState, bookings: 'loading' as ActivityState });
  protected readonly loading = signal(true);
  protected readonly profileLoaded = signal(false);
  protected readonly saving = signal(false);
  protected readonly activityLoading = signal(true);
  protected readonly successMessage = signal('');
  protected readonly errorMessage = signal('');
  protected readonly activityError = signal('');

  constructor() {
    void this.load();
  }

  protected async save(form: NgForm): Promise<void> {
    this.successMessage.set('');
    this.errorMessage.set('');

    if (form.invalid || !this.profileId || !this.uid) {
      form.form.markAllAsTouched();
      this.errorMessage.set('تحقق من الحقول وتأكد من تحميل ملفك قبل الحفظ.');
      return;
    }

    this.saving.set(true);
    try {
      const saved = await this.usersApi.update(this.profileId, {
        name: this.profile.name.trim(),
        phone: this.profile.phone.trim(),
      });
      if (saved.firebaseUid !== this.uid) throw new Error('تغيّر الحساب الحالي؛ لم يتم اعتماد الحفظ.');
      this.profile.name = saved.name;
      this.profile.phone = saved.phone ?? '';
      this.successMessage.set('تم حفظ الاسم ورقم الهاتف في ملف المستخدم.');
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'تعذر حفظ الملف الشخصي.');
    } finally {
      this.saving.set(false);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set('');
    try {
      const user = await this.auth.ready();
      if (!user) throw new Error('سجّل الدخول لعرض ملفك الشخصي.');
      this.uid = this.auth.currentUid() ?? user.uid;
      if (this.uid !== user.uid) throw new Error('تعذر التحقق من الحساب الحالي.');

      const profile = await this.usersApi.findByFirebaseUid(this.uid);
      if (!profile) throw new Error('لا يوجد ملف مستخدم مرتبط بهذا الحساب. تواصل مع P3 لإكمال مزامنة التسجيل.');
      this.profileId = profile.id;
      this.profile.name = profile.name;
      this.profile.email = profile.email;
      this.profile.phone = profile.phone ?? '';
      this.profileLoaded.set(true);
      this.loading.set(false);
      void this.loadActivity(this.uid);
      void this.loadCompanies(this.uid);
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'تعذر تحميل الملف الشخصي.');
      this.loading.set(false);
      this.activityLoading.set(false);
    }
  }

  private async loadActivity(uid: string): Promise<void> {
    const [orders, rentals, bookings] = await Promise.all([
      this.read(() => firstValueFrom(this.ordersApi.listByCustomer(uid))),
      this.read(() => firstValueFrom(this.rentalsApi.listByCustomer(uid))),
      this.read(() => this.bookingsApi.list({ customerId: uid })),
    ]);
    this.orders.set(orders.records);
    this.rentals.set(rentals.records);
    this.bookings.set(bookings.records);
    this.activityStates.set({ orders: orders.state, rentals: rentals.state, bookings: bookings.state });
    if ([orders, rentals, bookings].some((result) => result.state === 'error')) {
      this.activityError.set('تعذر تحميل بعض عناصر النشاط؛ تحقّق من حالة كل قسم أدناه.');
    }
    this.activityLoading.set(false);
  }

  private async loadCompanies(uid: string): Promise<void> {
    try {
      const companies = await firstValueFrom(this.companiesApi.getCompaniesByUserId(uid));
      this.companies.set(companies.filter((company) => company.userId === uid));
    } catch {
      this.activityError.set('تعذر تحميل ملفات الشركة المرتبطة بالحساب.');
    }
  }

  private async read<T>(operation: () => Promise<T[]>): Promise<{ state: ActivityState; records: T[] }> {
    try {
      return { state: 'loaded', records: await operation() };
    } catch {
      return { state: 'error', records: [] };
    }
  }
}
