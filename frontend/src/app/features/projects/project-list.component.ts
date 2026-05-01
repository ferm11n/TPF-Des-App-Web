import {
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { writeQueryParam } from '../../shared/utils/url-state';
import { ProjectsService } from './projects.service';
import { Project, ProjectStatus, UserRole } from '../../shared/models';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { ExportService } from '../../core/services/export.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { ProjectTimeStatusComponent } from '../../shared/components/project-time-status/project-time-status.component';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog.component';

type LoadState = 'loading' | 'ready' | 'error';
type StatusFilter = 'all' | ProjectStatus;

@Component({
  selector: 'app-project-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatIconModule,
    MatDialogModule,
    PageHeaderComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    LoadingSkeletonComponent,
    StatusBadgeComponent,
    ProjectTimeStatusComponent,
    SpinnerComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Proyectos"
      title="Gestión de proyectos"
      subtitle="Seguimiento del avance, los plazos y las tareas asociadas."
    >
      @if (canExport()) {
        <button
          type="button"
          class="btn btn--ghost"
          (click)="exportCsv()"
          [disabled]="exporting()"
        >
          @if (exporting()) {
            <app-spinner [size]="16"></app-spinner>
            <span>Exportando...</span>
          } @else {
            <mat-icon>download</mat-icon>
            <span>Exportar CSV</span>
          }
        </button>
      }
      <a routerLink="/app/proyectos/nuevo" class="btn btn--primary">
        <mat-icon>add</mat-icon>
        Nuevo proyecto
      </a>
    </app-page-header>

    <div class="toolbar">
      <div class="search">
        <mat-icon class="search__icon">search</mat-icon>
        <input
          type="search"
          [(ngModel)]="search"
          placeholder="Buscar por nombre..."
          class="search__input"
          aria-label="Buscar proyectos"
        />
      </div>

      <div class="filters" role="tablist" aria-label="Filtrar por estado">
        @for (f of statusFilters; track f.value) {
          <button
            type="button"
            class="filter"
            [class.filter--active]="statusFilter() === f.value"
            (click)="setStatusFilter(f.value)"
            role="tab"
            [attr.aria-selected]="statusFilter() === f.value"
          >
            {{ f.label }}
          </button>
        }
      </div>

      <div class="toolbar__count">
        @if (state() === 'ready') {
          {{ filtered().length }} de {{ projects().length }}
          {{ projects().length === 1 ? 'proyecto' : 'proyectos' }}
        }
      </div>
    </div>

    @switch (state()) {
      @case ('loading') {
        <div class="skeletons">
          @for (i of [1, 2, 3, 4]; track i) {
            <div class="skel-row">
              <app-loading-skeleton [height]="20" width="220px"></app-loading-skeleton>
              <app-loading-skeleton [height]="14" width="60%"></app-loading-skeleton>
            </div>
          }
        </div>
      }
      @case ('error') {
        <app-error-state
          title="No pudimos cargar los proyectos"
          (retry)="load()"
        ></app-error-state>
      }
      @case ('ready') {
        @if (projects().length === 0) {
          <app-empty-state
            title="Aún no hay proyectos"
            description="Creá el primer proyecto para empezar a hacer seguimiento."
          >
            <mat-icon icon style="font-size: 28px; width: 28px; height: 28px;">folder_open</mat-icon>
            <a routerLink="/app/proyectos/nuevo" class="btn btn--primary">
              <mat-icon>add</mat-icon>
              Crear proyecto
            </a>
          </app-empty-state>
        } @else if (filtered().length === 0) {
          <app-empty-state
            title="Sin resultados"
            description="No encontramos proyectos que coincidan con los filtros."
          >
            <mat-icon icon style="font-size: 28px; width: 28px; height: 28px;">search_off</mat-icon>
          </app-empty-state>
        } @else {
          <div class="table-wrapper">
            <table class="table">
              <thead>
                <tr>
                  <th>Proyecto</th>
                  <th>Cliente</th>
                  <th>Estado</th>
                  <th>Plazo</th>
                  <th class="table__actions"></th>
                </tr>
              </thead>
              <tbody>
                @for (p of filtered(); track p.id) {
                  <tr (click)="goToDetail(p.id)">
                    <td data-label="Proyecto">
                      <div class="project-cell">
                        <span class="project-cell__icon">
                          <mat-icon>folder</mat-icon>
                        </span>
                        <div>
                          <p class="project-cell__name">{{ p.name }}</p>
                          @if (p.description) {
                            <p class="project-cell__desc">{{ p.description }}</p>
                          }
                        </div>
                      </div>
                    </td>
                    <td data-label="Cliente">
                      @if (p.client) {
                        <a
                          class="client-link"
                          [routerLink]="['/app/clientes', p.client.id]"
                          (click)="$event.stopPropagation()"
                        >
                          {{ p.client.name }}
                        </a>
                      } @else {
                        <span class="muted">Sin cliente</span>
                      }
                    </td>
                    <td data-label="Estado">
                      <app-status-badge [status]="p.status"></app-status-badge>
                    </td>
                    <td data-label="Plazo">
                      <app-project-time-status
                        [target]="p.targetCompletionDate"
                      ></app-project-time-status>
                    </td>
                    <td class="table__actions" (click)="$event.stopPropagation()">
                      <button
                        type="button"
                        class="icon-btn"
                        aria-label="Editar"
                        (click)="goToEdit(p.id)"
                      >
                        <mat-icon>edit</mat-icon>
                      </button>
                      @if (p.status === 'Activo') {
                        <button
                          type="button"
                          class="icon-btn icon-btn--success"
                          aria-label="Marcar como finalizado"
                          (click)="confirmComplete(p)"
                        >
                          <mat-icon>check_circle</mat-icon>
                        </button>
                      }
                      @if (canDeactivate()) {
                        <button
                          type="button"
                          class="icon-btn icon-btn--danger"
                          aria-label="Dar de baja"
                          (click)="confirmRemove(p)"
                        >
                          <mat-icon>delete_outline</mat-icon>
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    }
  `,
  styleUrls: ['./project-list.component.scss'],
})
export class ProjectListComponent {
  private readonly projectsService = inject(ProjectsService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly exportService = inject(ExportService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<LoadState>('loading');
  readonly projects = signal<Project[]>([]);
  readonly searchValue = signal<string>('');
  readonly statusFilter = signal<StatusFilter>('all');

  readonly statusFilters: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: ProjectStatus.ACTIVE, label: 'Activos' },
    { value: ProjectStatus.COMPLETED, label: 'Finalizados' },
  ];

  readonly canDeactivate = computed(() =>
    this.auth.hasRole([UserRole.ADMIN, UserRole.MANAGER]),
  );

  readonly canExport = computed(() =>
    this.auth.hasRole([UserRole.ADMIN, UserRole.MANAGER]),
  );

  readonly exporting = signal<boolean>(false);

  readonly filtered = computed(() => {
    const term = this.searchValue().trim().toLowerCase();
    const status = this.statusFilter();
    return this.projects()
      .filter((p) => (status === 'all' ? true : p.status === status))
      .filter((p) => (!term ? true : p.name.toLowerCase().includes(term)));
  });

  get search(): string {
    return this.searchValue();
  }
  set search(value: string) {
    this.searchValue.set(value);
    writeQueryParam(this.router, this.route, { q: value });
  }

  setStatusFilter(value: StatusFilter): void {
    this.statusFilter.set(value);
    writeQueryParam(this.router, this.route, {
      status: value === 'all' ? null : value,
    });
  }

  constructor() {
    const params = this.route.snapshot.queryParamMap;
    const initialQ = params.get('q');
    if (initialQ) this.searchValue.set(initialQ);
    const initialStatus = params.get('status') as StatusFilter | null;
    if (initialStatus) this.statusFilter.set(initialStatus);
    this.load();
  }

  load(): void {
    this.state.set('loading');
    this.projectsService
      .list({ limit: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.projects.set(res.data);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  goToDetail(id: string): void {
    this.router.navigate(['/app/proyectos', id]);
  }

  goToEdit(id: string): void {
    this.router.navigate(['/app/proyectos', id, 'editar']);
  }

  confirmComplete(project: Project): void {
    const data: ConfirmDialogData = {
      title: '¿Marcar como finalizado?',
      message: `El proyecto "${project.name}" se marcará como Finalizado y dejará de aparecer en el filtro de Activos.`,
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
      message: `El proyecto "${project.name}" pasará a estado Baja y dejará de aparecer en los listados.`,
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

  private complete(project: Project): void {
    this.projectsService
      .complete(project.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.notify.success(`Proyecto "${project.name}" finalizado.`);
          this.projects.update((list) =>
            list.map((p) => (p.id === project.id ? updated : p)),
          );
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
          this.projects.update((list) => list.filter((p) => p.id !== project.id));
        },
        error: () => {},
      });
  }

  exportCsv(): void {
    const filename = `proyectos-${new Date().toISOString().slice(0, 10)}.csv`;
    this.exporting.set(true);
    this.exportService
      .downloadCsv('projects', filename)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.exporting.set(false);
          this.notify.success('Listado exportado.');
        },
        error: () => this.exporting.set(false),
      });
  }
}
