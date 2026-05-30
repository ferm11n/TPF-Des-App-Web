import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Input,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MilestonesService } from './milestones.service';
import { Milestone, MilestoneStatus, UserRole } from '../../shared/models';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog.component';

type LoadState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-milestone-list',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    MatIconModule,
    MatDialogModule,
    LoadingSkeletonComponent,
    ErrorStateComponent,
  ],
  template: `
    <div class="milestones">
      <header class="milestones__head">
        <form class="add-form" (ngSubmit)="addMilestone()" novalidate>
          <input
            type="text"
            class="input"
            placeholder="Nombre de la meta"
            [(ngModel)]="newName"
            name="newName"
            [disabled]="adding()"
            maxlength="100"
            aria-label="Nombre nueva meta"
          />
          <input
            type="date"
            class="input"
            [(ngModel)]="newTargetDate"
            name="newTargetDate"
            [disabled]="adding()"
            aria-label="Fecha objetivo"
          />
          <button
            type="submit"
            class="btn btn--primary"
            [disabled]="adding() || newName.trim().length < 2"
          >
            <mat-icon>flag</mat-icon>
            <span>{{ adding() ? 'Creando...' : 'Crear meta' }}</span>
          </button>
        </form>
      </header>

      @switch (state()) {
        @case ('loading') {
          @for (i of [1, 2]; track i) {
            <app-loading-skeleton [height]="60" width="100%" style="margin-top: 0.6rem;"></app-loading-skeleton>
          }
        }
        @case ('error') {
          <app-error-state title="No pudimos cargar las metas" (retry)="load()"></app-error-state>
        }
        @case ('ready') {
          @if (milestones().length === 0) {
            <p class="empty">Todavía no hay metas para este proyecto.</p>
          } @else {
            <ul class="list">
              @for (m of milestones(); track m.id) {
                <li class="ms" [attr.data-status]="m.status">
                  <div class="ms__head">
                    <div class="ms__title-row">
                      <span class="ms__chip" [attr.data-status]="m.status">{{ m.status }}</span>
                      <h4 class="ms__name">{{ m.name }}</h4>
                    </div>
                    <div class="ms__meta">
                      @if (m.targetDate) {
                        <span class="ms__date">
                          <mat-icon>event</mat-icon>
                          {{ m.targetDate | date: 'dd/MM/yyyy' }}
                        </span>
                      }
                      <span class="ms__count">
                        {{ progress(m).done }}/{{ progress(m).total }} tareas
                      </span>
                    </div>
                  </div>
                  @if (m.description) {
                    <p class="ms__desc">{{ m.description }}</p>
                  }
                  <div class="ms__actions">
                    @if (m.status === 'Activa') {
                      <button type="button" class="btn btn--ghost" (click)="complete(m)">
                        <mat-icon>check_circle</mat-icon>
                        Cumplir
                      </button>
                    }
                    @if (canRemove()) {
                      <button type="button" class="btn btn--ghost btn--danger" (click)="confirmRemove(m)">
                        <mat-icon>delete_outline</mat-icon>
                        Dar de baja
                      </button>
                    }
                  </div>
                </li>
              }
            </ul>
          }
        }
      }
    </div>
  `,
  styles: [`
    .milestones { display: flex; flex-direction: column; gap: 1rem; }
    .add-form {
      display: grid;
      grid-template-columns: 2fr 1fr auto;
      gap: 0.5rem;
      align-items: center;

      @media (max-width: 640px) {
        grid-template-columns: 1fr;
      }
    }
    .input {
      padding: 0.55rem 0.8rem;
      background: var(--bg-base);
      border: 1px solid var(--border-strong);
      border-radius: var(--radius-md);
      color: var(--text);
      font-size: 0.92rem;

      &:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
    }
    .empty { color: var(--text-muted); padding: 1rem; text-align: center; }
    .list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.6rem; }
    .ms {
      background: var(--bg-base);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 0.85rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;

      &[data-status='Cumplida'] { border-left: 3px solid #10b981; }
      &[data-status='Activa']   { border-left: 3px solid #0ea5e9; }
    }
    .ms__head { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.6rem; }
    .ms__title-row { display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; }
    .ms__name { margin: 0; font-size: 0.98rem; font-weight: 600; color: var(--text); }
    .ms__chip {
      padding: 0.15rem 0.5rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 600;
      &[data-status='Activa']   { background: rgba(14,165,233,0.12); color: #0ea5e9; }
      &[data-status='Cumplida'] { background: rgba(16,185,129,0.12); color: #10b981; }
    }
    .ms__meta { display: flex; gap: 0.8rem; align-items: center; color: var(--text-muted); font-size: 0.85rem; }
    .ms__date { display: inline-flex; align-items: center; gap: 0.2rem; }
    .ms__date mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .ms__desc { margin: 0; color: var(--text-muted); font-size: 0.88rem; }
    .ms__actions { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.4rem 0.8rem;
      font-size: 0.85rem;
      border-radius: var(--radius-md);
      border: 1px solid transparent;
      background: transparent;
      color: var(--text);
      cursor: pointer;
      font-weight: 500;
      &--primary {
        background: var(--accent);
        color: white;
        font-weight: 600;
        &:hover:not(:disabled) { background: var(--accent-hover); }
        &:disabled { opacity: 0.5; cursor: not-allowed; }
      }
      &--ghost {
        border-color: var(--border-strong);
        &:hover { background: var(--bg-surface); }
      }
      &--danger:hover {
        background: var(--danger);
        color: white;
        border-color: var(--danger);
      }
    }
  `],
})
export class MilestoneListComponent {
  @Input() set projectId(value: string) {
    this._projectId.set(value);
  }

