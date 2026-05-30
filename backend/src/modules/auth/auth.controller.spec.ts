/// <reference types="multer" />
import { Test, TestingModule } from '@nestjs/testing';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AvatarService } from './avatar.service';
import { UsersService } from '../users/users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<AuthService>;
  let avatarService: jest.Mocked<AvatarService>;
  let usersService: jest.Mocked<UsersService>;

  const principal: User = {
    id: 'user-1',
    username: 'admin',
    password: 'h',
    status: UserStatus.ACTIVE,
    role: UserRole.ADMIN,
    avatarUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as User;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: {
            login: jest.fn(),
            changePassword: jest.fn(),
          },
        },
        {
          provide: AvatarService,
          useValue: {
            processAndStore: jest.fn(),
            removeAvatar: jest.fn(),
          },
        },
        {
          provide: UsersService,
          useValue: {
            updateOwnProfile: jest.fn(),
            findById: jest.fn(),
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AuthController);
    authService = module.get(AuthService);
    avatarService = module.get(AvatarService);
    usersService = module.get(UsersService);
  });

  describe('uploadAvatar', () => {
    it('delega en AvatarService.processAndStore con el id del usuario y el file', async () => {
      const file = {
        mimetype: 'image/png',
        size: 1024,
        buffer: Buffer.from('img'),
      } as Express.Multer.File;
      avatarService.processAndStore.mockResolvedValue({
        avatarUrl: 'https://pub.r2.dev/avatars/user-1/x.webp',
      });

      const result = await controller.uploadAvatar(principal, file);

      expect(avatarService.processAndStore).toHaveBeenCalledWith('user-1', file);
      expect(result).toEqual({
        avatarUrl: 'https://pub.r2.dev/avatars/user-1/x.webp',
      });
    });

    it('propaga errores de validación del service', async () => {
      avatarService.processAndStore.mockRejectedValue(
        new Error('Formato no soportado'),
      );
      await expect(
        controller.uploadAvatar(principal, {} as Express.Multer.File),
      ).rejects.toThrow('Formato no soportado');
    });
  });

  describe('removeAvatar', () => {
    it('delega en AvatarService.removeAvatar con el id del usuario', async () => {
      avatarService.removeAvatar.mockResolvedValue(undefined);
      const result = await controller.removeAvatar(principal);
      expect(avatarService.removeAvatar).toHaveBeenCalledWith('user-1');
      expect(result).toBeUndefined();
    });

    it('está marcado con HttpCode 204 (no devuelve body)', () => {
      // Reflection: confirmamos que el handler tiene metadata de status 204
      const meta = Reflect.getMetadata(
        HTTP_CODE_METADATA,
        controller.removeAvatar,
      );
      expect(meta).toBe(204);
    });
  });

  describe('me (GET /auth/me)', () => {
    it('devuelve el user fresco del repo (no del JWT) sin password', async () => {
      const fresh = {
        ...principal,
        firstName: 'Andrea',
        email: 'andrea@x.com',
      } as User;
      usersService.findById.mockResolvedValue(fresh);

      const result = await controller.me(principal);

      expect(usersService.findById).toHaveBeenCalledWith('user-1');
      expect(result).toEqual({
        id: 'user-1',
        username: 'admin',
        status: principal.status,
        role: principal.role,
        avatarUrl: null,
        firstName: 'Andrea',
        lastName: null,
        email: 'andrea@x.com',
        phone: null,
        bio: null,
      });
      // password NO está en la response
      expect((result as any).password).toBeUndefined();
    });
  });

  describe('updateProfile', () => {
    it('delega en UsersService.updateOwnProfile con el id del JWT y el dto', async () => {
      const dto = {
        firstName: 'Andrea',
        lastName: 'Junes',
        email: 'andrea@test.com',
        phone: '+5491145678900',
        bio: 'Project Manager',
      };
      usersService.updateOwnProfile.mockResolvedValue({
        ...principal,
        ...dto,
      } as User);

      const result = await controller.updateProfile(principal, dto);

      expect(usersService.updateOwnProfile).toHaveBeenCalledWith(
        'user-1',
        dto,
        { id: 'user-1', username: 'admin' },
      );
      expect(result).toEqual(
        expect.objectContaining({
          firstName: 'Andrea',
          lastName: 'Junes',
          email: 'andrea@test.com',
          phone: '+5491145678900',
          bio: 'Project Manager',
        }),
      );
    });

    it('propaga ConflictException si el email está duplicado', async () => {
      usersService.updateOwnProfile.mockRejectedValue(
        new Error('El email ya está en uso'),
      );
      await expect(
        controller.updateProfile(principal, { email: 'duplicate@x.com' }),
      ).rejects.toThrow('El email ya está en uso');
    });
  });
});
