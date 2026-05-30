import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException, BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { AuditService } from '../audit/audit.service';
import {
  AuditAction,
  AuditEntityType,
} from '../audit/entities/audit-log.entity';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));
import * as bcrypt from 'bcrypt';
const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let jwtService: jest.Mocked<JwtService>;
  let auditService: jest.Mocked<AuditService>;

  const buildUser = (overrides: Partial<User> = {}): User => ({
    id: 'user-uuid-1',
    username: 'admin',
    password: '$2b$10$hashedpassword',
    status: UserStatus.ACTIVE,
    role: UserRole.ADMIN,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as User);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            findByUsernameOrNull: jest.fn(),
            changeUserPassword: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: { sign: jest.fn().mockReturnValue('signed.jwt.token') },
        },
        {
          provide: AuditService,
          useValue: {
            record: jest.fn().mockResolvedValue(undefined),
            recordSafe: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    authService = module.get(AuthService);
    usersService = module.get(UsersService);
    jwtService = module.get(JwtService);
    auditService = module.get(AuditService) as any;
  });

  describe('login', () => {
    it('devuelve access_token y user cuando las credenciales son correctas', async () => {
      const user = buildUser();
      usersService.findByUsernameOrNull.mockResolvedValue(user);
      bcryptMock.compare.mockImplementation((async () => true) as any);

      const result = await authService.login({
        username: 'admin',
        password: 'password123',
      });

      expect(result).toEqual({
        access_token: 'signed.jwt.token',
        user: {
          id: user.id,
          username: user.username,
          status: user.status,
          role: user.role,
          avatarUrl: null,
          firstName: null,
          lastName: null,
          email: null,
          phone: null,
          bio: null,
        },
      });
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: user.id,
        username: user.username,
        role: user.role,
      });
    });

    it('login expone firstName, lastName, email, phone, bio del usuario', async () => {
      const user = buildUser({
        firstName: 'Andrea',
        lastName: 'Junes',
        email: 'andrea@test.com',
        phone: '+5491145678900',
        bio: 'Project Manager',
      });
      usersService.findByUsernameOrNull.mockResolvedValue(user);
      bcryptMock.compare.mockImplementation((async () => true) as any);

      const result = await authService.login({
        username: 'admin',
        password: 'password123',
      });

      expect((result as any).user).toEqual(
        expect.objectContaining({
          firstName: 'Andrea',
          lastName: 'Junes',
          email: 'andrea@test.com',
          phone: '+5491145678900',
          bio: 'Project Manager',
        }),
      );
    });

    it('login expone avatarUrl del usuario cuando está seteado', async () => {
      const user = buildUser({
        avatarUrl: 'https://pub.r2.dev/avatars/user-uuid-1/abc.webp',
      });
      usersService.findByUsernameOrNull.mockResolvedValue(user);
      bcryptMock.compare.mockImplementation((async () => true) as any);

      const result = await authService.login({
        username: 'admin',
        password: 'password123',
      });

      expect((result as any).user.avatarUrl).toBe(
        'https://pub.r2.dev/avatars/user-uuid-1/abc.webp',
      );
    });

    it('lanza UnauthorizedException si el usuario no existe', async () => {
      usersService.findByUsernameOrNull.mockResolvedValue(null);

      await expect(
        authService.login({ username: 'nope', password: 'whatever' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('lanza UnauthorizedException si el password no matchea', async () => {
      usersService.findByUsernameOrNull.mockResolvedValue(buildUser());
      bcryptMock.compare.mockImplementation((async () => false) as any);

      await expect(
        authService.login({ username: 'admin', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rechaza el login de un usuario en estado Baja aunque el password sea correcto', async () => {
      const inactive = buildUser({ status: UserStatus.INACTIVE });
      usersService.findByUsernameOrNull.mockResolvedValue(inactive);
      bcryptMock.compare.mockImplementation((async () => true) as any);

      await expect(
        authService.login({ username: 'admin', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);

      // No debe emitir token para un usuario inactivo
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('audita el intento de login bloqueado de un usuario inactivo (LOGIN_BLOCKED)', async () => {
      const inactive = buildUser({ status: UserStatus.INACTIVE });
      usersService.findByUsernameOrNull.mockResolvedValue(inactive);
      bcryptMock.compare.mockImplementation((async () => true) as any);

      await expect(
        authService.login({ username: 'admin', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);

      expect(auditService.recordSafe).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: AuditEntityType.USER,
          entityId: inactive.id,
          action: AuditAction.LOGIN_BLOCKED,
          userId: inactive.id,
          username: inactive.username,
        }),
      );
    });

    it('no expone si el error fue por usuario o por contraseña', async () => {
      usersService.findByUsernameOrNull.mockResolvedValue(null);
      try {
        await authService.login({ username: 'x', password: 'y' });
      } catch (e: any) {
        expect(e.message).toBe('Credenciales inválidas');
      }
    });
  });

  describe('changePassword', () => {
    it('delega en UsersService.changeUserPassword con el id del usuario autenticado', async () => {
      usersService.changeUserPassword.mockResolvedValue(undefined);

      const result = await authService.changePassword('user-uuid-1', {
        currentPassword: 'old-password',
        newPassword: 'new-password',
      });

      expect(usersService.changeUserPassword).toHaveBeenCalledWith(
        'user-uuid-1',
        'old-password',
        'new-password',
      );
      expect(result).toEqual({ success: true });
    });

    it('propaga BadRequestException si la contraseña actual no es válida', async () => {
      usersService.changeUserPassword.mockRejectedValue(
        new BadRequestException('La contraseña actual es incorrecta'),
      );

      await expect(
        authService.changePassword('user-uuid-1', {
          currentPassword: 'wrong',
          newPassword: 'new-password',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