  private readonly milestonesService = inject(MilestonesService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _projectId = signal<string | null>(null);

  readonly state = signal<LoadState>('loading');
  readonly milestones = signal<Milestone[]>([]);
  readonly adding = signal(false);

  newName = '';
  newTargetDate = '';

  readonly canRemove = computed(() =>
    this.auth.hasRole([UserRole.ADMIN, UserRole.MANAGER]),
  );

  constructor() {
    effect(() => {
      if (this._projectId()) this.load();
    });
  }

  load(): void {
    const id = this._projectId();
    if (!id) return;
    this.state.set('loading');
    this.milestonesService
      .listByProject(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.milestones.set(list);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  addMilestone(): void {
    const id = this._projectId();
    const name = this.newName.trim();
    if (!id || name.length < 2) return;

    this.adding.set(true);
    this.milestonesService
      .create(id, {
        name,
        targetDate: this.newTargetDate || undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (m) => {
          this.milestones.update((list) => [...list, m]);
          this.newName = '';
          this.newTargetDate = '';
          this.adding.set(false);
          this.notify.success('Meta creada.');
        },
        error: () => this.adding.set(false),
      });
  }

  complete(m: Milestone): void {
    this.milestonesService
      .complete(m.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.milestones.update((list) =>
            list.map((x) => (x.id === m.id ? updated : x)),
          );
          this.notify.success('Meta cumplida.');
        },
        error: () => {},
      });
  }

  confirmRemove(m: Milestone): void {
    const data: ConfirmDialogData = {
      title: '¿Dar de baja la meta?',
      message: `La meta "${m.name}" pasará a Baja. Las tareas asociadas conservan su contenido pero quedan sin meta.`,
      confirmLabel: 'Dar de baja',
      destructive: true,
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) this.removeMilestone(m);
      });
  }

  private removeMilestone(m: Milestone): void {
    this.milestonesService
      .remove(m.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.milestones.update((list) =>
            list.filter((x) => x.id !== m.id),
          );
          this.notify.success('Meta dada de baja.');
        },
        error: () => {},
      });
  }

  progress(m: Milestone): { done: number; total: number } {
    const tasks = m.tasks ?? [];
    return {
      done: tasks.filter((t) => t.status === 'Finalizado').length,
      total: tasks.length,
    };
  }
}
