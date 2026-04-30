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

type TaskFilter = 'all' | 'pending' | 'completed';
type LoadState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-task-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatDialogModule,
    LoadingSkeletonComponent,
    ErrorStateComponent,
  ],
  template: `
    <div class="task-list">
      <header class="task-list__head">
        <div class="filters" role="tablist" aria-label="Filtrar tareas">
          @for (f of filters; track f.value) {
            <button
              type="button"
              class="filter"
              [class.filter--active]="filter() === f.value"
              (click)="filter.set(f.value)"
              role="tab"
              [attr.aria-selected]="filter() === f.value"
            >
              {{ f.label }}
              <span class="filter__count">{{ counts()[f.value] }}</span>
            </button>
          }
        </div>
      </header>

      @switch (state()) {
        @case ('loading') {
          <div class="skeletons">
            @for (i of [1, 2, 3]; track i) {
              <app-loading-skeleton [height]="48" width="100%"></app-loading-skeleton>
            }
          </div>
        }
        @case ('error') {
          <app-error-state
            title="No pudimos cargar las tareas"
            (retry)="load()"
          ></app-error-state>
        }
        @case ('ready') {
          @if (filtered().length === 0) {
            <p class="empty">
              @if (filter() === 'pending') { No hay tareas pendientes. }
              @else if (filter() === 'completed') { Aún no hay tareas finalizadas. }
              @else { Todavía no hay tareas en este proyecto. }
            </p>
          } @else {
            <ul class="tasks">
              @for (task of filtered(); track task.id) {
                <li class="task" [class.task--done]="task.status === 'Finalizado'">
                  <button
                    type="button"
                    class="task__check"
                    [class.task__check--done]="task.status === 'Finalizado'"
                    [attr.aria-label]="task.status === 'Finalizado' ? 'Reabrir tarea' : 'Marcar como finalizada'"
                    [disabled]="busyIds().has(task.id)"
                    (click)="toggleStatus(task)"
                  >
                    @if (task.status === 'Finalizado') {
                      <mat-icon>check</mat-icon>
                    }
                  </button>

                  <span class="task__desc">{{ task.description }}</span>

                  @if (canDeactivate()) {
                    <button
                      type="button"
                      class="task__remove"
                      aria-label="Dar de baja tarea"
                      [disabled]="busyIds().has(task.id)"
                      (click)="confirmRemove(task)"
                    >
                      <mat-icon>delete_outline</mat-icon>
                    </button>
                  }
                </li>
              }
            </ul>
          }

          <form class="add-row" (ngSubmit)="addTask()">
            <span class="add-row__plus">
              <mat-icon>add</mat-icon>
            </span>
            <input
              type="text"
              [(ngModel)]="newTaskDescription"
              name="newTaskDescription"
              placeholder="Agregar tarea... (Enter para confirmar)"
              class="add-row__input"
              [disabled]="adding()"
              maxlength="500"
            />
            @if (adding()) {
              <span class="add-row__spinner">Agregando...</span>
            }
          </form>
        }
      }
    </div>
  `,
  styleUrls: ['./task-list.component.scss'],
})
export class TaskListComponent {
  private readonly tasksService = inject(TasksService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _projectId = signal<string | null>(null);

  @Input({ required: true })
  set projectId(id: string) {
    this._projectId.set(id);
  }

  readonly state = signal<LoadState>('loading');
  readonly tasks = signal<Task[]>([]);
  readonly filter = signal<TaskFilter>('all');
  readonly adding = signal<boolean>(false);
  readonly busyIds = signal<Set<string>>(new Set());

  readonly newTaskDescriptionSignal = signal<string>('');
  get newTaskDescription(): string {
    return this.newTaskDescriptionSignal();
  }
  set newTaskDescription(value: string) {
    this.newTaskDescriptionSignal.set(value);
  }

  readonly filters: { value: TaskFilter; label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'pending', label: 'Pendientes' },
    { value: 'completed', label: 'Finalizadas' },
  ];

  readonly canDeactivate = computed(() =>
    this.auth.hasRole([UserRole.ADMIN, UserRole.MANAGER]),
  );

  readonly counts = computed(() => {
    const list = this.tasks();
    return {
      all: list.length,
      pending: list.filter((t) => t.status === TaskStatus.PENDING).length,
      completed: list.filter((t) => t.status === TaskStatus.COMPLETED).length,
    };
  });

  readonly filtered = computed(() => {
    const f = this.filter();
    const list = this.tasks();
    if (f === 'all') return list;
    if (f === 'pending') return list.filter((t) => t.status === TaskStatus.PENDING);
    return list.filter((t) => t.status === TaskStatus.COMPLETED);
  });

  constructor() {
    // Recargar cuando cambie el projectId
    effect(() => {
      const id = this._projectId();
      if (id) this.load();
    });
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

  toggleStatus(task: Task): void {
    const next =
      task.status === TaskStatus.COMPLETED
        ? TaskStatus.PENDING
        : TaskStatus.COMPLETED;

    // Optimistic update
    this.tasks.update((list) =>
      list.map((t) => (t.id === task.id ? { ...t, status: next } : t)),
    );
    this.markBusy(task.id, true);

    this.tasksService
      .update(task.id, { status: next })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.markBusy(task.id, false),
        error: () => {
          // Revert
          this.tasks.update((list) =>
            list.map((t) =>
              t.id === task.id ? { ...t, status: task.status } : t,
            ),
          );
          this.markBusy(task.id, false);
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
