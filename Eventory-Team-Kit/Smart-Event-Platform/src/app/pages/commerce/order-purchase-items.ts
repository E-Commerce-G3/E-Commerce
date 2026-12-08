import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import type { ReceiptOrder } from './order-receipt';

@Component({
  selector: 'app-order-purchase-items',
  imports: [DecimalPipe],
  templateUrl: './order-purchase-items.html',
  styleUrl: './order-purchase-items.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderPurchaseItems {
  readonly lines = input.required<ReceiptOrder['lines']>();
  readonly images = input.required<ReadonlyMap<string, string>>();
  protected readonly failedImages = signal(new Set<string>());

  protected hideImage(url: string): void {
    this.failedImages.update(urls => new Set(urls).add(url));
  }
}
