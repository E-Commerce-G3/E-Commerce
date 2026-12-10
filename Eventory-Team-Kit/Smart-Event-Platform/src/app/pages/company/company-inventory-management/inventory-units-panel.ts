// Page 44 · Inventory Management · brief feature 23 (Smart Inventory & Equipment Tracking), inline.
// Shown under a product row: the product's tagged units by status, condition and location.
// Adding units, QR labels, scanning and handover history stay on /company/equipment, which this
// panel opens already filtered to the product (`?product=<id>`).
import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  CONDITION_LABELS, UNIT_STATUS_LABELS, type EquipmentUnit, type UnitStatus,
} from '../../ai/b/advanced/advanced-models';

const STATUS_ORDER: UnitStatus[] = ['inStock', 'rented', 'maintenance', 'retired'];

@Component({
  selector: 'app-inventory-units-panel',
  imports: [RouterLink],
  template: `
    <section class="units" [id]="'units-' + productId()" [attr.aria-labelledby]="'units-title-' + productId()" (keydown.escape)="close.emit()">
      <div class="units-head">
        <h3 [id]="'units-title-' + productId()" tabindex="-1">Tracked units · {{ productName() }}</h3>
        <button type="button" class="btn btn-ghost btn-sm" (click)="close.emit()">Close</button>
      </div>

      @if (!units().length) {
        <p class="muted">
          No units of this product have an asset tag yet. Tag each physical item with a QR code to track where it is,
          its condition and who has it.
        </p>
      } @else {
        <ul class="counts" aria-label="Units by status">
          @for (s of counts(); track s.status) {
            <li [class.warn]="s.status === 'maintenance' && s.count > 0"><strong>{{ s.count }}</strong> {{ s.label }}</li>
          }
        </ul>
        @if (baseline() !== null && active() !== baseline()) {
          <p class="hint" role="note">
            {{ active() }} of {{ baseline() }} units in stock are tagged{{ active()! < baseline()! ? '. Tag the rest so every item can be traced.' : '. More units are tagged than the stock: retire the extra tags or update the stock.' }}
          </p>
        }
        <div class="table-wrap units-table" tabindex="0" role="region" [attr.aria-label]="'Units of ' + productName()">
          <table class="table">
            <thead>
              <tr><th scope="col">Asset tag</th><th scope="col">Status</th><th scope="col">Condition</th><th scope="col">Location</th></tr>
            </thead>
            <tbody>
              @for (u of shown(); track u.id) {
                <tr>
                  <th scope="row"><a class="tag" routerLink="/company/equipment" [queryParams]="{ tag: u.assetTag }">{{ u.assetTag }}</a></th>
                  <td>{{ statusLabels[u.status] }}</td>
                  <td [class.bad]="u.condition === 'worn' || u.condition === 'damaged'">{{ conditionLabels[u.condition] }}</td>
                  <td>{{ u.location || '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (units().length > shown().length) {
          <p class="muted">Showing {{ shown().length }} of {{ units().length }} units.</p>
        }
      }

      <div class="units-actions">
        <a class="btn btn-dark btn-sm" routerLink="/company/equipment" [queryParams]="{ product: productId() }">
          {{ units().length ? 'Manage units and QR labels' : 'Tag units with QR codes' }}
        </a>
      </div>
    </section>
  `,
  styleUrl: './inventory-units-panel.css',
})
export class InventoryUnitsPanel {
  readonly productId = input.required<string>();
  readonly productName = input('');
  /** This product's units, any status. */
  readonly units = input<EquipmentUnit[]>([]);
  /** The product's baseline stock, to compare with the tagged units. */
  readonly baseline = input<number | null>(null);
  readonly close = output<void>();

  protected readonly statusLabels = UNIT_STATUS_LABELS;
  protected readonly conditionLabels = CONDITION_LABELS;
  protected readonly counts = computed(() =>
    STATUS_ORDER.map((status) => ({ status, label: UNIT_STATUS_LABELS[status], count: this.units().filter((u) => u.status === status).length }))
      .filter((s) => s.count > 0 || s.status === 'inStock'),
  );
  /** Units that still exist physically (not retired). */
  protected readonly active = computed(() => this.units().filter((u) => u.status !== 'retired').length);
  protected readonly shown = computed(() =>
    // Units needing attention first (maintenance, then worn or damaged), then by tag.
    [...this.units()].sort((a, b) => attention(b) - attention(a) || a.assetTag.localeCompare(b.assetTag)).slice(0, 12),
  );
}

function attention(u: EquipmentUnit): number {
  if (u.status === 'maintenance') return 2;
  return u.status !== 'retired' && (u.condition === 'worn' || u.condition === 'damaged') ? 1 : 0;
}
