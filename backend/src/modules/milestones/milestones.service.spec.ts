import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { MilestonesService } from './milestones.service';
import { Milestone, MilestoneStatus } from './entities/milestone.entity';
import { Project } from '../projects/entities/project.entity';
import { AuditService } from '../audit/audit.service';
import {
  AuditAction,
  AuditEntityType,
} from '../audit/entities/audit-log.entity';

describe('MilestonesService', () => {
  let service: MilestonesService;
  let repo: any;
  let projectsRepo: any;
  let auditService: jest.Mocked<AuditService>;

  const buildMilestone = (overrides: Partial<Milestone> = {}): Milestone =>
    ({
      id: 'm-1',
      name: 'Sprint 1',
      description: null,
      targetDate: null,
      status: MilestoneStatus.ACTIVE,
      projectId: 'p-1',
      tasks: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    } as Milestone);

  beforeEach(async () => {
    repo = {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn(async (m) => ({ ...m, id: m.id || 'm-1' })),
      softDelete: jest.fn(),
    };
    projectsRepo = {
      findOne: jest.fn(),
    };

    const auditMock = {
      record: jest.fn().mockResolvedValue(undefined),
      recordSafe: jest.fn().mockResolvedValue(undefined),
      diff: jest.fn(() => ({ name: { from: 'a', to: 'b' } })),
      listForEntity: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MilestonesService,
        { provide: getRepositoryToken(Milestone), useValue: repo },
        { provide: getRepositoryToken(Project), useValue: projectsRepo },
        { provide: AuditService, useValue: auditMock },
      ],
    }).compile();

    service = module.get(MilestonesService);
    auditService = module.get(AuditService) as any;
  });

  describe('create', () => {
    it('falla con NotFound si el proyecto no existe', async () => {
      projectsRepo.findOne.mockResolvedValue(null);
      await expect(
        service.create('p-no', { name: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('crea la meta con projectId, status Activa, y emite audit cuando viene actor', async () => {
      projectsRepo.findOne.mockResolvedValue({ id: 'p-1' });
      repo.save.mockResolvedValue(buildMilestone({ id: 'm-new' }));

      await service.create(
        'p-1',
        { name: 'Sprint 1', targetDate: '2026-12-31' },
        { id: 'u-1', username: 'admin' },
      );

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Sprint 1',
          status: MilestoneStatus.ACTIVE,
          projectId: 'p-1',
        }),
      );
      expect(auditService.recordSafe).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: AuditEntityType.MILESTONE,
          action: AuditAction.CREATED,
        }),
      );
    });
  });

  describe('findByProject', () => {
    it('filtra por projectId y trae las tareas asociadas', async () => {
      const list = [buildMilestone(), buildMilestone({ id: 'm-2' })];
      repo.find.mockResolvedValue(list);
      const result = await service.findByProject('p-1');
      expect(repo.find).toHaveBeenCalledWith({
        where: { projectId: 'p-1' },
        relations: ['tasks'],
        order: { createdAt: 'ASC' },
      });
      expect(result).toHaveLength(2);
    });
  });

  describe('update', () => {
    it('rejecta status=Baja directo (debe ir vía DELETE)', async () => {
      repo.findOne.mockResolvedValue(buildMilestone());
      await expect(
        service.update('m-1', { status: MilestoneStatus.INACTIVE }),
      ).rejects.toThrow(BadRequestException);
    });

    it('actualiza name y dispara audit con diff', async () => {
      repo.findOne.mockResolvedValue(buildMilestone({ name: 'old' }));
      await service.update(
        'm-1',
        { name: 'new' },
        { id: 'u-1', username: 'admin' },
      );
      expect(auditService.recordSafe).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.UPDATED,
          changes: expect.any(Object),
        }),
      );
    });
  });

  describe('complete', () => {
    it('cambia status a Cumplida', async () => {
      repo.findOne.mockResolvedValue(buildMilestone({ status: MilestoneStatus.ACTIVE }));
      const result = await service.complete('m-1');
      expect(result.status).toBe(MilestoneStatus.COMPLETED);
    });

    it('falla si ya está Cumplida', async () => {
      repo.findOne.mockResolvedValue(
        buildMilestone({ status: MilestoneStatus.COMPLETED }),
      );
      await expect(service.complete('m-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('soft delete con status Baja + audit deleted', async () => {
      repo.findOne.mockResolvedValue(buildMilestone());
      await service.remove('m-1', { id: 'u-1', username: 'admin' });
      expect(repo.softDelete).toHaveBeenCalledWith('m-1');
      expect(auditService.recordSafe).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.DELETED,
        }),
      );
    });
  });
});
