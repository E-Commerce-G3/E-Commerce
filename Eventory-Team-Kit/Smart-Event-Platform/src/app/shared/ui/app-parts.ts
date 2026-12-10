import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { IconName, UiIcon } from './icon';

/** Modal: centred dialog on desktop, bottom sheet on mobile. */
@Component({
  selector: 'ui-sheet',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-sheet', '(document:keydown.escape)': 'open() && closed.emit()' },
  template: `
    @if (open()) {
      <div class="backdrop" (click)="closed.emit()"></div>
      <section class="dialog" [class.lg]="size() === 'lg'" role="dialog" aria-modal="true" [attr.aria-label]="title()">
        <header class="head">
          <button type="button" class="close" aria-label="Close" (click)="closed.emit()"><ui-icon name="close" [size]="16" /></button>
          <h2>{{ title() }}</h2>
          <span aria-hidden="true"></span>
        </header>
        <div class="body"><ng-content /></div>
        <footer class="foot"><ng-content select="[sheetFoot]" /></footer>
      </section>
    }
  `,
  styles: [`
    :host { display: contents; }
    .backdrop { position: fixed; inset: 0; z-index: 90; background: rgba(0, 0, 0, 0.5); animation: fade var(--motion-base) var(--ease-standard); }
    .dialog {
      position: fixed; inset-block-start: 50%; inset-inline-start: 50%; z-index: 91; translate: -50% -50%;
      display: flex; flex-direction: column; inline-size: min(100% - 32px, 640px); max-block-size: min(100% - 64px, 860px);
      border-radius: var(--radius-lg); background: var(--bg); box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);
      animation: rise var(--motion-base) var(--ease-standard);
    }
    .dialog.lg { inline-size: min(100% - 32px, 920px); }
    .head { display: grid; grid-template-columns: 32px 1fr 32px; align-items: center; padding: var(--space-4) var(--space-6); border-block-end: 1px solid var(--border); }
    .head h2 { margin: 0; text-align: center; font-size: var(--text-base); font-weight: 700; letter-spacing: 0; }
    .close { display: grid; place-items: center; inline-size: 32px; block-size: 32px; border: 0; border-radius: var(--radius-pill); background: none; color: var(--fg); cursor: pointer; }
    .close:hover { background: var(--surface-warm); }
    .body { flex: 1; overflow-y: auto; padding: var(--space-6); }
    .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); padding: var(--space-4) var(--space-6); border-block-start: 1px solid var(--border); }
    .foot:empty { display: none; }
    @keyframes fade { from { opacity: 0; } }
    @keyframes rise { from { opacity: 0; translate: -50% -46%; } }
    @media (max-width: 767px) {
      .dialog, .dialog.lg { inset-block: auto 0; inset-inline: 0; translate: none; inline-size: 100%; max-block-size: 92dvh; border-radius: var(--radius-lg) var(--radius-lg) 0 0; animation-name: up; }
      @keyframes up { from { transform: translateY(40px); opacity: 0; } }
    }
  `],
})
export class UiSheet {
  private readonly doc = inject(DOCUMENT);
  readonly open = input(false);
  readonly title = input('');
  readonly size = input<'md' | 'lg'>('md');
  readonly closed = output<void>();

  constructor() {
    effect(() => {
      this.doc.body.style.overflow = this.open() ? 'hidden' : '';
    });
  }
}

/** Dashboard / app page header: title, description, actions. */
@Component({
  selector: 'ui-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-page-header' },
  template: `
    <div class="meta"><ng-content select="[headerMeta]" /></div>
    <div class="row">
      <div class="text">
        <h1>{{ title() }}</h1>
        @if (description()) {
          <p>{{ description() }}</p>
        }
      </div>
      <div class="actions"><ng-content /></div>
    </div>
  `,
  styles: [`
    :host { display: grid; gap: var(--space-2); margin-block-end: var(--space-8); }
    .meta:empty, .actions:empty { display: none; }
    .row { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
    h1 { margin: 0; font-size: var(--text-2xl); font-weight: 700; letter-spacing: var(--tracking-display); }
    p { margin: var(--space-1) 0 0; color: var(--muted); }
    .actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  `],
})
export class UiPageHeader {
  readonly title = input.required<string>();
  readonly description = input('');
}

/** KPI tile. */
@Component({
  selector: 'ui-stat',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-stat' },
  template: `
    <div class="top">
      <span class="label">{{ label() }}</span>
      @if (icon()) {
        <span class="icon"><ui-icon [name]="icon()!" [size]="18" /></span>
      }
    </div>
    <span class="value">{{ value() }}</span>
    @if (hint()) {
      <span class="hint">{{ hint() }}</span>
    }
  `,
  styles: [`
    :host { display: grid; gap: var(--space-2); padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg); }
    .top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
    .label { color: var(--muted); font-size: var(--text-sm); font-weight: 500; }
    .icon { display: grid; place-items: center; inline-size: 32px; block-size: 32px; border-radius: var(--radius-pill); background: var(--surface-warm); color: var(--fg); }
    .value { font-size: var(--text-2xl); font-weight: 700; letter-spacing: var(--tracking-display); line-height: 1.1; }
    .hint { color: var(--muted); font-size: var(--text-xs); }
  `],
})
export class UiStat {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly hint = input('');
  readonly icon = input<IconName | null>(null);
}

/** Checkout / booking progress. */
@Component({
  selector: 'ui-steps',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-steps' },
  template: `
    <ol>
      @for (s of steps(); track s; let i = $index) {
        <li [class.done]="i < current()" [class.current]="i === current()" [attr.aria-current]="i === current() ? 'step' : null">
          <span class="dot">
            @if (i < current()) {
              <ui-icon name="check" [size]="14" />
            } @else {
              {{ i + 1 }}
            }
          </span>
          <span class="lbl">{{ s }}</span>
        </li>
      }
    </ol>
  `,
  styles: [`
    :host { display: block; }
    ol { display: flex; align-items: center; gap: var(--space-3); margin: 0; padding: 0; list-style: none; }
    li { display: flex; align-items: center; gap: var(--space-2); color: var(--muted); font-size: var(--text-sm); font-weight: 500; }
    li + li::before { content: ''; inline-size: 32px; block-size: 1px; background: var(--border); margin-inline-end: var(--space-1); }
    .dot { display: grid; place-items: center; inline-size: 24px; block-size: 24px; border: 1px solid var(--border); border-radius: var(--radius-pill); font-size: var(--text-xs); font-weight: 600; }
    li.current { color: var(--fg); }
    li.current .dot { border-color: var(--fg); background: var(--fg); color: var(--bg); }
    li.done { color: var(--fg); }
    li.done .dot { border-color: var(--fg); }
    @media (max-width: 479px) { li:not(.current) .lbl { display: none; } li + li::before { inline-size: 16px; } }
  `],
})
export class UiSteps {
  readonly steps = input.required<string[]>();
  readonly current = input(0);
}
