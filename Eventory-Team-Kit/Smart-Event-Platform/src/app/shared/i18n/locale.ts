// Brief 31: Multi-Language & Multi-Currency Support. Agent A (taken over from B on 2026-12-09).
// English, Arabic and Russian (2026-12-11): a language other than English sets <html lang dir> (Arabic is RTL) and
// translates the whole site at runtime (language-boot.ts, translator.ts, dictionaries from scripts/i18n).
// Changing the language reloads the page.
// Currency: fixed, labelled rates.
// Prices in the catalog are in JOD; this converts them for display only. Payments stay in JOD.
import { Component, Injectable, Pipe, type PipeTransform, inject, input, signal } from '@angular/core';
import { LOCALE_KEY, savedLanguage } from './language-boot';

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
  { code: 'ar', label: 'العربية', available: true },
  { code: 'ru', label: 'Русский', available: true },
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

const KEY = LOCALE_KEY;

@Injectable({ providedIn: 'root' })
export class LocaleService {
  readonly language = signal<string>(savedLanguage());
  readonly currency = signal<Currency>(CURRENCIES[0]);

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      const c = CURRENCIES.find((x) => x.code === saved.currency);
      if (c) this.currency.set(c);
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

  /** Saves the choice and reloads, so the page starts in the new language and direction. */
  setLanguage(code: string) {
    if (code === this.language() || !LANGUAGES.some((l) => l.code === code && l.available)) return;
    this.language.set(code);
    this.save();
    location.reload();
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
    <div class="locale" [class.compact]="compact()" role="group" aria-label="Language and currency">
      <label>
        <span class="visually-hidden">Language</span>
        <!-- Each language is shown in its own name, so the translator leaves this list alone. -->
        <select translate="no" (change)="locale.setLanguage($any($event.target).value)" aria-label="Language · اللغة">
          @for (l of languages; track l.code) {<option [value]="l.code" [disabled]="!l.available" [selected]="l.code === locale.language()">{{ l.label }}</option>}
        </select>
      </label>
      <label>
        <span class="visually-hidden">Currency</span>
        <select (change)="locale.setCurrency($any($event.target).value)" aria-label="Display currency" [title]="note">
          @for (c of currencies; track c.code) {<option [value]="c.code" [selected]="c.code === locale.currency().code">{{ compact() ? c.code : c.label }}</option>}
        </select>
      </label>
    </div>
  `,
  styles: `
    .locale { display: inline-flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; max-inline-size: 100%; }
    label { min-inline-size: 0; max-inline-size: 100%; }
    select { max-inline-size: 100%; }
    select { font: inherit; font-size: var(--text-sm); padding: var(--space-1) var(--space-2); border-radius: var(--radius-md); border: 1px solid var(--border); background: var(--surface); color: inherit; }
    .compact select { min-block-size: 40px; padding-inline: var(--space-2); border-radius: var(--radius-pill); font-weight: 500; cursor: pointer; }
    select:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `,
})
export class LocaleSwitcher {
  /** Short currency codes (for the site header and menu). */
  readonly compact = input(false);
  protected readonly locale = inject(LocaleService);
  protected readonly languages = LANGUAGES;
  protected readonly currencies = CURRENCIES;
  protected readonly note = RATES_NOTE;
}

/** "Shown in USD for display only. You pay in JOD." Renders nothing while JOD is chosen. */
@Component({
  selector: 'app-currency-note',
  template: `
    @if (locale.currency().code !== 'JOD') {
      <p class="currency-note" role="note">Prices shown in {{ locale.currency().code }} at fixed rates, for display only. You pay in JOD.</p>
    }
  `,
  styles: `.currency-note { margin: 0; font-size: var(--text-sm); color: var(--muted); }`,
})
export class CurrencyNote {
  protected readonly locale = inject(LocaleService);
}
