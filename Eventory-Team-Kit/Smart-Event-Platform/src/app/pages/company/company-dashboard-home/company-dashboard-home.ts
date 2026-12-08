import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { isValidDateRange } from '../../../utils/date-range';

interface DashboardMetric {
  label: string;
  source: string;
}

@Component({
  selector: 'app-company-dashboard-home',
  imports: [FormsModule, RouterLink],
  templateUrl: './company-dashboard-home.html',
  styleUrl: './company-dashboard-home.css',
})
export class CompanyDashboardHome {
  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly periodError = signal('');
  protected readonly selectedPeriod = signal('');
  protected readonly loading = signal(false);
  protected readonly loadError = signal(false);

  protected readonly metrics: DashboardMetric[] = [
    { label: 'إجمالي المبيعات', source: 'Orders API — P1' },
    { label: 'إيرادات التأجير', source: 'Rentals API — P2' },
    { label: 'المنتجات النشطة', source: 'Products API — P4' },
    { label: 'العناصر المؤجرة حاليًا', source: 'Rentals API — P2' },
    { label: 'الطلبات', source: 'Orders API — P1' },
    { label: 'الحجوزات', source: 'Bookings API — P3' },
    { label: 'الخدمات', source: 'Services API — P5' },
  ];

  protected applyPeriod(): void {
    const start = this.startDate();
    const end = this.endDate();
    if (!isValidDateRange(start, end)) {
      this.periodError.set('أدخل تاريخي بداية ونهاية صالحين، واجعل البداية قبل النهاية أو في اليوم نفسه.');
      this.selectedPeriod.set('');
      return;
    }

    this.periodError.set('');
    this.selectedPeriod.set(`${start} — ${end}`);
  }
}
