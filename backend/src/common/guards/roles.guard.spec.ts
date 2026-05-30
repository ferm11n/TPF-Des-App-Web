import { Reflector } from '@nestjs/core';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { RolesGuard } from './roles.guard';
import { UserRole } from '../../modules/users/entities/user.entity';

const buildContext = (user: any, path = '/clients/abc'): ExecutionContext =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ user, path, method: 'DELETE' }),
    }),
    getHandler: jest.fn(),
  } as any);

describe('RolesGuard', () => {
  let reflector: jest.Mocked<Reflector>;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = { get: jest.fn() } as any;
    guard = new RolesGuard(reflector);
  });

  it('permite acceso si no hay roles requeridos en el handler', () => {
    reflector.get.mockReturnValue(undefined);
    const ctx = buildContext({ id: 'u1', role: UserRole.USER });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('rechaza si no hay usuario en la request', () => {
    reflector.get.mockReturnValue([UserRole.ADMIN]);
    const ctx = buildContext(null);

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('rechaza si el usuario no tiene un rol asignado', () => {
    reflector.get.mockReturnValue([UserRole.ADMIN]);
    const ctx = buildContext({ id: 'u1' });

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('rechaza si el rol no está en la lista requerida', () => {
    reflector.get.mockReturnValue([UserRole.ADMIN, UserRole.MANAGER]);
    const ctx = buildContext({ id: 'u1', role: UserRole.USER });

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('admite si el rol matchea uno de los requeridos', () => {
    reflector.get.mockReturnValue([UserRole.ADMIN, UserRole.MANAGER]);
    const ctx = buildContext({ id: 'u1', role: UserRole.MANAGER });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('admite a admin cuando solo se pide admin', () => {
    reflector.get.mockReturnValue([UserRole.ADMIN]);
    const ctx = buildContext({ id: 'u1', role: UserRole.ADMIN });

    expect(guard.canActivate(ctx)).toBe(true);
  });
});
