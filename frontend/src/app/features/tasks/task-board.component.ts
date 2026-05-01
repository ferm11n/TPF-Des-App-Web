import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Input,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  transferArrayItem,
} from '@angular/cdk/drag-drop';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { TasksService } from './tasks.service';
import { Task, TaskStatus, UserRole } from '../../shared/models';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog.component';

type LoadState = 'loading' | 'ready' | 'error';

const COLUMNS: Array<{ id: 'pending' | 'completed'; label: string; status: TaskStatus }> = [
  { id: 'pending', label: 'Pendiente', status: TaskStatus.PENDING },
  { id: 'completed', label: 'Finalizada', status: TaskStatus.COMPLETED },
];

@Component({
  selector: 'app-task-board',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CdkDropList,
    CdkDrag,
    MatIconModule,
    MatDialogModule,
    LoadingSkeletonComponent,
    ErrorStateComponent,
  ],
  template: `
    <div class="board">
      <header class="board__head">
        <h3 class="board__title">Tablero de tareas</h3>
        <form class="add-form" (ngSubmit)="addTask()" novalidate>
          <input
            type="text"
            class="add-form__input"
            placeholder="Nueva tarea (mínimo 3 caracteres)..."
            [(ngModel)]="newTaskDescription"
            name="newTaskDescription"
            [disabled]="adding()"
            maxlength="200"
            aria-label="Descripción nueva tarea"
          />
          <button
            type="submit"
            class="btn btn--primary add-form__btn"
            [disabled]="adding() || newTaskDescription.trim().length < 3"
          >
            <mat-icon>add</mat-icon>
            <span>{{ adding() ? 'Agregando...' : 'Agregar' }}</span>
          </button>
        </form>
      </header>

      @switch (state()) {
        @case ('loading') {
          <div class="columns">
            @for (col of columns; track col.id) {
              <div class="column">
                <header class="column__head">
                  <span class="column__label">{{ col.label }}</span>
                </header>
                <app-loading-skeleton [height]="48" width="100%"></app-loading-skeleton>
              </div>
            }
          </div>
        }
        @case ('error') {
          <app-error-state title="No pudimos cargar las tareas" (retry)="load()"></app-error-state>
        }
        @case ('ready') {
          <div class="columns">
            @for (col of columns; track col.id) {
              <div
                class="column"
                cdkDropList
                [id]="col.id"
                [cdkDropListData]="byStatus()[col.id]"
                [cdkDropListConnectedTo]="connectedTo(col.id)"
                (cdkDropListDropped)="onDrop($event)"
                [attr.data-col]="col.id"
              >
                <header class="column__head">
                  <span class="column__label">{{ col.label }}</span>
                  <span class="column__count">{{ byStatus()[col.id].length }}</span>
                </header>

                @if (byStatus()[col.id].length === 0) {
                  <p class="column__empty">
                    @if (col.id === 'pending') { Sin tareas pendientes. }
                    @else { Sin tareas finalizadas. }
                  </p>
                }

                @for (task of byStatus()[col.id]; track task.id) {
                  <div class="card" cdkDrag [cdkDragData]="task" [class.card--busy]="busyIds().has(task.id)">
                    <p class="card__desc">{{ task.description }}</p>
                    <div class="card__actions">
                      <button
                        type="button"
                        class="icon-btn icon-btn--danger"
                        aria-label="Dar de baja"
                        (click)="confirmRemove(task)"
                      >
                        <mat-icon>delete_outline</mat-icon>
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        }
      }
    </div>
  `,
  styleUrls: ['./task-board.component.scss'],
})
export class TaskBoardComponent {
  @Input() set projectId(value: string) {
    this._projectId.set(value);
  }

  private readonly tasksService = inject(TasksService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly columns = COLUMNS;
  private readonly _projectId = signal<string | null>(null);

  readonly state = signal<LoadState>('loading');
  readonly tasks = signal<Task[]>([]);
  readonly busyIds = signal<Set<string>>(new Set());
  readonly adding = signal(false);
  newTaskDescription = '';

  /** Mapa { pending: Task[], completed: Task[] } derivado del array. */
  readonly byStatus = computed<{ pending: Task[]; completed: Task[] }>(() => ({
    pending: this.tasks().filter((t) => t.status === TaskStatus.PENDING),
    completed: this.tasks().filter((t) => t.status === TaskStatus.COMPLETED),
  }));

  constructor() {
    effect(() => {
      if (this._projectId()) this.load();
    });
  }

  /** IDs de columnas a las que se puede arrastrar desde la actual (todas menos la propia). */
  connectedTo(currentId: string): string[] {
    return this.columns.map((c) => c.id).filter((id) => id !== currentId);
  }

  load(): void {
    const id = this._projectId();
    if (!id) return;
    this.state.set('loading');
    this.tasksService
      .list(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tasks) => {
          this.tasks.set(tasks);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  addTask(): void {
    const description = this.newTaskDescription.trim();
    const id = this._projectId();
    if (!description || !id || description.length < 3) return;

    this.adding.set(true);
    this.tasksService
      .create({ description, projectId: id })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (task) => {
          this.tasks.update((list) => [...list, task]);
          this.newTaskDescription = '';
          this.adding.set(false);
        },
        error: () => this.adding.set(false),
      });
  }

  /**
   * Handler de drop. Si la columna destino es distinta a la origen, cambia
   * el status de la tarea con optimistic update y rollback en error.
   */
  onDrop(event: CdkDragDrop<Task[]>): void {
    if (event.previousContainer === event.container) return; // mismo column → ignorar

    const task = event.item.data as Task;
    const targetCol = event.container.id as 'pending' | 'completed';
    const newStatus =
      targetCol === 'pending' ? TaskStatus.PENDING : TaskStatus.COMPLETED;
    const previousStatus = task.status;

    if (newStatus === previousStatus) return;

    // Optimistic update
    this.tasks.update((list) =>
      list.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t)),
    );
    this.markBusy(task.id, true);

    this.tasksService
      .update(task.id, { status: newStatus })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.markBusy(task.id, false),
        error: () => {
          // Rollback
          this.tasks.update((list) =>
            list.map((t) =>
              t.id === task.id ? { ...t, status: previousStatus } : t,
            ),
          );
          this.markBusy(task.id, false);
          this.notify.error('No pudimos cambiar el estado de la tarea.');
        },
      });
  }

  confirmRemove(task: Task): void {
    const data: ConfirmDialogData = {
      title: '¿Dar de baja la tarea?',
      message: `La tarea "${task.description}" pasará a estado Baja.`,
      confirmLabel: 'Dar de baja',
      destructive: true,
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) this.removeTask(task);
      });
  }

  private removeTask(task: Task): void {
    this.markBusy(task.id, true);
    this.tasksService
      .remove(task.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.tasks.update((list) => list.filter((t) => t.id !== task.id));
          this.notify.success('Tarea dada de baja.');
        },
        error: () => this.markBusy(task.id, false),
      });
  }

  private markBusy(id: string, busy: boolean): void {
    this.busyIds.update((set) => {
      const next = new Set(set);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}
