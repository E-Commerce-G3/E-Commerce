// Brief 31: Multi-Language & Multi-Currency Support. Agent A (taken over from B on 2026-12-09).
// Ghaith's decision: English only for now, with the language switcher in place, and fixed, labelled currency rates.
// Prices in the catalog are in JOD; this converts them for display only. Payments stay in JOD.
import { Component, Injectable, Pipe, type PipeTransform, inject, signal } from '@angular/core';

export interface Language {
  code: string;
  label: string;
  available: boolean;
}

export interface Currency {
  code: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  label: string;
  /** Units of this currency per 1 JOD. Fixed rates, not live. */
  perJod: number;
}

export const LANGUAGES: Language[] = [
  { code: 'en', label: 'English', available: true },
  { code: 'ar', label: 'العربية (coming later)', available: false },
];

/** Fixed rates set on 2026-12-09 (JOD is pegged to USD at about 1.41). Display only. */
export const CURRENCIES: Currency[] = [
  { code: 'JOD', label: 'JOD · Jordanian dinar', perJod: 1 },
  { code: 'USD', label: 'USD · US dollar', perJod: 1.41 },
  { code: 'EUR', label: 'EUR · Euro', perJod: 1.3 },
  { code: 'SAR', label: 'SAR · Saudi riyal', perJod: 5.29 },
  { code: 'AED', label: 'AED · UAE dirham', perJod: 5.18 },
];
export const RATES_NOTE = 'Fixed rates from 9 Dec 2026, for display only. You pay in JOD.';

const KEY = 'eventory.locale';

@Injectable({ providedIn: 'root' })
export class LocaleService {
  readonly language = signal('en');
  readonly currency = signal<Currency>(CURRENCIES[0]);

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      const c = CURRENCIES.find((x) => x.code === saved.currency);
      if (c) this.currency.set(c);
      if (LANGUAGES.some((l) => l.code === saved.language && l.available)) this.language.set(saved.language);
    } catch {
      /* defaults */
    }
  }

  setCurrency(code: string) {
    const c = CURRENCIES.find((x) => x.code === code);
    if (c) {
      this.currency.set(c);
      this.save();
    }
  }

  setLanguage(code: string) {
    if (LANGUAGES.some((l) => l.code === code && l.available)) {
      this.language.set(code);
      this.save();
    }
  }

  /** A JOD amount in the chosen currency, e.g. "21.15 USD". */
  format(jod: number): string {
    const c = this.currency();
    const v = jod * c.perJod;
    return `${v.toLocaleString('en-US', { maximumFractionDigits: c.code === 'JOD' ? 3 : 2 })} ${c.code}`;
  }

  /** Rewrites every "N JOD" in a text into the chosen currency (with the JOD price kept in brackets). */
  convertText(text: string): string {
    if (this.currency().code === 'JOD' || !text) return text;
    return text.replace(/(\d[\d,]*(?:\.\d+)?)\s?JOD/g, (_, n: string) => {
      const jod = Number(n.replace(/,/g, ''));
      return Number.isFinite(jod) ? `${this.format(jod)} (${n} JOD)` : `${n} JOD`;
    });
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ language: this.language(), currency: this.currency().code }));
    } catch {
      /* blocked storage */
    }
  }
}

/** `{{ '15 JOD' | money }}` → "21.15 USD (15 JOD)" when USD is chosen. Impure so it follows the switcher. */
@Pipe({ name: 'money', pure: false })
export class MoneyPipe implements PipeTransform {
  private readonly locale = inject(LocaleService);
  transform(value: string | number | null | undefined): string {
    if (value === null || value === undefined) return '';
    return typeof value === 'number' ? this.locale.format(value) : this.locale.convertText(value);
  }
}

/** The language and currency switcher. */
@Component({
  selector: 'app-locale-switcher',
  template: `
    <div class="locale" role="group" aria-label="Language and currency">
      <label>
        <span class="visually-hidden">Language</span>
        <select (change)="locale.setLanguage($any($event.target).value)" aria-label="Language">
          @for (l of languages; track l.code) {<option [value]="l.code" [disabled]="!l.available" [selected]="l.code === locale.language()">{{ l.label }}</option>}
        </select>
      </label>
      <label>
        <span class="visually-hidden">Currency</span>
        <select (change)="locale.setCurrency($any($event.target).value)" aria-label="Currency" [title]="note">
          @for (c of currencies; track c.code) {<option [value]="c.code" [selected]="c.code === locale.currency().code">{{ c.label }}</option>}
        </select>
      </label>
    </div>
  `,
  styles: `
    .locale { display: inline-flex; gap: var(--space-2); align-items: center; }
    select { font: inherit; font-size: var(--text-sm); padding: var(--space-1) var(--space-2); border-radius: var(--radius-md); border: 1px solid var(--border); background: var(--surface); color: inherit; }
    .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `,
})
export class LocaleSwitcher {
  protected readonly locale = inject(LocaleService);
  protected readonly languages = LANGUAGES;
  protected readonly currencies = CURRENCIES;
  protected readonly note = RATES_NOTE;
}
