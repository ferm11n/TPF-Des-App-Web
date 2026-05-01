import {
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/services/auth.service';
import { ClientsService } from '../clients/clients.service';
import { ProjectsService } from '../projects/projects.service';
import { TasksService } from '../tasks/tasks.service';
import {
  Client,
  ClientStatus,
  Project,
  ProjectStatus,
  Task,
} from '../../shared/models';
import { calculateTimeMetrics } from '../../shared/pipes/time-remaining.pipe';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { ProjectTimeStatusComponent } from '../../shared/components/project-time-status/project-time-status.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';

type LoadState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatIconModule,
    PageHeaderComponent,
    LoadingSkeletonComponent,
    ErrorStateComponent,
    ProjectTimeStatusComponent,
    StatusBadgeComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Inicio"
      [title]="'Hola, ' + (auth.user()?.username ?? '')"
      subtitle="Panorama general de tu operación. Clientes, proyectos y vencimientos en un solo lugar."
    ></app-page-header>

    @switch (state()) {
      @case ('loading') {
        <div class="kpi-grid">
          @for (i of [1,2,3,4]; track i) {
            <div class="kpi-card">
              <app-loading-skeleton [height]="14" width="60%"></app-loading-skeleton>
              <app-loading-skeleton [height]="32" width="40%" style="margin-top: 0.6rem;"></app-loading-skeleton>
            </div>
          }
        </div>
      }
      @case ('error') {
        <app-error-state
          title="No pudimos cargar el dashboard"
          (retry)="load()"
        ></app-error-state>
      }
      @case ('ready') {
        <section class="kpi-grid">
          <a routerLink="/app/clientes" class="kpi-card kpi-card--clickable">
            <div class="kpi-card__head">
              <span class="kpi-card__label">Clientes activos</span>
              <span class="kpi-card__icon" data-tone="blue">
                <mat-icon>groups</mat-icon>
              </span>
            </div>
            <p class="kpi-card__value">{{ kpiActiveClients() }}</p>
          </a>

          <a routerLink="/app/proyectos" class="kpi-card kpi-card--clickable">
            <div class="kpi-card__head">
              <span class="kpi-card__label">Proyectos activos</span>
              <span class="kpi-card__icon" data-tone="blue">
                <mat-icon>folder_open</mat-icon>
              </span>
            </div>
            <p class="kpi-card__value">{{ kpiActiveProjects() }}</p>
          </a>

          <div class="kpi-card">
            <div class="kpi-card__head">
              <span class="kpi-card__label">Tareas pendientes</span>
              <span class="kpi-card__icon" data-tone="cyan">
                <mat-icon>checklist</mat-icon>
              </span>
            </div>
            <p class="kpi-card__value">{{ kpiPendingTasks() }}</p>
          </div>

          <div class="kpi-card" [class.kpi-card--alert]="kpiDelayedProjects() > 0">
            <div class="kpi-card__head">
              <span class="kpi-card__label">Proyectos retrasados</span>
              <span class="kpi-card__icon" [attr.data-tone]="kpiDelayedProjects() > 0 ? 'red' : 'muted'">
                <mat-icon>schedule</mat-icon>
              </span>
            </div>
            <p class="kpi-card__value">{{ kpiDelayedProjects() }}</p>
          </div>
        </section>

        <section class="lists-grid">
          <article class="list-card">
            <header class="list-card__head">
              <h2 class="list-card__title">Próximos vencimientos</h2>
              <a routerLink="/app/proyectos" class="list-card__link">Ver todos →</a>
            </header>
            @if (upcoming().length === 0) {
              <p class="list-card__empty">No hay proyectos con fecha objetivo cargada.</p>
            } @else {
              <ul class="proj-list">
                @for (p of upcoming(); track p.id) {
                  <li>
                    <a [routerLink]="['/app/proyectos', p.id]" class="proj-list__item">
                      <div class="proj-list__main">
                        <p class="proj-list__name">{{ p.name }}</p>
                        @if (p.client) {
                          <p class="proj-list__sub">{{ p.client.name }}</p>
                        }
                      </div>
                      <app-project-time-status
                        [target]="p.targetCompletionDate"
                      ></app-project-time-status>
                    </a>
                  </li>
                }
              </ul>
            }
          </article>

          <article class="list-card">
            <header class="list-card__head">
              <h2 class="list-card__title">Proyectos recientes</h2>
              <a routerLink="/app/proyectos" class="list-card__link">Ver todos →</a>
            </header>
            @if (recent().length === 0) {
              <p class="list-card__empty">Aún no hay proyectos creados.</p>
            } @else {
              <ul class="proj-list">
                @for (p of recent(); track p.id) {
                  <li>
                    <a [routerLink]="['/app/proyectos', p.id]" class="proj-list__item">
                      <div class="proj-list__main">
                        <p class="proj-list__name">{{ p.name }}</p>
                        @if (p.client) {
                          <p class="proj-list__sub">{{ p.client.name }}</p>
                        }
                      </div>
                      <app-status-badge [status]="p.status"></app-status-badge>
                    </a>
                  </li>
                }
              </ul>
            }
          </article>
        </section>
      }
    }
  `,
  styleUrls: ['./dashboard.component.scss'],
})
export class DashboardComponent {
  protected readonly auth = inject(AuthService);
  private readonly clientsService = inject(ClientsService);
  private readonly projectsService = inject(ProjectsService);
  private readonly tasksService = inject(TasksService);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<LoadState>('loading');
  readonly clients = signal<Client[]>([]);
  readonly projects = signal<Project[]>([]);
  readonly tasks = signal<Task[]>([]);

  readonly kpiActiveClients = computed(
    () => this.clients().filter((c) => c.status === ClientStatus.ACTIVE).length,
  );

  readonly kpiActiveProjects = computed(
    () =>
      this.projects().filter((p) => p.status === ProjectStatus.ACTIVE).length,
  );

  readonly kpiPendingTasks = computed(() => this.tasks().length);

  readonly kpiDelayedProjects = computed(
    () =>
      this.projects().filter(
        (p) =>
          p.status === ProjectStatus.ACTIVE &&
          calculateTimeMetrics(p.targetCompletionDate).isDelayed,
      ).length,
  );

  /**
   * Top 5 proyectos activos con fecha objetivo, ordenados por proximidad
   * (los retrasados aparecen primero porque tienen daysRemaining negativo).
   */
  readonly upcoming = computed(() =>
    this.projects()
      .filter(
        (p) =>
          p.status === ProjectStatus.ACTIVE && !!p.targetCompletionDate,
      )
      .map((p) => ({
        project: p,
        days: calculateTimeMetrics(p.targetCompletionDate).daysRemaining ?? 0,
      }))
      .sort((a, b) => a.days - b.days)
      .slice(0, 5)
      .map((x) => x.project),
  );

  /**
   * Top 5 proyectos más recientes (independiente de status).
   */
  readonly recent = computed(() =>
    [...this.projects()]
      .sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
      })
      .slice(0, 5),
  );

  constructor() {
    this.load();
  }

  load(): void {
    this.state.set('loading');
    forkJoin({
      clients: this.clientsService.list({ limit: 100 }),
      projects: this.projectsService.list({ limit: 100 }),
      tasks: this.tasksService.list(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ clients, projects, tasks }) => {
          this.clients.set(clients.data);
          this.projects.set(projects.data);
          this.tasks.set(tasks);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }
}
