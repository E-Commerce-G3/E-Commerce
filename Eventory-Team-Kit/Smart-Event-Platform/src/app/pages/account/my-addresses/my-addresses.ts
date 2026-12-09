import { Component, signal } from '@angular/core';

interface AddressCardView {
  id: string;
  title: string;
  details: string[];
}

@Component({
  selector: 'app-my-addresses',
  templateUrl: './my-addresses.html',
  styleUrl: './my-addresses.css',
})
export class MyAddresses {
  protected readonly addresses = signal<AddressCardView[]>([]);
  protected readonly loading = signal(false);
  protected readonly loadError = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly editingAddressId = signal<string | undefined>(undefined);
  protected readonly deleteCandidate = signal<AddressCardView | undefined>(undefined);
  protected readonly actionMessage = signal('');

  protected openAddForm(): void {
    this.editingAddressId.set(undefined);
    this.formOpen.set(true);
  }

  protected openEditForm(address: AddressCardView): void {
    this.editingAddressId.set(address.id);
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    this.editingAddressId.set(undefined);
  }

  protected requestDelete(address: AddressCardView): void {
    this.deleteCandidate.set(address);
  }

  protected cancelDelete(): void {
    this.deleteCandidate.set(undefined);
  }

  protected confirmDelete(): void {
    // P3 users service + the approved users.addresses contract are required here.
    this.deleteCandidate.set(undefined);
    this.actionMessage.set('لم يُحذف أي عنوان؛ يلزم UID من P3 واعتماد شكل users.addresses قبل الكتابة.');
  }
}
