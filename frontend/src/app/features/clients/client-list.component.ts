import {
  Component,
  computed,
  inject,
  signal,
  DestroyRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { writeQueryParam } from '../../shared/utils/url-state';
import { ClientsService } from './clients.service';
import { Client, ContactType, UserRole } from '../../shared/models';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { ExportService } from '../../core/services/export.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';

type LoadState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-client-list',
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
    SpinnerComponent,
    AvatarComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Clientes"
      title="Gestión de clientes"
      subtitle="Listado, búsqueda y administración de tus clientes activos."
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
      <a routerLink="/app/clientes/nuevo" class="btn btn--primary">
        <mat-icon>add</mat-icon>
        Nuevo cliente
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
          aria-label="Buscar clientes"
        />
      </div>
      <div class="toolbar__count">
        @if (state() === 'ready') {
          {{ filtered().length }} de {{ clients().length }} {{ clients().length === 1 ? 'cliente' : 'clientes' }}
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
          title="No pudimos cargar los clientes"
          description="Revisá tu conexión y reintentá. Si el problema persiste, contactá soporte."
          (retry)="load()"
        ></app-error-state>
      }
      @case ('ready') {
        @if (filtered().length === 0 && clients().length === 0) {
          <app-empty-state
            title="Aún no hay clientes"
            description="Creá el primer cliente para empezar a organizar tus proyectos."
          >
            <mat-icon icon style="font-size: 28px; width: 28px; height: 28px;">groups</mat-icon>
            <a routerLink="/app/clientes/nuevo" class="btn btn--primary">
              <mat-icon>add</mat-icon>
              Crear cliente
            </a>
          </app-empty-state>
        } @else if (filtered().length === 0) {
          <app-empty-state
            title="Sin resultados"
            description="No encontramos clientes que coincidan con tu búsqueda."
          >
            <mat-icon icon style="font-size: 28px; width: 28px; height: 28px;">search_off</mat-icon>
          </app-empty-state>
        } @else {
          <div class="table-wrapper">
            <table class="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Contactos</th>
                  <th>Proyectos</th>
                  <th>Estado</th>
                  <th class="table__actions"></th>
                </tr>
              </thead>
              <tbody>
                @for (c of filtered(); track c.id) {
                  <tr (click)="goToDetail(c.id)">
                    <td data-label="Cliente">
                      <div class="client-cell">
                        <app-avatar
                          size="md"
                          [avatarUrl]="null"
                          [username]="c.name"
                        ></app-avatar>
                        <div>
                          <p class="client-cell__name">{{ c.name }}</p>
                        </div>
                      </div>
                    </td>
                    <td data-label="Contactos">
                      <div class="chips">
                        @for (contact of c.contacts.slice(0, 3); track contact.value) {
                          <span class="chip" [attr.data-tone]="contact.type">
                            <mat-icon>{{ contact.type === 'email' ? 'mail' : 'call' }}</mat-icon>
                            {{ contact.value }}
                          </span>
                        }
                        @if (c.contacts.length > 3) {
                          <span class="chip chip--more">+{{ c.contacts.length - 3 }}</span>
                        }
                        @if (c.contacts.length === 0) {
                          <span class="chip chip--empty">Sin contactos</span>
                        }
                      </div>
                    </td>
                    <td data-label="Proyectos">
                      <span class="projects-count">{{ c.projects?.length ?? 0 }}</span>
                    </td>
                    <td data-label="Estado">
                      <app-status-badge [status]="c.status"></app-status-badge>
                    </td>
                    <td class="table__actions" (click)="$event.stopPropagation()">
                      <button
                        type="button"
                        class="icon-btn"
                        aria-label="Editar"
                        (click)="goToEdit(c.id)"
                      >
                        <mat-icon>edit</mat-icon>
                      </button>
                      @if (canDeactivate()) {
                        <button
                          type="button"
                          class="icon-btn icon-btn--danger"
                          aria-label="Dar de baja"
                          (click)="confirmRemove(c)"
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
  styleUrls: ['./client-list.component.scss'],
})
export class ClientListComponent {
  private readonly clientsService = inject(ClientsService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly exportService = inject(ExportService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<LoadState>('loading');
  readonly clients = signal<Client[]>([]);
  readonly searchValue = signal<string>('');

  readonly filtered = computed(() => {
    const term = this.searchValue().trim().toLowerCase();
    if (!term) return this.clients();
    return this.clients().filter((c) => c.name.toLowerCase().includes(term));
  });

  readonly canDeactivate = computed(() =>
    this.auth.hasRole([UserRole.ADMIN, UserRole.MANAGER]),
  );

  readonly canExport = computed(() =>
    this.auth.hasRole([UserRole.ADMIN, UserRole.MANAGER]),
  );

  readonly exporting = signal<boolean>(false);

  // proxy para [(ngModel)] — sincroniza con query param ?q=
  get search(): string {
    return this.searchValue();
  }
  set search(value: string) {
    this.searchValue.set(value);
    writeQueryParam(this.router, this.route, { q: value });
  }

  constructor() {
    // Hidratar desde URL si ya viene un ?q=
    const initialQ = this.route.snapshot.queryParamMap.get('q');
    if (initialQ) this.searchValue.set(initialQ);
    this.load();
  }

  load(): void {
    this.state.set('loading');
    this.clientsService
      .list({ limit: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.clients.set(res.data);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  goToDetail(id: string): void {
    this.router.navigate(['/app/clientes', id]);
  }

  goToEdit(id: string): void {
    this.router.navigate(['/app/clientes', id, 'editar']);
  }

  confirmRemove(client: Client): void {
    const data: ConfirmDialogData = {
      title: '¿Dar de baja este cliente?',
      message: `El cliente "${client.name}" pasará a estado Baja y dejará de aparecer en los listados. Esta acción se puede revertir desde la base de datos si fuera necesario.`,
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

  private remove(client: Client): void {
    this.clientsService.remove(client.id).subscribe({
      next: () => {
        this.notify.success(`Cliente "${client.name}" dado de baja correctamente.`);
        this.clients.update((list) => list.filter((c) => c.id !== client.id));
      },
      // El error interceptor se encarga del toast del 409, 403, etc.
      error: () => {},
    });
  }

  exportCsv(): void {
    const filename = `clientes-${new Date().toISOString().slice(0, 10)}.csv`;
    this.exporting.set(true);
    this.exportService
      .downloadCsv('clients', filename)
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
