import { Component } from '@angular/core';

@Component({
  selector: 'app-admin-manage-products',
  templateUrl: './admin-manage-products.html',
  styleUrl: './admin-manage-products.css',
})
export class AdminManageProducts {
  protected readonly statistics = [
    { label: 'Total products', initials: 'TP' },
  ] as const;
}
