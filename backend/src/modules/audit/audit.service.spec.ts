import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditService } from './audit.service';
import {
  AuditAction,
  AuditEntityType,
  AuditLog,
} from './entities/audit-log.entity';

type MockRepo = Partial<Record<string, jest.Mock>>;

const repoMock = (): MockRepo => ({
  create: jest.fn((x) => x),
  save: jest.fn(),
  findAndCount: jest.fn(),
});

describe('AuditService', () => {
  let service: AuditService;
  let repo: MockRepo;

  beforeEach(async () => {
    repo = repoMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        { provide: getRepositoryToken(AuditLog), useValue: repo },
      ],
    }).compile();

    service = module.get(AuditService);
  });

  describe('record', () => {
    it('persiste con userId, username, entityType, entityId y changes', async () => {
      repo.save!.mockResolvedValue({} as any);

      await service.record({
        entityType: AuditEntityType.CLIENT,
        entityId: 'cli-1',
        action: AuditAction.UPDATED,
        changes: { name: { from: 'A', to: 'B' } },
        userId: 'user-1',
        username: 'admin',
      });

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: AuditEntityType.CLIENT,
          entityId: 'cli-1',
          action: AuditAction.UPDATED,
          userId: 'user-1',
          username: 'admin',
          changes: { name: { from: 'A', to: 'B' } },
        }),
      );
      expect(repo.save).toHaveBeenCalled();
    });

    it('en action=created NO requiere changes (puede ser undefined)', async () => {
      repo.save!.mockResolvedValue({} as any);

      await service.record({
        entityType: AuditEntityType.PROJECT,
        entityId: 'p-1',
        action: AuditAction.CREATED,
        userId: 'user-1',
        username: 'admin',
      });

      expect(repo.save).toHaveBeenCalled();
      const created = (repo.create as jest.Mock).mock.calls[0][0];
      expect(created.changes).toBeUndefined();
    });

    it('si save falla, propaga el error pero no rompe ninguna invariante extra', async () => {
      repo.save!.mockRejectedValue(new Error('db down'));

      await expect(
        service.record({
          entityType: AuditEntityType.TASK,
          entityId: 't-1',
          action: AuditAction.DELETED,
          userId: 'user-1',
          username: 'admin',
        }),
      ).rejects.toThrow('db down');
    });
  });

  describe('listForEntity', () => {
    it('filtra por entityType + entityId, ordena DESC por createdAt y devuelve shape paginado', async () => {
      const rows = [
        { id: 'a-1', entityType: 'Client', entityId: 'cli-1' },
        { id: 'a-2', entityType: 'Client', entityId: 'cli-1' },
      ];
      repo.findAndCount!.mockResolvedValue([rows, 17]);

      const result = await service.listForEntity({
        entityType: AuditEntityType.CLIENT,
        entityId: 'cli-1',
        page: 1,
        limit: 20,
      });

      expect(repo.findAndCount).toHaveBeenCalledWith({
        where: { entityType: AuditEntityType.CLIENT, entityId: 'cli-1' },
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 20,
      });
      expect(result).toEqual({ data: rows, total: 17, page: 1, limit: 20 });
    });

    it('aplica skip correcto en page > 1', async () => {
      repo.findAndCount!.mockResolvedValue([[], 0]);

      await service.listForEntity({
        entityType: AuditEntityType.PROJECT,
        entityId: 'p-1',
        page: 3,
        limit: 5,
      });

      expect(repo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 5 }),
      );
    });

    it('inyección: el entityType viene tipado por enum, no como string libre', async () => {
      repo.findAndCount!.mockResolvedValue([[], 0]);

      // Si alguien pasa string ajeno al enum, TS ya lo bloquea en compile;
      // en runtime el repo.findAndCount recibe el valor tal cual y typeorm
      // lo bindea como param (no concatena en SQL).
      await service.listForEntity({
        entityType: AuditEntityType.USER,
        entityId: "abc'); DROP TABLE users; --",
        page: 1,
        limit: 20,
      });

      const args = (repo.findAndCount as jest.Mock).mock.calls[0][0];
      // El where conserva el string literal — TypeORM lo escapa via parameter binding
      expect(args.where.entityId).toBe("abc'); DROP TABLE users; --");
    });
  });
});
