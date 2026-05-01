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
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ClientsService } from './clients.service';
import { Client, UserRole } from '../../shared/models';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { HistoryListComponent } from '../../shared/components/history-list/history-list.component';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog.component';

type ViewState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-client-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatIconModule,
    MatDialogModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    ErrorStateComponent,
    LoadingSkeletonComponent,
    HistoryListComponent,
  ],
  template: `
    @switch (state()) {
      @case ('loading') {
        <app-page-header eyebrow="Cliente" title="Cargando...">
          <a routerLink="/app/clientes" class="btn btn--ghost">
            <mat-icon>arrow_back</mat-icon>
            Volver
          </a>
        </app-page-header>
        <div class="card">
          <app-loading-skeleton [height]="20" width="220px"></app-loading-skeleton>
          <app-loading-skeleton [height]="14" width="60%" style="margin-top: 1rem;"></app-loading-skeleton>
        </div>
      }
      @case ('error') {
        <app-page-header eyebrow="Cliente" title="No encontrado">
          <a routerLink="/app/clientes" class="btn btn--ghost">
            <mat-icon>arrow_back</mat-icon>
            Volver
          </a>
        </app-page-header>
        <app-error-state
          title="No pudimos cargar el cliente"
          description="Es posible que haya sido dado de baja o que no tengas acceso."
          (retry)="reload()"
        ></app-error-state>
      }
      @case ('ready') {
        @if (client(); as c) {
          <app-page-header [eyebrow]="'Cliente'" [title]="c.name">
            <a routerLink="/app/clientes" class="btn btn--ghost">
              <mat-icon>arrow_back</mat-icon>
              Volver
            </a>
            <a [routerLink]="['/app/clientes', c.id, 'editar']" class="btn btn--ghost">
              <mat-icon>edit</mat-icon>
              Editar
            </a>
            @if (canDeactivate()) {
              <button type="button" class="btn btn--danger" (click)="confirmRemove(c)">
                <mat-icon>delete_outline</mat-icon>
                Dar de baja
              </button>
            }
          </app-page-header>

          <div class="grid">
            <section class="card">
              <header class="card__head">
                <h2 class="card__title">Información general</h2>
                <app-status-badge [status]="c.status"></app-status-badge>
              </header>
              <dl class="kv">
                <div class="kv__row">
                  <dt>Nombre</dt>
                  <dd>{{ c.name }}</dd>
                </div>
                <div class="kv__row">
                  <dt>Estado</dt>
                  <dd>{{ c.status }}</dd>
                </div>
                @if (c.createdAt) {
                  <div class="kv__row">
                    <dt>Creado el</dt>
                    <dd>{{ c.createdAt | date: 'dd/MM/yyyy HH:mm' }}</dd>
                  </div>
                }
              </dl>
            </section>

            <section class="card">
              <header class="card__head">
                <h2 class="card__title">Contactos</h2>
                <span class="card__count">{{ c.contacts.length }}</span>
              </header>
              @if (c.contacts.length === 0) {
                <p class="card__empty">Este cliente todavía no tiene contactos cargados.</p>
              } @else {
                <ul class="contacts">
                  @for (contact of c.contacts; track contact.id || contact.value) {
                    <li class="contacts__item">
                      <mat-icon class="contacts__icon" [attr.data-tone]="contact.type">
                        {{ contact.type === 'email' ? 'mail' : 'call' }}
                      </mat-icon>
                      <div>
                        <p class="contacts__type">{{ contact.type === 'email' ? 'Email' : 'Teléfono' }}</p>
                        <p class="contacts__value">{{ contact.value }}</p>
                      </div>
                    </li>
                  }
                </ul>
              }
            </section>

            <section class="card card--span">
              <header class="card__head">
                <h2 class="card__title">Proyectos vinculados</h2>
                <span class="card__count">{{ c.projects?.length ?? 0 }}</span>
              </header>
              @if ((c.projects?.length ?? 0) === 0) {
                <p class="card__empty">Este cliente todavía no tiene proyectos asociados.</p>
              } @else {
                <ul class="projects">
                  @for (p of c.projects; track p.id) {
                    <li class="projects__item">
                      <a [routerLink]="['/app/proyectos', p.id]" class="projects__link">
                        <span class="projects__name">{{ p.name }}</span>
                        <app-status-badge [status]="p.status"></app-status-badge>
                      </a>
                    </li>
                  }
                </ul>
              }
            </section>

            <section class="card card--span">
              <header class="card__head">
                <h2 class="card__title">Historial de cambios</h2>
              </header>
              <app-history-list entityType="Client" [entityId]="c.id"></app-history-list>
            </section>
          </div>
        }
      }
    }
  `,
  styleUrls: ['./client-detail.component.scss'],
})
export class ClientDetailComponent {
  private readonly clientsService = inject(ClientsService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<ViewState>('loading');
  readonly client = signal<Client | null>(null);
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

  confirmRemove(client: Client): void {
    const data: ConfirmDialogData = {
      title: '¿Dar de baja este cliente?',
      message:
        client.projects && client.projects.length > 0
          ? `Atención: este cliente tiene ${client.projects.length} proyecto(s) vinculado(s). El backend rechazará la baja mientras existan proyectos asociados.`
          : `El cliente "${client.name}" pasará a estado Baja y dejará de aparecer en los listados.`,
      confirmLabel: 'Dar de baja',
      destructive: true,
    };

    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) this.remove(client);
      });
  }

  private load(id: string): void {
    this.state.set('loading');
    this.clientsService
      .getById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (client) => {
          this.client.set(client);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  private remove(client: Client): void {
    this.clientsService
      .remove(client.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notify.success(`Cliente "${client.name}" dado de baja correctamente.`);
          this.router.navigate(['/app/clientes']);
        },
        error: () => {},
      });
  }
}
