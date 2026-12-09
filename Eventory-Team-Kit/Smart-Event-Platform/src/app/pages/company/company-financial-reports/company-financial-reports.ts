import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { isValidDateRange } from '../../../utils/date-range';

@Component({
  selector: 'app-company-financial-reports',
  imports: [FormsModule, RouterLink],
  templateUrl: './company-financial-reports.html',
  styleUrl: './company-financial-reports.css',
})
export class CompanyFinancialReports {
  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly selectedPeriod = signal('');
  protected readonly periodError = signal('');
  protected readonly loading = signal(false);
  protected readonly loadError = signal(false);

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
