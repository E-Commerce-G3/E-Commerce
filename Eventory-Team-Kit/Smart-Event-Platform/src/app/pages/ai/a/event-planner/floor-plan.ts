// To-scale SVG floor plan for the venue layout optimizer (brief 17). Units are metres.
import { Component, computed, input } from '@angular/core';

export interface PlanElement {
  kind: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const FILL: Record<string, string> = {
  stage: 'color-mix(in oklab, var(--fg), transparent 70%)',
  screen: 'var(--fg-2)',
  'dance-floor': 'var(--warn)',
  aisle: 'transparent',
  entrance: 'var(--success)',
  exit: 'var(--success)',
};

@Component({
  selector: 'app-floor-plan',
  template: `
    <figure class="plan">
      <svg [attr.viewBox]="viewBox()" role="img" [attr.aria-label]="'Floor plan, ' + length() + ' by ' + width() + ' metres'">
        <rect x="0" y="0" [attr.width]="length()" [attr.height]="width()" class="room" />
        @for (e of elements(); track $index) {
          <g>
            <rect [attr.x]="e.x" [attr.y]="e.y" [attr.width]="e.w" [attr.height]="e.h" [attr.rx]="0.15"
              [style.fill]="fill(e.kind)" [class.aisle]="e.kind === 'aisle'" class="el">
              <title>{{ e.label }} ({{ e.w }} × {{ e.h }} m)</title>
            </rect>
            @if (e.w > 1.5 && e.h > 0.6) {
              <text [attr.x]="e.x + e.w / 2" [attr.y]="e.y + e.h / 2" [attr.font-size]="fontSize(e)" dominant-baseline="middle" text-anchor="middle">{{ e.label }}</text>
            }
          </g>
        }
      </svg>
      <figcaption class="body-meta">{{ length() }} m × {{ width() }} m, drawn to scale. Hover a block for its size.</figcaption>
    </figure>
  `,
  styles: `
    .plan { margin: 0; }
    svg { inline-size: 100%; block-size: auto; max-block-size: 520px; background: var(--bg); }
    .room { fill: var(--surface); stroke: var(--fg); stroke-width: 0.08; }
    .el { stroke: var(--border); stroke-width: 0.05; fill-opacity: 0.85; }
    .el:not([style*='var']) { fill: var(--surface-warm); }
    .aisle { stroke-dasharray: 0.3 0.2; stroke: var(--muted); }
    text { fill: var(--fg); font-family: var(--font-body); pointer-events: none; }
  `,
})
export class FloorPlan {
  readonly length = input.required<number>();
  readonly width = input.required<number>();
  readonly elements = input<PlanElement[]>([]);
  protected readonly viewBox = computed(() => `-0.5 -0.5 ${this.length() + 1} ${this.width() + 1}`);

  protected fill(kind: string): string {
    return FILL[kind] ?? 'var(--surface-warm)';
  }

  protected fontSize(e: PlanElement): number {
    return Math.max(0.28, Math.min(0.7, e.h / 3, (e.w / Math.max(e.label.length, 1)) * 1.6));
  }
}
