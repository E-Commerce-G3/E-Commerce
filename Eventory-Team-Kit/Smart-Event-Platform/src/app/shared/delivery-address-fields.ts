import { Component, input } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

export function createDeliveryAddressForm(builder: FormBuilder) {
  const required = [Validators.pattern(/\S/), Validators.required, Validators.maxLength(100)];
  return builder.nonNullable.group({
    city: ['', required],
    area: ['', required],
    street: ['', required],
    building: ['', required],
    instructions: ['', Validators.maxLength(250)],
  });
}

@Component({
  selector: 'app-delivery-address-fields',
  imports: [ReactiveFormsModule],
  // Eventory theme (2026-12-09): two columns on wider screens, instructions across both. Tokens only.
  styles: [`
    :host { display: block; }
    .address-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
    .address-fields > .field:last-child { grid-column: 1 / -1; }
    @media (max-width: 639px) { .address-fields { grid-template-columns: minmax(0, 1fr); } }
  `],
  template: `
    <div class="address-fields" [formGroup]="address()">
      @for (field of fields; track field.name) {
        @let control = address().controls[field.name];
        @let invalid = control.touched && control.invalid;
        <div class="field" [class.invalid]="invalid">
          <label [for]="field.name">{{ field.label }}</label>
          <input [id]="field.name" [formControlName]="field.name" [attr.autocomplete]="field.autocomplete"
            [required]="field.name !== 'instructions'" [maxlength]="field.name === 'instructions' ? 250 : 100"
            [attr.aria-invalid]="invalid" [attr.aria-describedby]="invalid ? field.name + '-error' : null">
          @if (invalid) {
            <p class="field-error" [id]="field.name + '-error'">Enter {{ field.label.toLowerCase() }}.</p>
          }
        </div>
      }
    </div>
  `,
})
export class DeliveryAddressFields {
  readonly address = input.required<ReturnType<typeof createDeliveryAddressForm>>();
  protected readonly fields = [
    { name: 'city', label: 'City', autocomplete: 'shipping address-level2' },
    { name: 'area', label: 'Area', autocomplete: 'shipping address-level3' },
    { name: 'street', label: 'Street', autocomplete: 'shipping address-line1' },
    { name: 'building', label: 'Building number', autocomplete: 'off' },
    { name: 'instructions', label: 'Delivery instructions (optional)', autocomplete: 'off' },
  ] as const;
}
