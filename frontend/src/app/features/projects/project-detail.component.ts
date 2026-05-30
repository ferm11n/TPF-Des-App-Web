import {
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ProjectsService } from './projects.service';
import { Project, ProjectStatus, UserRole } from '../../shared/models';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { ProjectTimeStatusComponent } from '../../shared/components/project-time-status/project-time-status.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { TaskListComponent } from '../tasks/task-list.component';
import { TaskBoardComponent } from '../tasks/task-board.component';
import { MilestoneListComponent } from '../milestones/milestone-list.component';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { HistoryListComponent } from '../../shared/components/history-list/history-list.component';

type ViewState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-project-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatIconModule,
    MatTabsModule,
    MatDialogModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    ProjectTimeStatusComponent,
    ErrorStateComponent,
    LoadingSkeletonComponent,
    TaskListComponent,
    TaskBoardComponent,
    MilestoneListComponent,
    AvatarComponent,
    HistoryListComponent,
  ],
  template: `
    @switch (state()) {
      @case ('loading') {
        <app-page-header eyebrow="Proyecto" title="Cargando...">
          <a routerLink="/app/proyectos" class="btn btn--ghost">
            <mat-icon>arrow_back</mat-icon> Volver
          </a>
        </app-page-header>
        <div class="card">
          <app-loading-skeleton [height]="20" width="220px"></app-loading-skeleton>
          <app-loading-skeleton [height]="14" width="60%" style="margin-top: 1rem;"></app-loading-skeleton>
        </div>
      }
      @case ('error') {
        <app-page-header eyebrow="Proyecto" title="No encontrado">
          <a routerLink="/app/proyectos" class="btn btn--ghost">
            <mat-icon>arrow_back</mat-icon> Volver
          </a>
        </app-page-header>
        <app-error-state
          title="No pudimos cargar el proyecto"
          description="Es posible que haya sido dado de baja o que no exista."
          (retry)="reload()"
        ></app-error-state>
      }
      @case ('ready') {
        @if (project(); as p) {
          <app-page-header eyebrow="Proyecto" [title]="p.name">
            <a routerLink="/app/proyectos" class="btn btn--ghost">
              <mat-icon>arrow_back</mat-icon> Volver
            </a>
            <a [routerLink]="['/app/proyectos', p.id, 'editar']" class="btn btn--ghost">
              <mat-icon>edit</mat-icon> Editar
            </a>
            @if (p.status === 'Activo') {
              <button type="button" class="btn btn--success" (click)="confirmComplete(p)">
                <mat-icon>check_circle</mat-icon> Marcar finalizado
              </button>
            }
            @if (canDeactivate()) {
              <button type="button" class="btn btn--danger" (click)="confirmRemove(p)">
                <mat-icon>delete_outline</mat-icon> Dar de baja
              </button>
            }
          </app-page-header>

          <section class="header-stats">
            <div class="stat">
              <span class="stat__label">Estado</span>
              <app-status-badge [status]="p.status"></app-status-badge>
            </div>
            <div class="stat">
              <span class="stat__label">Plazo</span>
              <app-project-time-status [target]="p.targetCompletionDate"></app-project-time-status>
            </div>
            <div class="stat">
              <span class="stat__label">Cliente</span>
              @if (p.client) {
                <a class="stat__link" [routerLink]="['/app/clientes', p.client.id]">
                  {{ p.client.name }}
                </a>
              } @else {
                <span class="stat__muted">Sin cliente</span>
              }
            </div>
          </section>

          <mat-tab-group class="tabs" animationDuration="0ms">
            <mat-tab label="Resumen">
              <div class="tab-content">
                <div class="grid">
                  <section class="card">
                    <h2 class="card__title">Información general</h2>
                    <dl class="kv">
                      <div class="kv__row">
                        <dt>Nombre</dt>
                        <dd>{{ p.name }}</dd>
                      </div>
                      <div class="kv__row">
                        <dt>Descripción</dt>
                        <dd>{{ p.description || '—' }}</dd>
                      </div>
                      <div class="kv__row">
                        <dt>Fecha objetivo</dt>
                        <dd>
                          {{ p.targetCompletionDate
                            ? (p.targetCompletionDate | date: 'dd/MM/yyyy')
                            : '—' }}
                        </dd>
                      </div>
                      @if (p.createdAt) {
                        <div class="kv__row">
                          <dt>Creado el</dt>
                          <dd>{{ p.createdAt | date: 'dd/MM/yyyy HH:mm' }}</dd>
                        </div>
                      }
                    </dl>
                  </section>

                  @if (p.client) {
                    <section class="card">
                      <h2 class="card__title">Cliente asignado</h2>
                      <a [routerLink]="['/app/clientes', p.client.id]" class="client-card">
                        <app-avatar
                          size="lg"
                          [avatarUrl]="null"
                          [username]="p.client.name"
                        ></app-avatar>
                        <div>
                          <p class="client-card__name">{{ p.client.name }}</p>
                          <p class="client-card__hint">Ver detalle →</p>
                        </div>
                      </a>
                    </section>
                  }
                </div>
              </div>
            </mat-tab>

            <mat-tab>
              <ng-template mat-tab-label>
                <span class="tab-label">
                  Tareas
                  <span class="tab-label__count">{{ p.tasks?.length ?? 0 }}</span>
                </span>
              </ng-template>
              <div class="tab-content">
                <app-task-board [projectId]="p.id"></app-task-board>
              </div>
            </mat-tab>

            <mat-tab label="Metas">
              <div class="tab-content">
                <app-milestone-list [projectId]="p.id"></app-milestone-list>
              </div>
            </mat-tab>

            <mat-tab label="Historial">
              <div class="tab-content">
                <app-history-list entityType="Project" [entityId]="p.id"></app-history-list>
              </div>
            </mat-tab>
          </mat-tab-group>
        }
      }
    }
  `,
  styleUrls: ['./project-detail.component.scss'],
})
export class ProjectDetailComponent {
  private readonly projectsService = inject(ProjectsService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<ViewState>('loading');
  readonly project = signal<Project | null>(null);
  readonly canDeactivate = computed(() =>
    this.auth.hasRole([UserRole.ADMIN, UserRole.MANAGER]),
  );

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.load(id);
    else this.state.set('error');
  }

  reload(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.load(id);
  }

  confirmComplete(project: Project): void {
    const data: ConfirmDialogData = {
      title: '¿Marcar como finalizado?',
      message: `El proyecto "${project.name}" se marcará como Finalizado.`,
      confirmLabel: 'Marcar finalizado',
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) this.complete(project);
      });
  }

  confirmRemove(project: Project): void {
    const data: ConfirmDialogData = {
      title: '¿Dar de baja este proyecto?',
      message: `El proyecto "${project.name}" pasará a estado Baja.`,
      confirmLabel: 'Dar de baja',
      destructive: true,
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) this.remove(project);
      });
  }

  private load(id: string): void {
    this.state.set('loading');
    this.projectsService
      .getById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (project) => {
          this.project.set(project);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  private complete(project: Project): void {
    this.projectsService
      .complete(project.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.notify.success(`Proyecto "${project.name}" finalizado.`);
          this.project.set(updated);
        },
        error: () => {},
      });
  }

  private remove(project: Project): void {
    this.projectsService
      .remove(project.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notify.success(`Proyecto "${project.name}" dado de baja.`);
          this.router.navigate(['/app/proyectos']);
        },
        error: () => {},
      });
  }
}
