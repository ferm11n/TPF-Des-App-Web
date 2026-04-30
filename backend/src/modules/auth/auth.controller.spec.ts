/// <reference types="multer" />
import { Test, TestingModule } from '@nestjs/testing';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AvatarService } from './avatar.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<AuthService>;
  let avatarService: jest.Mocked<AvatarService>;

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
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AuthController);
    authService = module.get(AuthService);
    avatarService = module.get(AvatarService);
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
});
