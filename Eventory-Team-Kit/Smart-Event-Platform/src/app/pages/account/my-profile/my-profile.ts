import { Component, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-my-profile',
  imports: [FormsModule, RouterLink],
  templateUrl: './my-profile.html',
  styleUrl: './my-profile.css',
})
export class MyProfile {
  protected readonly profile = { name: '', email: '', phone: '' };
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly successMessage = signal('');
  protected readonly errorMessage = signal('');

  protected save(form: NgForm): void {
    this.successMessage.set('');
    this.errorMessage.set('');

    if (form.invalid) {
      form.form.markAllAsTouched();
      this.errorMessage.set('تحقق من الحقول المطلوبة قبل المتابعة.');
      return;
    }

    // P3 integration point: load/update this profile through ABD-01 using the
    // authenticated Firebase UID. Do not report success until the API confirms.
    this.errorMessage.set('لم يُحفظ شيء؛ يلزم تكامل P3 لتحديد Firebase UID وربط الملف بالحساب الحالي.');
  }
}
