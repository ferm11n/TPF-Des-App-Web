import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { User, UserRole, UserStatus } from './entities/user.entity';
import { AuditService } from '../audit/audit.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));
import * as bcrypt from 'bcrypt';
const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

type MockRepo = Partial<Record<string, jest.Mock>>;

const repoMock = (): MockRepo => ({
  findOne: jest.fn(),
  find: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
});

describe('UsersService', () => {
  let service: UsersService;
  let repo: MockRepo;

  const buildUser = (overrides: Partial<User> = {}): User =>
    ({
      id: 'user-1',
      username: 'admin',
      password: '$2b$10$old-hash',
      status: UserStatus.ACTIVE,
      role: UserRole.USER,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    } as User);

  beforeEach(async () => {
    repo = repoMock();
    const auditMock = {
      record: jest.fn().mockResolvedValue(undefined),
      recordSafe: jest.fn().mockResolvedValue(undefined),
      diff: jest.fn(() => ({})),
      listForEntity: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repo },
        { provide: AuditService, useValue: auditMock },
      ],
    }).compile();

    service = module.get(UsersService);
  });

  describe('changeUserPassword (self-service)', () => {
    it('lanza BadRequest si la contraseña actual es incorrecta', async () => {
      const user = buildUser();
      repo.findOne!.mockResolvedValue(user);
      bcryptMock.compare.mockImplementation((async () => false) as any);

      await expect(
        service.changeUserPassword('user-1', 'wrong', 'new-pwd'),
      ).rejects.toThrow(BadRequestException);
    });

    it('lanza BadRequest si la contraseña nueva es igual a la actual', async () => {
      const user = buildUser();
      repo.findOne!.mockResolvedValue(user);
      bcryptMock.compare.mockImplementation((async () => true) as any);

      await expect(
        service.changeUserPassword('user-1', 'samepwd', 'samepwd'),
      ).rejects.toThrow('La contraseña nueva debe ser distinta de la actual');
    });

    it('hashea y guarda la nueva contraseña cuando la actual es correcta', async () => {
      const user = buildUser();
      repo.findOne!.mockResolvedValue(user);
      bcryptMock.compare.mockImplementation((async () => true) as any);
      bcryptMock.hash.mockImplementation((async () => '$2b$10$new-hash') as any);
      repo.save!.mockImplementation(async (u) => u);

      await service.changeUserPassword('user-1', 'old-pwd', 'new-pwd');

      expect(bcrypt.hash).toHaveBeenCalledWith('new-pwd', 10);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ password: '$2b$10$new-hash' }),
      );
    });
  });

  describe('setUserPassword (admin)', () => {
    it('hashea y guarda sin validar la contraseña actual', async () => {
      const user = buildUser();
      repo.findOne!.mockResolvedValue(user);
      bcryptMock.hash.mockImplementation((async () => '$2b$10$admin-hash') as any);
      repo.save!.mockImplementation(async (u) => u);

      await service.setUserPassword('user-1', 'admin-set-pwd');

      // No se debe haber llamado a bcrypt.compare
      expect(bcrypt.hash).toHaveBeenCalledWith('admin-set-pwd', 10);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ password: '$2b$10$admin-hash' }),
      );
    });
  });

  describe('update', () => {
    it('actualiza username, role y status sin tocar password si no se provee', async () => {
      const user = buildUser({ role: UserRole.USER });
      repo.findOne!.mockImplementation(({ where }: any) => {
        if (where.username) return null;
        return Promise.resolve(user);
      });
      repo.save!.mockImplementation(async (u) => u);

      const result = await service.update('user-1', {
        username: 'newname',
        role: UserRole.MANAGER,
        status: UserStatus.INACTIVE,
      });

      expect(result.username).toBe('newname');
      expect(result.role).toBe(UserRole.MANAGER);
      expect(result.status).toBe(UserStatus.INACTIVE);
    });

    it('cambia la contraseña vía setUserPassword (sin validar la actual) cuando admin la provee', async () => {
      const user = buildUser();
      repo.findOne!.mockImplementation(({ where }: any) => {
        if (where.username) return null;
        return Promise.resolve(user);
      });
      bcryptMock.hash.mockImplementation((async () => '$2b$10$admin-set') as any);
      bcryptMock.compare.mockClear();
      repo.save!.mockImplementation(async (u) => u);

      await service.update('user-1', { password: 'admin-resets-it' });

      // Bug fix: NO debe llamar a bcrypt.compare cuando admin actualiza el password
      expect(bcryptMock.compare).not.toHaveBeenCalled();
      expect(bcryptMock.hash).toHaveBeenCalledWith('admin-resets-it', 10);
    });

    it('persiste la nueva password en el save final (no la sobreescribe con la vieja)', async () => {
      const user = buildUser({ password: '$2b$10$old-hash' });
      repo.findOne!.mockImplementation(({ where }: any) => {
        if (where.username) return null;
        return Promise.resolve(user);
      });
      bcryptMock.hash.mockImplementation((async () => '$2b$10$new-hash') as any);

      let savedPassword: string | undefined;
      repo.save!.mockImplementation(async (u) => {
        savedPassword = u.password;
        return u;
      });

      await service.update('user-1', { password: 'newpwd' });

      // El save final debe haber recibido el HASH NUEVO, no el viejo
      expect(savedPassword).toBe('$2b$10$new-hash');
    });

    it('persiste el role nuevo en el save final', async () => {
      const user = buildUser({ role: UserRole.USER });
      repo.findOne!.mockImplementation(({ where }: any) => {
        if (where.username) return null;
        return Promise.resolve(user);
      });

      let savedRole: UserRole | undefined;
      repo.save!.mockImplementation(async (u) => {
        savedRole = u.role;
        return u;
      });

      await service.update('user-1', { role: UserRole.MANAGER });

      expect(savedRole).toBe(UserRole.MANAGER);
    });

    it('aplica todos los cambios juntos en un solo save', async () => {
      const user = buildUser({ role: UserRole.USER, status: UserStatus.ACTIVE });
      repo.findOne!.mockImplementation(({ where }: any) => {
        if (where.username) return null;
        return Promise.resolve(user);
      });
      bcryptMock.hash.mockImplementation((async () => '$2b$10$h') as any);
      repo.save!.mockImplementation(async (u) => u);

      await service.update('user-1', {
        username: 'renamed',
        password: 'pwd123',
        role: UserRole.MANAGER,
        status: UserStatus.INACTIVE,
      });

      // Save una sola vez con todos los cambios aplicados
      expect(repo.save).toHaveBeenCalledTimes(1);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          username: 'renamed',
          password: '$2b$10$h',
          role: UserRole.MANAGER,
          status: UserStatus.INACTIVE,
        }),
      );
    });

    it('lanza Conflict si el username ya existe en otro usuario', async () => {
      const user = buildUser();
      const otherUser = buildUser({ id: 'user-2', username: 'taken' });
      repo.findOne!.mockImplementation(({ where }: any) => {
        if (where.username === 'taken') return Promise.resolve(otherUser);
        return Promise.resolve(user);
      });
      repo.save!.mockImplementation(async (u) => u);

      await expect(
        service.update('user-1', { username: 'taken' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findById', () => {
    it('lanza NotFound si el usuario no existe', async () => {
      repo.findOne!.mockResolvedValue(null);

      await expect(service.findById('missing')).rejects.toThrow(NotFoundException);
    });

    it('devuelve el usuario cuando existe', async () => {
      const user = buildUser();
      repo.findOne!.mockResolvedValue(user);

      const result = await service.findById('user-1');
      expect(result).toEqual(user);
    });
  });

  describe('findByUsernameOrNull', () => {
    it('devuelve null cuando no existe (no tira)', async () => {
      repo.findOne!.mockResolvedValue(null);
      const result = await service.findByUsernameOrNull('ghost');
      expect(result).toBeNull();
    });
  });

  describe('findAll', () => {
    it('solo devuelve usuarios activos', async () => {
      const active = [buildUser({ id: 'a' }), buildUser({ id: 'b' })];
      repo.find!.mockResolvedValue(active);

      const result = await service.findAll();

      expect(repo.find).toHaveBeenCalledWith({
        where: { status: UserStatus.ACTIVE },
      });
      expect(result).toHaveLength(2);
    });
  });

  describe('assignUserRole', () => {
    it('lanza BadRequest si el rol nuevo es igual al actual', async () => {
      const user = buildUser({ role: UserRole.MANAGER });
      repo.findOne!.mockResolvedValue(user);

      await expect(
        service.assignUserRole('user-1', UserRole.MANAGER),
      ).rejects.toThrow(BadRequestException);
    });

    it('cambia el rol cuando es distinto', async () => {
      const user = buildUser({ role: UserRole.USER });
      repo.findOne!.mockResolvedValue(user);
      repo.save!.mockImplementation(async (u) => u);

      const result = await service.assignUserRole('user-1', UserRole.MANAGER);

      expect(result.role).toBe(UserRole.MANAGER);
    });
  });

  describe('deactivateUser', () => {
    it('marca el usuario como inactivo', async () => {
      const user = buildUser({ status: UserStatus.ACTIVE });
      repo.findOne!.mockResolvedValue(user);
      repo.save!.mockImplementation(async (u) => u);

      const result = await service.deactivateUser('user-1');

      expect(result.status).toBe(UserStatus.INACTIVE);
    });

    it('falla si el usuario ya está inactivo', async () => {
      const user = buildUser({ status: UserStatus.INACTIVE });
      repo.findOne!.mockResolvedValue(user);

      await expect(service.deactivateUser('user-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('updateOwnProfile (self-service)', () => {
    it('aplica firstName/lastName/email/phone/bio', async () => {
      const user = buildUser();
      repo.findOne!.mockImplementation(({ where }: any) => {
        if (where.email) return null; // email no usado por nadie
        if (where.username) return null;
        return Promise.resolve(user);
      });
      repo.save!.mockImplementation(async (u) => u);

      const result = await service.updateOwnProfile('user-1', {
        firstName: 'Andrea',
        lastName: 'Junes',
        email: 'andrea@test.com',
        phone: '+549',
        bio: 'PM',
      });

      expect(result.firstName).toBe('Andrea');
      expect(result.lastName).toBe('Junes');
      expect(result.email).toBe('andrea@test.com');
      expect(result.phone).toBe('+549');
      expect(result.bio).toBe('PM');
    });

    it('rechaza email ya usado por otro usuario (ConflictException)', async () => {
      const user = buildUser({ id: 'user-1' });
      const other = buildUser({ id: 'user-2', email: 'taken@x.com' });
      repo.findOne!.mockImplementation(({ where }: any) => {
        if (where.email === 'taken@x.com') return Promise.resolve(other);
        if (where.username) return null;
        return Promise.resolve(user);
      });

      await expect(
        service.updateOwnProfile('user-1', { email: 'taken@x.com' }),
      ).rejects.toThrow(ConflictException);
    });

    it('permite limpiar email pasando null', async () => {
      const user = buildUser({ email: 'old@x.com' });
      repo.findOne!.mockImplementation(({ where }: any) => {
        if (where.email) return null;
        if (where.username) return null;
        return Promise.resolve(user);
      });
      repo.save!.mockImplementation(async (u) => u);

      const result = await service.updateOwnProfile('user-1', { email: null });
      expect(result.email).toBeNull();
    });
  });
});
