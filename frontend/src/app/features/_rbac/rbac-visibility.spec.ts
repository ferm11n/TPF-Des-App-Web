/**
 * Tests de RBAC en los componentes de listados/detalles.
 *
 * Para cada uno de los 3 roles (admin, manager, user) verificamos que:
 *   - canDeactivate() devuelva el valor esperado
 *   - canExport() (donde aplica) devuelva el valor esperado
 *   - El template renderice (o no) los botones correspondientes
 *
 * Modelo de permisos del backend:
 *   - admin/manager: pueden hacer DELETE en clients/projects/tasks y exportar CSV
 *   - user:           solo lectura/edición; SIN baja, SIN export
 *   - admin:          además puede gestionar usuarios (POST/PUT /users)
 */
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { ClientListComponent } from '../clients/client-list.component';
import { ClientDetailComponent } from '../clients/client-detail.component';
import { ProjectListComponent } from '../projects/project-list.component';
import { ProjectDetailComponent } from '../projects/project-detail.component';
import { TaskListComponent } from '../tasks/task-list.component';
import { UserListComponent } from '../users/user-list.component';
import { AuthService } from '../../core/services/auth.service';
import {
  AuthUser,
  Client,
  ClientStatus,
  Project,
  ProjectStatus,
  User,
  UserRole,
  UserStatus,
} from '../../shared/models';
import { environment } from '../../../environments/environment';

function buildAuthMock(role: UserRole | null) {
  const user = signal<AuthUser | null>(
    role
      ? { id: 'me', username: role, status: UserStatus.ACTIVE, role }
      : null,
  );
  return {
    user: user.asReadonly(),
    role: signal<UserRole | null>(role).asReadonly(),
    hasRole: jest.fn((allowed: UserRole | UserRole[]) => {
      if (!role) return false;
      return Array.isArray(allowed) ? allowed.includes(role) : role === allowed;
    }),
    isAuthenticated: () => role !== null,
    logout: jest.fn(),
    token: signal<string | null>('fake.jwt.token'),
  };
}

function configureModule(role: UserRole, routeId: string | null = 'p-1') {
  const paramMap = { get: (k: string) => (k === 'id' ? routeId : null) };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      provideAnimations(),
      { provide: AuthService, useValue: buildAuthMock(role) },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap, queryParamMap: { get: () => null } } },
      },
    ],
  });
  return TestBed.inject(HttpTestingController);
}

const buildClient = (over: Partial<Client> = {}): Client => ({
  id: 'c-1',
  name: 'Acme',
  status: ClientStatus.ACTIVE,
  contacts: [],
  projects: [],
  ...over,
});

const buildProject = (over: Partial<Project> = {}): Project => ({
  id: 'p-1',
  name: 'P1',
  status: ProjectStatus.ACTIVE,
  tasks: [],
  ...over,
});

const buildUser = (over: Partial<User> = {}): User => ({
  id: 'u-1',
  username: 'someone',
  status: UserStatus.ACTIVE,
  role: UserRole.USER,
  ...over,
});

// =====================================================================
// ClientList
// =====================================================================
describe('RBAC — ClientList', () => {
  function create(role: UserRole) {
    const http = configureModule(role);
    const fixture = TestBed.createComponent(ClientListComponent);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/clients`)
      .flush({ data: [buildClient()], total: 1, page: 1, limit: 100 });
    fixture.detectChanges();
    return { fixture, http };
  }

  it('admin: ve botón "Dar de baja" y "Exportar CSV"', () => {
    const { fixture } = create(UserRole.ADMIN);
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
    expect(fixture.componentInstance.canExport()).toBe(true);
  });

  it('manager: ve botón "Dar de baja" y "Exportar CSV"', () => {
    const { fixture } = create(UserRole.MANAGER);
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
    expect(fixture.componentInstance.canExport()).toBe(true);
  });

  it('user: NO ve botón "Dar de baja" ni "Exportar CSV"', () => {
    const { fixture } = create(UserRole.USER);
    expect(fixture.componentInstance.canDeactivate()).toBe(false);
    expect(fixture.componentInstance.canExport()).toBe(false);

    // Verificar render: no aparece el ícono delete_outline
    const html = fixture.nativeElement.innerHTML as string;
    expect(html).not.toContain('delete_outline');
    expect(html).not.toContain('Exportar CSV');
  });
});

// =====================================================================
// ClientDetail
// =====================================================================
describe('RBAC — ClientDetail', () => {
  function create(role: UserRole) {
    const http = configureModule(role, 'c-1');
    const fixture = TestBed.createComponent(ClientDetailComponent);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/clients/c-1`).flush(buildClient());
    fixture.detectChanges();
    return { fixture };
  }

  it('admin: canDeactivate true', () => {
    const { fixture } = create(UserRole.ADMIN);
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
  });

  it('manager: canDeactivate true', () => {
    const { fixture } = create(UserRole.MANAGER);
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
  });

  it('user: canDeactivate false (no aparece botón de baja)', () => {
    const { fixture } = create(UserRole.USER);
    expect(fixture.componentInstance.canDeactivate()).toBe(false);
    const html = fixture.nativeElement.innerHTML as string;
    expect(html).not.toContain('Dar de baja');
  });
});

