import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { AppShellComponent } from './app-shell.component';
import { AuthService } from '../services/auth.service';
import { AuthUser, UserRole, UserStatus } from '../../shared/models';

/**
 * Stub de AuthService que permite controlar usuario y rol desde los tests.
 */
function buildAuthMock(role: UserRole | null) {
  const user = signal<AuthUser | null>(
    role
      ? {
          id: 'u-1',
          username: role,
          status: UserStatus.ACTIVE,
          role,
        }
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
  };
}

function setup(role: UserRole | null) {
  const authMock = buildAuthMock(role);
  TestBed.configureTestingModule({
    imports: [AppShellComponent],
    providers: [
      provideRouter([]),
      provideAnimations(),
      { provide: AuthService, useValue: authMock },
    ],
  });
  return { authMock };
}

describe('AppShellComponent — visibilidad por rol', () => {
  it('admin ve los 4 ítems del sidebar (Dashboard, Clientes, Proyectos, Usuarios)', () => {
    setup(UserRole.ADMIN);
    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();

    const items = fixture.componentInstance.navItems();
    expect(items.map((i) => i.label)).toEqual([
      'Dashboard',
      'Clientes',
      'Proyectos',
      'Usuarios',
    ]);
  });

  it('manager NO ve "Usuarios"', () => {
    setup(UserRole.MANAGER);
    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();

    const items = fixture.componentInstance.navItems();
    expect(items.map((i) => i.label)).toEqual([
      'Dashboard',
      'Clientes',
      'Proyectos',
    ]);
    expect(items.find((i) => i.label === 'Usuarios')).toBeUndefined();
  });

  it('user NO ve "Usuarios"', () => {
    setup(UserRole.USER);
    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();

    const items = fixture.componentInstance.navItems();
    expect(items.find((i) => i.label === 'Usuarios')).toBeUndefined();
  });

  it('roleLabel devuelve la etiqueta humana correcta', () => {
    setup(UserRole.ADMIN);
    let fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.roleLabel()).toBe('Administrador');

    TestBed.resetTestingModule();
    setup(UserRole.MANAGER);
    fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.roleLabel()).toBe('Manager');

    TestBed.resetTestingModule();
    setup(UserRole.USER);
    fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.roleLabel()).toBe('Usuario');
  });

  it('renderiza <app-avatar> en el topbar con el username del usuario logueado', () => {
    setup(UserRole.ADMIN);
    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();
    const avatar: HTMLElement = fixture.nativeElement.querySelector('app-avatar');
    expect(avatar).toBeTruthy();
    // Sin avatarUrl: muestra inicial coloreada por rol admin
    const initial: HTMLElement = avatar.querySelector('.avatar--initial')!;
    expect(initial.textContent?.trim()).toBe('A');
    expect(initial.getAttribute('data-tone')).toBe('admin');
  });

  it('displayName muestra "FirstName LastName" cuando ambos están presentes', () => {
    const authMock = buildAuthMock(UserRole.ADMIN);
    // pisamos el user con firstName/lastName seteados
    (authMock.user as any) = signal({
      id: 'u-1',
      username: 'admin',
      status: UserStatus.ACTIVE,
      role: UserRole.ADMIN,
      firstName: 'Andrea',
      lastName: 'Junes',
    }).asReadonly();

    TestBed.configureTestingModule({
      imports: [AppShellComponent],
      providers: [
        provideRouter([]),
        provideAnimations(),
        { provide: AuthService, useValue: authMock },
      ],
    });

    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.displayName()).toBe('Andrea Junes');
  });

  it('displayName cae a username cuando no hay firstName/lastName', () => {
    setup(UserRole.MANAGER);
    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();
    // El mock por default crea user sin firstName/lastName, username === role
    expect(fixture.componentInstance.displayName()).toBe('manager');
  });

  it('logout delega en AuthService', () => {
    const { authMock } = setup(UserRole.ADMIN);
    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();

    fixture.componentInstance.logout();
    expect(authMock.logout).toHaveBeenCalled();
  });
});
