import { Component, computed, Input, signal } from '@angular/core';
import { calculateTimeMetrics } from '../../pipes/time-remaining.pipe';

type Tone = 'ok' | 'urgent' | 'late' | 'none';

@Component({
  selector: 'app-project-time-status',
  standalone: true,
  template: `
    <span class="ts" [attr.data-tone]="tone()">
      <span class="ts__dot"></span>
      {{ label() }}
    </span>
  `,
  styles: [`
    .ts {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.22rem 0.65rem;
      border-radius: var(--radius-pill);
      font-size: 0.78rem;
      font-weight: 600;
      letter-spacing: 0.01em;
      border: 1px solid transparent;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .ts__dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
    }
    .ts[data-tone='ok'] {
      background: rgba(16, 185, 129, 0.1);
      color: #6ee7b7;
      border-color: rgba(16, 185, 129, 0.28);
      .ts__dot { background: #10b981; }
    }
    .ts[data-tone='urgent'] {
      background: rgba(245, 158, 11, 0.12);
      color: #fcd34d;
      border-color: rgba(245, 158, 11, 0.32);
      .ts__dot { background: #f59e0b; box-shadow: 0 0 8px #f59e0b; }
    }
    .ts[data-tone='late'] {
      background: rgba(239, 68, 68, 0.12);
      color: #fca5a5;
      border-color: rgba(239, 68, 68, 0.32);
      .ts__dot { background: #ef4444; box-shadow: 0 0 8px #ef4444; }
    }
    .ts[data-tone='none'] {
      background: rgba(148, 163, 184, 0.1);
      color: var(--text-muted);
      border-color: var(--border-strong);
      .ts__dot { background: var(--text-dim); }
    }
  `],
})
export class ProjectTimeStatusComponent {
  private readonly _target = signal<string | Date | null | undefined>(null);

  @Input({ required: true })
  set target(value: string | Date | null | undefined) {
    this._target.set(value);
  }

  readonly metrics = computed(() => calculateTimeMetrics(this._target()));

  readonly tone = computed<Tone>(() => {
    const m = this.metrics();
    if (m.daysRemaining === null) return 'none';
    if (m.isDelayed) return 'late';
    if (m.isUrgent) return 'urgent';
    return 'ok';
  });

  readonly label = computed(() => {
    const m = this.metrics();
    if (m.daysRemaining === null) return 'Sin fecha objetivo';
    if (m.isDelayed) {
      const d = Math.abs(m.daysRemaining);
      return `Retrasado ${d} ${d === 1 ? 'día' : 'días'}`;
    }
    if (m.daysRemaining === 0) return 'Vence hoy';
    if (m.daysRemaining === 1) return 'Falta 1 día';
    return `Faltan ${m.daysRemaining} días`;
  });
}
