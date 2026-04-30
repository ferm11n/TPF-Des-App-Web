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
import { UsersService } from './users.service';
import { User, UserRole, UserStatus } from '../../shared/models';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';

type LoadState = 'loading' | 'ready' | 'error';

const ROLE_LABEL: Record<UserRole, string> = {
  [UserRole.ADMIN]: 'Administrador',
  [UserRole.MANAGER]: 'Manager',
  [UserRole.USER]: 'Usuario',
};

const ROLE_TONE: Record<UserRole, string> = {
  [UserRole.ADMIN]: 'admin',
  [UserRole.MANAGER]: 'manager',
  [UserRole.USER]: 'user',
};

@Component({
  selector: 'app-user-list',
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
    AvatarComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Administración"
      title="Usuarios del sistema"
      subtitle="Alta, edición y gestión de roles para los integrantes del equipo."
    >
      <a routerLink="/app/usuarios/nuevo" class="btn btn--primary">
        <mat-icon>add</mat-icon>
        Nuevo usuario
      </a>
    </app-page-header>

    <div class="toolbar">
      <div class="search">
        <mat-icon class="search__icon">search</mat-icon>
        <input
          type="search"
          [(ngModel)]="search"
          placeholder="Buscar por nombre de usuario..."
          class="search__input"
          aria-label="Buscar usuarios"
        />
      </div>
      <div class="toolbar__count">
        @if (state() === 'ready') {
          {{ filtered().length }} de {{ users().length }}
          {{ users().length === 1 ? 'usuario' : 'usuarios' }}
        }
      </div>
    </div>

    @switch (state()) {
      @case ('loading') {
        <div class="skeletons">
          @for (i of [1, 2, 3]; track i) {
            <div class="skel-row">
              <app-loading-skeleton [height]="20" width="220px"></app-loading-skeleton>
              <app-loading-skeleton [height]="14" width="60%"></app-loading-skeleton>
            </div>
          }
        </div>
      }
      @case ('error') {
        <app-error-state
          title="No pudimos cargar los usuarios"
          (retry)="load()"
        ></app-error-state>
      }
      @case ('ready') {
        @if (users().length === 0) {
          <app-empty-state
            title="Aún no hay usuarios"
            description="Creá el primer usuario para que pueda acceder al sistema."
          >
            <mat-icon icon style="font-size: 28px; width: 28px; height: 28px;">shield_person</mat-icon>
            <a routerLink="/app/usuarios/nuevo" class="btn btn--primary">
              <mat-icon>add</mat-icon>
              Crear usuario
            </a>
          </app-empty-state>
        } @else if (filtered().length === 0) {
          <app-empty-state
            title="Sin resultados"
            description="No encontramos usuarios que coincidan con tu búsqueda."
          >
            <mat-icon icon style="font-size: 28px; width: 28px; height: 28px;">search_off</mat-icon>
          </app-empty-state>
        } @else {
          <div class="table-wrapper">
            <table class="table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th class="table__actions"></th>
                </tr>
              </thead>
              <tbody>
                @for (u of filtered(); track u.id) {
                  <tr>
                    <td data-label="Usuario">
                      <div class="user-cell">
                        <app-avatar
                          size="md"
                          [avatarUrl]="u.avatarUrl"
                          [username]="u.username"
                          [role]="u.role"
                        ></app-avatar>
                        <div>
                          <p class="user-cell__name">
                            {{ u.username }}
                            @if (u.id === currentUserId()) {
                              <span class="user-cell__you">(vos)</span>
                            }
                          </p>
                        </div>
                      </div>
                    </td>
                    <td data-label="Rol">
                      <span class="role-chip" [attr.data-tone]="roleTone(u.role)">
                        {{ roleLabel(u.role) }}
                      </span>
                    </td>
                    <td data-label="Estado">
                      <app-status-badge [status]="u.status"></app-status-badge>
                    </td>
                    <td class="table__actions">
                      <button
                        type="button"
                        class="icon-btn"
                        aria-label="Editar"
                        (click)="goToEdit(u.id)"
                      >
                        <mat-icon>edit</mat-icon>
                      </button>
                      @if (canDeactivate(u)) {
                        <button
                          type="button"
                          class="icon-btn icon-btn--danger"
                          aria-label="Dar de baja"
                          (click)="confirmDeactivate(u)"
                        >
                          <mat-icon>person_off</mat-icon>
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
  styleUrls: ['./user-list.component.scss'],
})
export class UserListComponent {
  private readonly usersService = inject(UsersService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<LoadState>('loading');
  readonly users = signal<User[]>([]);
  readonly searchValue = signal<string>('');

  readonly currentUserId = computed(() => this.auth.user()?.id);

  readonly filtered = computed(() => {
    const term = this.searchValue().trim().toLowerCase();
    if (!term) return this.users();
    return this.users().filter((u) => u.username.toLowerCase().includes(term));
  });

  get search(): string {
    return this.searchValue();
  }
  set search(value: string) {
    this.searchValue.set(value);
    writeQueryParam(this.router, this.route, { q: value });
  }

  constructor() {
    const initialQ = this.route.snapshot.queryParamMap.get('q');
    if (initialQ) this.searchValue.set(initialQ);
    this.load();
  }

  load(): void {
    this.state.set('loading');
    this.usersService
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (users) => {
          this.users.set(users);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  goToEdit(id: string): void {
    this.router.navigate(['/app/usuarios', id, 'editar']);
  }

  /**
   * Solo se puede dar de baja a otros usuarios activos.
   * Nadie puede darse de baja a sí mismo (evita lockout accidental).
   */
  canDeactivate(user: User): boolean {
    return (
      user.status === UserStatus.ACTIVE && user.id !== this.currentUserId()
    );
  }

  confirmDeactivate(user: User): void {
    const data: ConfirmDialogData = {
      title: '¿Dar de baja este usuario?',
      message: `El usuario "${user.username}" pasará a estado Baja y dejará de poder iniciar sesión.`,
      confirmLabel: 'Dar de baja',
      destructive: true,
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) this.deactivate(user);
      });
  }

  private deactivate(user: User): void {
    this.usersService
      .deactivate(user.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.notify.success(`Usuario "${user.username}" dado de baja.`);
          // El backend en findAll filtra solo activos, así que removemos del listado
          this.users.update((list) => list.filter((u) => u.id !== updated.id));
        },
        error: () => {},
      });
  }

  roleLabel(role: UserRole): string {
    return ROLE_LABEL[role] ?? role;
  }

  roleTone(role: UserRole): string {
    return ROLE_TONE[role] ?? 'user';
  }
}
