import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-error-state',
  standalone: true,
  template: `
    <div class="error">
      <div class="error__icon">!</div>
      <h3 class="error__title">{{ title }}</h3>
      @if (description) {
        <p class="error__desc">{{ description }}</p>
      }
      <button type="button" class="error__btn" (click)="retry.emit()">
        {{ retryLabel }}
      </button>
    </div>
  `,
  styles: [`
    .error {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 4rem 1.5rem;
      background: var(--bg-surface);
      border: 1px solid rgba(239, 68, 68, 0.25);
      border-radius: var(--radius-lg);
      min-height: 280px;

      &__icon {
        width: 56px;
        height: 56px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--radius-pill);
        background: rgba(239, 68, 68, 0.12);
        color: #fca5a5;
        font-weight: 700;
        font-size: 1.5rem;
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
      &__btn {
        background: var(--accent);
        color: white;
        border: 1px solid rgba(255,255,255,0.06);
        border-radius: var(--radius-md);
        padding: 0.7rem 1.25rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.2s var(--ease);

        &:hover { background: var(--accent-hover); }
      }
    }
  `],
})
export class ErrorStateComponent {
  @Input() title = 'Algo salió mal';
  @Input() description?: string = 'No pudimos cargar la información. Intentá de nuevo.';
  @Input() retryLabel = 'Reintentar';
  @Output() retry = new EventEmitter<void>();
}
