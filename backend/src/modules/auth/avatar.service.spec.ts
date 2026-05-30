jest.mock('sharp', () => {
  const fluent: any = {
    toBuffer: jest.fn(),
  };
  fluent.rotate = jest.fn(() => fluent);
  fluent.resize = jest.fn(() => fluent);
  fluent.webp = jest.fn(() => fluent);
  const factory: any = jest.fn(() => fluent);
  factory.__fluent = fluent;
  return { __esModule: true, default: factory };
});

import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sharpDefault from 'sharp';
import { AvatarService } from './avatar.service';
import { UsersService } from '../users/users.service';
import { StorageService } from '../../common/storage/storage.types';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';

const sharpToBuffer = (sharpDefault as any).__fluent.toBuffer as jest.Mock;

const buildUser = (overrides: Partial<User> = {}): User =>
  ({
    id: 'user-1',
    username: 'someone',
    password: 'h',
    status: UserStatus.ACTIVE,
    role: UserRole.USER,
    avatarUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as User);

describe('AvatarService', () => {
  let storage: jest.Mocked<StorageService>;
  let users: { findById: jest.Mock; updateAvatarUrl: jest.Mock };
  let config: { get: jest.Mock };
  let service: AvatarService;

  beforeEach(() => {
    sharpToBuffer.mockReset();
    sharpToBuffer.mockResolvedValue(Buffer.from('processed'));

    storage = {
      put: jest.fn(),
      remove: jest.fn(),
      keyFromUrl: jest.fn(),
    } as any;

    users = {
      findById: jest.fn(),
      updateAvatarUrl: jest.fn(),
    };

    config = {
      get: jest.fn((k: string) => {
        if (k === 'STORAGE_DRIVER') return 'r2';
        if (k === 'R2_PUBLIC_URL') return 'https://pub.r2.dev';
        return undefined;
      }),
    };

    service = new AvatarService(
      storage,
      users as unknown as UsersService,
      config as unknown as ConfigService,
    );
  });

  it('rechaza MIME no soportado', async () => {
    await expect(
      service.processAndStore('user-1', {
        mimetype: 'image/gif',
        size: 1000,
        buffer: Buffer.from('x'),
      }),
    ).rejects.toThrow(BadRequestException);
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('rechaza archivo de más de 2 MB', async () => {
    await expect(
      service.processAndStore('user-1', {
        mimetype: 'image/png',
        size: 2 * 1024 * 1024 + 1,
        buffer: Buffer.alloc(0),
      }),
    ).rejects.toThrow(BadRequestException);
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('happy path: procesa con sharp, sube con key avatars/<userId>/<uuid>.webp y persiste avatarUrl', async () => {
    users.findById.mockResolvedValue(buildUser({ avatarUrl: null }));
    storage.put.mockResolvedValue({
      key: 'avatars/user-1/abc.webp',
      publicUrl: 'https://pub.r2.dev/avatars/user-1/abc.webp',
    });

    const result = await service.processAndStore('user-1', {
      mimetype: 'image/png',
      size: 1024,
      buffer: Buffer.from('input'),
    });

    expect(sharpToBuffer).toHaveBeenCalledTimes(1);
    expect(storage.put).toHaveBeenCalledTimes(1);
    const putArg = storage.put.mock.calls[0][0];
    expect(putArg.contentType).toBe('image/webp');
    expect(putArg.key).toMatch(/^avatars\/user-1\/[0-9a-f-]{36}\.webp$/);
    expect(putArg.body).toEqual(Buffer.from('processed'));
    expect(users.updateAvatarUrl).toHaveBeenCalledWith(
      'user-1',
      'https://pub.r2.dev/avatars/user-1/abc.webp',
    );
    expect(result).toEqual({
      avatarUrl: 'https://pub.r2.dev/avatars/user-1/abc.webp',
    });
  });

  it('al reemplazar borra el avatar viejo (best-effort)', async () => {
    users.findById.mockResolvedValue(
      buildUser({ avatarUrl: 'https://pub.r2.dev/avatars/user-1/old.webp' }),
    );
    storage.put.mockResolvedValue({
      key: 'avatars/user-1/new.webp',
      publicUrl: 'https://pub.r2.dev/avatars/user-1/new.webp',
    });
    storage.keyFromUrl.mockImplementation((u: string) =>
      u.replace('https://pub.r2.dev/', ''),
    );
    storage.remove.mockResolvedValue(undefined);

    await service.processAndStore('user-1', {
      mimetype: 'image/jpeg',
      size: 500,
      buffer: Buffer.from('input'),
    });

    // El remove se dispara fire-and-forget; esperamos al microtask siguiente
    await Promise.resolve();
    await Promise.resolve();
    expect(storage.remove).toHaveBeenCalledWith('avatars/user-1/old.webp');
  });

  it('si el remove del viejo falla, no rompe el flujo', async () => {
    users.findById.mockResolvedValue(
      buildUser({ avatarUrl: 'https://pub.r2.dev/avatars/user-1/old.webp' }),
    );
    storage.put.mockResolvedValue({
      key: 'avatars/user-1/new.webp',
      publicUrl: 'https://pub.r2.dev/avatars/user-1/new.webp',
    });
    storage.keyFromUrl.mockReturnValue('avatars/user-1/old.webp');
    storage.remove.mockRejectedValue(new Error('R2 down'));

    await expect(
      service.processAndStore('user-1', {
        mimetype: 'image/png',
        size: 1024,
        buffer: Buffer.from('x'),
      }),
    ).resolves.toEqual({
      avatarUrl: 'https://pub.r2.dev/avatars/user-1/new.webp',
    });
  });

  it('si el storage.put falla, NO escribe en DB', async () => {
    users.findById.mockResolvedValue(buildUser());
    storage.put.mockRejectedValue(new Error('R2 down'));

    await expect(
      service.processAndStore('user-1', {
        mimetype: 'image/png',
        size: 1024,
        buffer: Buffer.from('x'),
      }),
    ).rejects.toThrow('R2 down');
    expect(users.updateAvatarUrl).not.toHaveBeenCalled();
  });

  it('removeAvatar es no-op cuando el user no tiene avatar', async () => {
    users.findById.mockResolvedValue(buildUser({ avatarUrl: null }));
    await service.removeAvatar('user-1');
    expect(storage.remove).not.toHaveBeenCalled();
    expect(users.updateAvatarUrl).not.toHaveBeenCalled();
  });

  it('removeAvatar borra el archivo y limpia avatarUrl en DB cuando existe', async () => {
    users.findById.mockResolvedValue(
      buildUser({ avatarUrl: 'https://pub.r2.dev/avatars/user-1/x.webp' }),
    );
    storage.keyFromUrl.mockReturnValue('avatars/user-1/x.webp');
    storage.remove.mockResolvedValue(undefined);

    await service.removeAvatar('user-1');

    await Promise.resolve();
    expect(storage.remove).toHaveBeenCalledWith('avatars/user-1/x.webp');
    expect(users.updateAvatarUrl).toHaveBeenCalledWith('user-1', null);
  });

  it('removeAvatar no llama al storage si la URL no pertenece al storage configurado (defensa)', async () => {
    users.findById.mockResolvedValue(
      buildUser({ avatarUrl: 'https://attacker.example/x.webp' }),
    );

    await service.removeAvatar('user-1');

    expect(storage.remove).not.toHaveBeenCalled();
    // pero igual limpiamos la columna en DB para que el user no quede pegado a una URL ajena
    expect(users.updateAvatarUrl).toHaveBeenCalledWith('user-1', null);
  });
});
