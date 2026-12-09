import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { CategoryService } from '../../../services/categories-api';
import { FormsModule, NgForm } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import type { Company } from '../../../models/company';
import { AuthService } from '../../../services/auth';
import { CompaniesApi } from '../../../services/companies-api';
import { CompanyRegistrationApi } from '../../../services/company-registration-api';

type LoadState = 'loading' | 'ready' | 'select' | 'missing' | 'error';

const URL_PATTERN = /^https?:\/\/\S+$/i;
const lines = (text: string) => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

/**
 * Page 50 (P6 Amani). Edits a signed-in owner's `companies` record, matched by Firebase uid.
 * Visibility (`status`) is set only by an admin on page 53, so
 * this form never sends it (CompaniesApi.updateCompany cannot change it).
 */
@Component({
  selector: 'app-company-profile-management',
  imports: [FormsModule],
  templateUrl: './company-profile-management.html',
  styleUrl: './company-profile-management.css',
})
export class CompanyProfileManagement {
  private readonly auth = inject(AuthService);
  private readonly companiesApi = inject(CompaniesApi);
  private readonly registrationApi = inject(CompanyRegistrationApi);

  protected readonly state = signal<LoadState>('loading');
  protected readonly company = signal<Company | null>(null);
  protected readonly ownedCompanies = signal<Company[]>([]);
  protected readonly saving = signal(false);
  protected readonly successMessage = signal('');
  protected readonly errorMessage = signal('');
  /**
   * Integration 2026-12-09: a service provider offers one service category, stored as
   * `categoryId` (and its name as `type`). Choosing "Delivery" moves the account to /delivery.
   */
  protected readonly isProvider = computed(() => this.auth.role() === 'serviceProvider');
  protected readonly serviceCategories = toSignal(
    inject(CategoryService)
      .getCategories()
      .pipe(
        map((categories) => categories.filter((c) => c.type === 'service' && c.id && c.name)),
        catchError(() => of(null)),
      ),
    { initialValue: [] },
  );
  protected draft = {
    name: '',
    type: '',
    categoryId: '',
    description: '',
    location: '',
    email: '',
    phone: '',
    logo: '',
    coverImage: '',
    gallery: '',
  };

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      const access = await this.auth.sessionAccess();
      if (!access?.user.uid) throw new Error('signed out');
      const companies = await firstValueFrom(this.companiesApi.getCompaniesByUserId(access.user.uid));
      const owned = companies.filter((company) => company.userId === access.user.uid && !!company.id);
      this.ownedCompanies.set(owned);
      if (owned.length === 1) this.selectCompany(owned[0].id);
      else {
        this.company.set(null);
        this.state.set(owned.length > 1 ? 'select' : 'missing');
      }
    } catch {
      this.company.set(null);
      this.state.set('error');
    }
  }

  protected selectCompany(id: string): void {
    const selected = this.ownedCompanies().find((company) => company.id === id);
    if (!selected) return;
    this.company.set(selected);
    this.fill(selected);
    this.state.set('ready');
  }

  /** Registration recovery: creates the hidden listing only when the owner has none. */
  protected async createListing(): Promise<void> {
    this.saving.set(true);
    this.errorMessage.set('');
    try {
      const access = await this.auth.sessionAccess();
      if (!access?.account) throw new Error('no account');
      const created = await this.registrationApi.ensureProfile({
        userId: access.user.uid,
        name: access.account.companyName || access.account.fullName,
        email: access.account.email,
        phone: access.account.phone,
      });
      if (!created) throw new Error('not created');
      await this.load();
    } catch {
      this.errorMessage.set('تعذر إنشاء ملف الشركة. إذا وُجد أكثر من ملف لحسابك، تواصل مع الإدارة.');
    } finally {
      this.saving.set(false);
    }
  }

  protected urlInvalid(value: string): boolean {
    return !!value.trim() && !URL_PATTERN.test(value.trim());
  }

  protected galleryInvalid(): boolean {
    return !lines(this.draft.gallery).every((line) => URL_PATTERN.test(line));
  }

  protected async save(form: NgForm): Promise<void> {
    this.successMessage.set('');
    this.errorMessage.set('');
    const company = this.company();
    const d = this.draft;
    if (
      !company ||
      form.invalid ||
      !d.name.trim() ||
      this.urlInvalid(d.logo) ||
      this.urlInvalid(d.coverImage) ||
      this.galleryInvalid() ||
      (this.isProvider() && !d.categoryId)
    ) {
      form.form.markAllAsTouched();
      this.errorMessage.set('تحقق من الحقول المطلوبة وروابط الصور قبل الحفظ.');
      return;
    }

    this.saving.set(true);
    try {
      const access = await this.auth.sessionAccess();
      if (!access?.user.uid) throw new Error('signed out');
      const owned = await firstValueFrom(this.companiesApi.getCompaniesByUserId(access.user.uid));
      if (!owned.some((item) => item.id === company.id && item.userId === access.user.uid)) {
        throw new Error('company ownership changed');
      }
      const saved = await firstValueFrom(
        this.companiesApi.updateCompany(company.id, {
          name: d.name.trim(),
          ...(this.isProvider()
            ? {
                categoryId: d.categoryId,
                type: this.serviceCategories()?.find((c) => c.id === d.categoryId)?.name ?? d.type.trim(),
              }
            : { type: d.type.trim() }),
          description: d.description.trim(),
          location: d.location.trim(),
          contactInfo: { email: d.email.trim(), phone: d.phone.trim() },
          logo: d.logo.trim(),
          coverImage: d.coverImage.trim(),
          gallery: lines(d.gallery),
        }),
      );
      this.company.set(saved);
      this.fill(saved);
      this.successMessage.set('تم حفظ ملف الشركة.');
    } catch {
      this.errorMessage.set('لم يُحفظ ملف الشركة. تحقق من الاتصال وحاول مرة أخرى.');
    } finally {
      this.saving.set(false);
    }
  }

  private fill(company: Company): void {
    this.draft = {
      name: company.name,
      type: company.type,
      categoryId: company.categoryId ?? '',
      description: company.description,
      location: company.location,
      email: company.contactInfo.email,
      phone: company.contactInfo.phone,
      logo: company.logo,
      coverImage: company.coverImage,
      gallery: company.gallery.join('\n'),
    };
  }
}
