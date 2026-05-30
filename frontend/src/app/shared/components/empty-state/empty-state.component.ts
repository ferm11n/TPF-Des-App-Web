import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  template: `
    <div class="empty">
      <div class="empty__icon">
        <ng-content select="[icon]"></ng-content>
      </div>
      <h3 class="empty__title">{{ title }}</h3>
      @if (description) {
        <p class="empty__desc">{{ description }}</p>
      }
      <div class="empty__actions">
        <ng-content></ng-content>
      </div>
    </div>
  `,
  styles: [`
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 4rem 1.5rem;
      background: var(--bg-surface);
      border: 1px dashed var(--border-strong);
      border-radius: var(--radius-lg);
      min-height: 280px;

      &__icon {
        width: 56px;
        height: 56px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--radius-pill);
        background: var(--bg-elevated);
        color: var(--accent-hover);
        margin-bottom: 1rem;
      }
      &__title {
        font-size: 1.1rem;
        font-weight: 600;
        color: var(--text);
        margin: 0 0 0.4rem;
      }
      &__desc {
        color: var(--text-muted);
        font-size: 0.95rem;
        max-width: 420px;
        line-height: 1.55;
        margin: 0 0 1.25rem;
      }
      &__actions {
        display: inline-flex;
        gap: 0.75rem;
      }
    }
  `],
})
export class EmptyStateComponent {
  @Input({ required: true }) title!: string;
  @Input() description?: string;
}
