import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <div class="confirm">
      <h2 class="confirm__title">{{ data.title }}</h2>
      <p class="confirm__msg">{{ data.message }}</p>
      <div class="confirm__actions">
        <button type="button" class="btn btn--ghost" (click)="dialogRef.close(false)">
          {{ data.cancelLabel ?? 'Cancelar' }}
        </button>
        <button
          type="button"
          class="btn"
          [class.btn--danger]="data.destructive"
          [class.btn--primary]="!data.destructive"
          (click)="dialogRef.close(true)"
        >
          {{ data.confirmLabel ?? 'Confirmar' }}
        </button>
      </div>
    </div>
  `,
  styles: [`
    .confirm {
      padding: 1.5rem;
      min-width: 360px;
      max-width: 480px;

      &__title {
        font-size: 1.15rem;
        font-weight: 600;
        color: var(--text);
        margin: 0 0 0.6rem;
        letter-spacing: -0.01em;
      }
      &__msg {
        color: var(--text-muted);
        font-size: 0.95rem;
        line-height: 1.55;
        margin: 0 0 1.5rem;
      }
      &__actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.6rem;
      }
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.65rem 1.1rem;
      border: 1px solid transparent;
      border-radius: var(--radius-md);
      font-weight: 600;
      font-size: 0.9rem;
      cursor: pointer;
      transition: all 0.2s var(--ease);

      &--primary {
        background: var(--accent);
        color: white;
        border-color: rgba(255,255,255,0.06);
        box-shadow: var(--btn-primary-shadow);
        &:hover { background: var(--accent-hover); }
      }
      &--ghost {
        background: transparent;
        color: var(--text);
        border-color: var(--border-strong);
        &:hover { background: var(--bg-surface); }
      }
      &--danger {
        background: var(--danger);
        color: white;
        border-color: rgba(255,255,255,0.06);
        &:hover { background: #f87171; }
      }
    }
  `],
})
export class ConfirmDialogComponent {
  constructor(
    public dialogRef: MatDialogRef<ConfirmDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: ConfirmDialogData,
  ) {}
}
