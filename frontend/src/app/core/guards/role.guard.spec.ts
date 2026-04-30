import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { roleGuard } from './role.guard';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';
import { UserRole } from '../../shared/models';

function buildAuthMock(currentRole: UserRole | null) {
  return {
    hasRole: jest.fn((allowed: UserRole | UserRole[]) => {
      if (!currentRole) return false;
      return Array.isArray(allowed)
        ? allowed.includes(currentRole)
        : currentRole === allowed;
    }),
  };
}

function runGuard(
  allowedRoles: UserRole[],
  currentRole: UserRole | null,
): { granted: boolean; navigate: jest.Mock; error: jest.Mock } {
  const authMock = buildAuthMock(currentRole);
  const navigate = jest.fn();
  const error = jest.fn();

  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: authMock },
      { provide: Router, useValue: { navigate } },
      { provide: NotificationService, useValue: { error } },
    ],
  });

  const guard = roleGuard(allowedRoles);
  const granted = TestBed.runInInjectionContext(() =>
    guard({} as any, {} as any),
  );
  return { granted: granted as boolean, navigate, error };
}

describe('roleGuard', () => {
  it('admin pasa cuando se requiere admin', () => {
    const { granted, navigate, error } = runGuard(
      [UserRole.ADMIN],
      UserRole.ADMIN,
    );
    expect(granted).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('manager NO pasa cuando se requiere admin: redirige + notifica', () => {
    const { granted, navigate, error } = runGuard(
      [UserRole.ADMIN],
      UserRole.MANAGER,
    );
    expect(granted).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/app/dashboard']);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('No tenés permisos'),
    );
  });

  it('user NO pasa cuando se requiere admin', () => {
    const { granted, navigate } = runGuard(
      [UserRole.ADMIN],
      UserRole.USER,
    );
    expect(granted).toBe(false);
    expect(navigate).toHaveBeenCalled();
  });

  it('manager pasa cuando se requiere admin O manager', () => {
    const { granted } = runGuard(
      [UserRole.ADMIN, UserRole.MANAGER],
      UserRole.MANAGER,
    );
    expect(granted).toBe(true);
  });

  it('user NO pasa cuando se requiere admin O manager', () => {
    const { granted } = runGuard(
      [UserRole.ADMIN, UserRole.MANAGER],
      UserRole.USER,
    );
    expect(granted).toBe(false);
  });

  it('sin sesión: bloquea', () => {
    const { granted, navigate } = runGuard([UserRole.ADMIN], null);
    expect(granted).toBe(false);
    expect(navigate).toHaveBeenCalled();
  });
});
