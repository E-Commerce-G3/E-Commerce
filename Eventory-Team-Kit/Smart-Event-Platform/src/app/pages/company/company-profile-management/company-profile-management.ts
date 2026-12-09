import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import type { Company } from '../../../models/company';
import { updateOwnedCompany } from '../../../services/p6-page-logic';
import { CompaniesApi } from '../../../services/companies-api';
import { P6CompanyContext, type CompanyContextResult } from '../../../services/p6-company-context';

interface CompanyDraft {
  name: string;
  type: string;
  logo: string;
  coverImage: string;
  description: string;
  location: string;
  email: string;
  phone: string;
}

@Component({
  selector: 'app-company-profile-management',
  imports: [FormsModule],
  templateUrl: './company-profile-management.html',
  styleUrl: './company-profile-management.css',
})
export class CompanyProfileManagement {
  private readonly context = inject(P6CompanyContext);
  private readonly companiesApi = inject(CompaniesApi);
  private uid = '';
  protected readonly galleryItems = signal<string[]>([]);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly contextState = signal<CompanyContextResult | null>(null);
  protected readonly companies = signal<Company[]>([]);
  protected readonly selectedCompany = signal<Company | null>(null);
  protected readonly draft: CompanyDraft = this.emptyDraft();
  protected readonly galleryUrl = signal('');
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');

  constructor() {
    void this.load();
  }

  protected selectCompany(id: string): void {
    const company = this.companies().find((candidate) => candidate.id === id && candidate.userId === this.uid);
    this.successMessage.set('');
    this.errorMessage.set('');
    this.selectedCompany.set(company ?? null);
    if (company) this.setDraft(company);
  }

  protected get canEdit(): boolean {
    const company = this.selectedCompany();
    return Boolean(this.uid && company && company.userId === this.uid && !this.saving());
  }

  protected addGalleryImage(): void {
    const url = this.galleryUrl().trim();
    if (!isHttpUrl(url)) {
      this.errorMessage.set('أدخل رابط صورة صالحًا يبدأ بـ https:// أو http://.');
      return;
    }
    this.galleryItems.update((items) => [...items, url]);
    this.galleryUrl.set('');
    this.errorMessage.set('');
  }

  protected removeGalleryImage(index: number): void {
    this.galleryItems.update((items) => items.filter((_, itemIndex) => itemIndex !== index));
  }

  protected async save(form: NgForm): Promise<void> {
    this.errorMessage.set('');
    this.successMessage.set('');
    const company = this.selectedCompany();
    if (!this.canEdit || !company || company.userId !== this.uid) {
      this.errorMessage.set('لا يمكن تعديل سجل لم يتم التحقق من ملكيته للحساب الحالي.');
      return;
    }
    if (form.invalid || !this.validateDraft()) {
      form.form.markAllAsTouched();
      this.errorMessage.set('تحقق من الاسم والبريد والهاتف وروابط الصور قبل الحفظ.');
      return;
    }

    this.saving.set(true);
    try {
      const saved = await updateOwnedCompany(this.uid, company, {
        name: this.draft.name.trim(),
        type: this.draft.type.trim(),
        logo: this.draft.logo.trim(),
        coverImage: this.draft.coverImage.trim(),
        description: this.draft.description.trim(),
        location: this.draft.location.trim(),
        contactInfo: { email: this.draft.email.trim(), phone: this.draft.phone.trim() },
        gallery: this.galleryItems(),
      }, (companyId, patch) => firstValueFrom(this.companiesApi.updateCompany(companyId, patch)));
      this.selectedCompany.set(saved);
      this.companies.update((records) => records.map((record) => record.id === saved.id ? saved : record));
      this.setDraft(saved);
      this.successMessage.set('تم حفظ ملف الشركة. ستظهر التغييرات في الصفحات العامة وفق حالة الظهور الحالية.');
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'تعذر حفظ ملف الشركة.');
    } finally {
      this.saving.set(false);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set('');
    try {
      const result = await this.context.load();
      this.contextState.set(result);
      if (result.kind === 'ready') {
        this.uid = result.uid;
        this.companies.set(result.companies);
        if (result.companies.length === 1) this.selectCompany(result.companies[0].id);
      }
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'تعذر تحميل ملفات الشركة.');
    } finally {
      this.loading.set(false);
    }
  }

  private setDraft(company: Company): void {
    this.draft.name = company.name;
    this.draft.type = company.type;
    this.draft.logo = company.logo;
    this.draft.coverImage = company.coverImage;
    this.draft.description = company.description;
    this.draft.location = company.location;
    this.draft.email = company.contactInfo.email;
    this.draft.phone = company.contactInfo.phone;
    this.galleryItems.set([...company.gallery]);
  }

  private validateDraft(): boolean {
    return Boolean(
      this.draft.name.trim()
      && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.draft.email.trim())
      && (!this.draft.phone.trim() || /^\+?[0-9]{7,15}$/.test(this.draft.phone.trim()))
      && (!this.draft.logo.trim() || isHttpUrl(this.draft.logo))
      && (!this.draft.coverImage.trim() || isHttpUrl(this.draft.coverImage))
      && this.galleryItems().every(isHttpUrl),
    );
  }

  protected statusLabel(status: Company['status']): string {
    return status === 'visible' || status === 'hidden' ? status : 'unknown';
  }

  private emptyDraft(): CompanyDraft {
    return { name: '', type: '', logo: '', coverImage: '', description: '', location: '', email: '', phone: '' };
  }
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}
