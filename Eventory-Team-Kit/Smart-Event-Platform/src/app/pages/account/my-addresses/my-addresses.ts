import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { AuthService } from '../../../services/auth';
import { UsersApi } from '../../../services/users-api';
import type { UserAddress, UserProfile } from '../../../models/user-profile';
import { pageErrorMessage } from '../../../services/p6-page-logic';

interface AddressCardView {
  id: string;
  title: string;
  details: string[];
  canonical: boolean;
  address?: UserAddress;
}

interface AddressDraft {
  id: string;
  label: string;
  city: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  country: string;
  kind: '' | 'delivery' | 'event';
}

@Component({
  selector: 'app-my-addresses',
  imports: [FormsModule],
  templateUrl: './my-addresses.html',
  styleUrl: './my-addresses.css',
})
export class MyAddresses {
  private readonly auth = inject(AuthService);
  private readonly usersApi = inject(UsersApi);
  private uid = '';
  private profile?: UserProfile;

  protected readonly addresses = signal<AddressCardView[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly editingAddressId = signal<string | undefined>(undefined);
  protected readonly deleteCandidate = signal<AddressCardView | undefined>(undefined);
  protected readonly actionMessage = signal('');
  protected readonly draft: AddressDraft = this.emptyDraft();

  constructor() {
    void this.load();
  }

  protected openAddForm(): void {
    this.editingAddressId.set(undefined);
    this.resetDraft();
    this.draft.id = crypto.randomUUID();
    this.formOpen.set(true);
  }

  protected openEditForm(address: AddressCardView): void {
    if (!address.canonical || !address.address) {
      this.actionMessage.set('العنوان محفوظ بصيغة Checkout القديمة. اعتمد الفريق تحويله قبل التعديل.');
      return;
    }
    this.editingAddressId.set(address.id);
    this.draft.id = address.address.id;
    this.draft.label = address.address.label;
    this.draft.city = address.address.city;
    this.draft.addressLine1 = address.address.addressLine1;
    this.draft.addressLine2 = address.address.addressLine2 ?? '';
    this.draft.postalCode = address.address.postalCode ?? '';
    this.draft.country = address.address.country ?? '';
    this.draft.kind = address.address.kind ?? '';
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    this.editingAddressId.set(undefined);
    this.resetDraft();
  }

  protected requestDelete(address: AddressCardView): void {
    this.deleteCandidate.set(address);
  }

  protected cancelDelete(): void {
    this.deleteCandidate.set(undefined);
  }

  protected saveAddress(form: NgForm): void {
    this.actionMessage.set('');
    if (form.invalid || !this.profile || !this.uid) {
      form.form.markAllAsTouched();
      this.actionMessage.set('أكمل الحقول المطلوبة وتأكد من تحميل ملفك.');
      return;
    }
    if (!this.draft.id) this.draft.id = crypto.randomUUID();
    // The UserAddress type exists, but shared-contracts still marks users.addresses open
    // and P1 checkout expects line1/line2. Never persist until the team resolves that shape.
    this.actionMessage.set('لم يُحفظ شيء. نموذج UserAddress جاهز، لكن صيغة العنوان المشتركة لم تُعتمد بعد.');
  }

  protected async confirmDelete(): Promise<void> {
    this.deleteCandidate.set(undefined);
    this.actionMessage.set('لم يُحذف أي عنوان؛ ينتظر الحذف اعتماد عقد users.addresses وتوافق Checkout.');
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      const user = await this.auth.ready();
      if (!user) throw new Error('سجّل الدخول لعرض عناوينك.');
      this.uid = this.auth.currentUid() ?? user.uid;
      if (this.uid !== user.uid) throw new Error('تعذر التحقق من الحساب الحالي.');
      this.profile = await this.usersApi.findByFirebaseUid(this.uid) ?? undefined;
      if (!this.profile) throw new Error('لا يوجد ملف مستخدم مرتبط بهذا الحساب.');
      this.addresses.set(addressViews(this.profile.addresses));
    } catch (error) {
      this.loadError.set(true);
      this.actionMessage.set(pageErrorMessage(error, 'تعذر تحميل العناوين من ملف المستخدم الحالي.'));
    } finally {
      this.loading.set(false);
    }
  }

  private emptyDraft(): AddressDraft {
    return { id: '', label: '', city: '', addressLine1: '', addressLine2: '', postalCode: '', country: '', kind: '' };
  }

  private resetDraft(): void {
    Object.assign(this.draft, this.emptyDraft());
  }
}

function addressViews(entries: readonly UserAddress[] | undefined): AddressCardView[] {
  if (!Array.isArray(entries)) return [];
  return entries.flatMap<AddressCardView>((entry, index) => {
    if (!entry || typeof entry !== 'object') return [];
    const raw = entry as unknown as Record<string, unknown>;
    const id = text(raw['id']) || `address-${index}`;
    const label = text(raw['label']) || `عنوان ${index + 1}`;
    const city = text(raw['city']);
    const canonicalLine = text(raw['addressLine1']);
    if (canonicalLine && city) {
      const address = entry as UserAddress;
      return [{
        id,
        title: label,
        details: [canonicalLine, text(raw['addressLine2']), text(raw['city']), text(raw['postalCode']), text(raw['country'])].filter(Boolean),
        canonical: true,
        address,
      }];
    }
    // P1 checkout's existing read adapter uses line1/line2/city. Show this verified legacy
    // shape, but keep it read-only until the shared contract is reconciled.
    const legacyLine = text(raw['line1']);
    if (legacyLine && city) {
      return [{
        id,
        title: label,
        details: [legacyLine, text(raw['line2']), city].filter(Boolean),
        canonical: false,
      }];
    }
    return [];
  });
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