// =====================================================================
// ProjectList
// =====================================================================
describe('RBAC — ProjectList', () => {
  function create(role: UserRole) {
    const http = configureModule(role);
    const fixture = TestBed.createComponent(ProjectListComponent);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/projects`)
      .flush({ data: [buildProject()], total: 1, page: 1, limit: 100 });
    fixture.detectChanges();
    return { fixture };
  }

  it('admin: canDeactivate y canExport true', () => {
    const { fixture } = create(UserRole.ADMIN);
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
    expect(fixture.componentInstance.canExport()).toBe(true);
  });

  it('manager: canDeactivate y canExport true', () => {
    const { fixture } = create(UserRole.MANAGER);
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
    expect(fixture.componentInstance.canExport()).toBe(true);
  });

  it('user: canDeactivate false, canExport false', () => {
    const { fixture } = create(UserRole.USER);
    expect(fixture.componentInstance.canDeactivate()).toBe(false);
    expect(fixture.componentInstance.canExport()).toBe(false);
  });
});

// =====================================================================
// ProjectDetail
// =====================================================================
describe('RBAC — ProjectDetail', () => {
  function create(role: UserRole) {
    const http = configureModule(role, 'p-1');
    const fixture = TestBed.createComponent(ProjectDetailComponent);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/projects/p-1`).flush(buildProject());
    fixture.detectChanges();
    // El TaskList hijo dispara su propio fetch
    http.expectOne((r) => r.url === `${environment.apiUrl}/tasks`).flush([]);
    return { fixture };
  }

  it('admin: canDeactivate true', () => {
    const { fixture } = create(UserRole.ADMIN);
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
  });

  it('manager: canDeactivate true', () => {
    const { fixture } = create(UserRole.MANAGER);
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
  });

  it('user: canDeactivate false', () => {
    const { fixture } = create(UserRole.USER);
    expect(fixture.componentInstance.canDeactivate()).toBe(false);
    const html = fixture.nativeElement.innerHTML as string;
    expect(html).not.toContain('Dar de baja');
  });
});

// =====================================================================
// TaskList (inline en project detail)
// =====================================================================
describe('RBAC — TaskList', () => {
  function create(role: UserRole) {
    const http = configureModule(role);
    const fixture = TestBed.createComponent(TaskListComponent);
    fixture.componentInstance.projectId = 'p-1';
    fixture.detectChanges();
    http.expectOne((r) => r.url === `${environment.apiUrl}/tasks`).flush([]);
    fixture.detectChanges();
    return { fixture };
  }

  it('admin: canDeactivate true', () => {
    const { fixture } = create(UserRole.ADMIN);
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
  });

  it('manager: canDeactivate true', () => {
    const { fixture } = create(UserRole.MANAGER);
    expect(fixture.componentInstance.canDeactivate()).toBe(true);
  });

  it('user: canDeactivate false', () => {
    const { fixture } = create(UserRole.USER);
    expect(fixture.componentInstance.canDeactivate()).toBe(false);
  });
});

// =====================================================================
// UserList — solo admin debería entrar (lo bloquea el roleGuard antes
// pero igual verificamos que el botón "dar de baja" se muestre/oculte
// y que NUNCA se pueda dar de baja al propio usuario)
// =====================================================================
describe('RBAC — UserList', () => {
  function create(role: UserRole) {
    const http = configureModule(role);
    const fixture = TestBed.createComponent(UserListComponent);
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/users`).flush([
      buildUser({ id: 'me', username: role }),
      buildUser({ id: 'other', username: 'otro' }),
    ]);
    fixture.detectChanges();
    return { fixture };
  }

  it('canDeactivate(otro usuario activo) = true', () => {
    const { fixture } = create(UserRole.ADMIN);
    expect(
      fixture.componentInstance.canDeactivate(
        buildUser({ id: 'other', status: UserStatus.ACTIVE }),
      ),
    ).toBe(true);
  });

  it('canDeactivate(yo mismo) = false (anti-lockout)', () => {
    const { fixture } = create(UserRole.ADMIN);
    expect(
      fixture.componentInstance.canDeactivate(
        buildUser({ id: 'me', status: UserStatus.ACTIVE }),
      ),
    ).toBe(false);
  });

  it('canDeactivate(usuario inactivo) = false', () => {
    const { fixture } = create(UserRole.ADMIN);
    expect(
      fixture.componentInstance.canDeactivate(
        buildUser({ id: 'other', status: UserStatus.INACTIVE }),
      ),
    ).toBe(false);
  });
});
