import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { Task, TaskStatus } from './entities/task.entity';
import { ProjectsService } from '../projects/projects.service';
import { AuditService } from '../audit/audit.service';

describe('TasksService', () => {
  let service: TasksService;
  let tasksRepo: any;
  let projectsService: jest.Mocked<ProjectsService>;

  const buildTask = (overrides: Partial<Task> = {}): Task =>
    ({
      id: 'task-1',
      description: 'Hacer X',
      status: TaskStatus.PENDING,
      project: { id: 'proj-1' },
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    } as Task);

  beforeEach(async () => {
    const qb: any = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn(),
    };

    tasksRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn(async (t) => ({ ...t, id: t.id || 'task-1' })),
      update: jest.fn(),
      softDelete: jest.fn(),
      createQueryBuilder: jest.fn(() => qb),
      __qb: qb,
    };

    const auditMock = {
      record: jest.fn().mockResolvedValue(undefined),
      recordSafe: jest.fn().mockResolvedValue(undefined),
      diff: jest.fn(() => ({})),
      listForEntity: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: getRepositoryToken(Task), useValue: tasksRepo },
        {
          provide: ProjectsService,
          useValue: { findById: jest.fn() },
        },
        { provide: AuditService, useValue: auditMock },
      ],
    }).compile();

    service = module.get(TasksService);
    projectsService = module.get(ProjectsService);
  });

  describe('create', () => {
    it('valida que el proyecto exista antes de crear', async () => {
      projectsService.findById.mockRejectedValue(new NotFoundException());

      await expect(
        service.create({ description: 'Hacer X', projectId: 'missing' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('crea la tarea como PENDING vinculada al proyecto', async () => {
      projectsService.findById.mockResolvedValue({ id: 'proj-1' } as any);
      const task = buildTask();
      tasksRepo.save.mockResolvedValue(task);

      const result = await service.create({
        description: 'Hacer X',
        projectId: 'proj-1',
      });

      expect(tasksRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Hacer X',
          status: TaskStatus.PENDING,
        }),
      );
      expect(result.status).toBe(TaskStatus.PENDING);
    });
  });

  describe('findByProject', () => {
    it('lista todas las tareas no dadas de baja (Pendientes y Finalizadas)', async () => {
      tasksRepo.find.mockResolvedValue([
        buildTask({ id: 'task-1', status: TaskStatus.PENDING }),
        buildTask({ id: 'task-2', status: TaskStatus.COMPLETED }),
      ]);

      const result = await service.findByProject('proj-1');

      // No filtra por status — TypeORM excluye soft-deleted (Baja)
      expect(tasksRepo.find).toHaveBeenCalledWith({
        where: { project: { id: 'proj-1' } },
        relations: ['project'],
      });
      expect(result).toHaveLength(2);
    });
  });

  describe('update', () => {
    it('cambia descripción y estado', async () => {
      const task = buildTask();
      tasksRepo.findOne.mockResolvedValue(task);
      tasksRepo.save.mockImplementation(async (t: Task) => t);

      const result = await service.update('task-1', {
        description: 'Hacer Y',
        status: TaskStatus.COMPLETED,
      });

      expect(result.description).toBe('Hacer Y');
      expect(result.status).toBe(TaskStatus.COMPLETED);
    });
  });

  describe('remove', () => {
    it('marca como INACTIVE y soft delete', async () => {
      const task = buildTask();
      tasksRepo.findOne.mockResolvedValue(task);
      tasksRepo.save.mockImplementation(async (t: Task) => t);

      await service.remove('task-1');

      expect(tasksRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: TaskStatus.INACTIVE }),
      );
      expect(tasksRepo.softDelete).toHaveBeenCalledWith('task-1');
    });
  });

  describe('findAll', () => {
    it('solo devuelve tareas pendientes', async () => {
      tasksRepo.find.mockResolvedValue([buildTask()]);
      await service.findAll();
      expect(tasksRepo.find).toHaveBeenCalledWith({
        where: { status: TaskStatus.PENDING },
        relations: ['project'],
      });
    });
  });

  describe('findPaginated', () => {
    it('aplica filter por projectId, sort, skip, take y devuelve shape paginado', async () => {
      tasksRepo.__qb.getManyAndCount.mockResolvedValue([[buildTask()], 1]);

      const result = await service.findPaginated('proj-1', {
        page: 2,
        limit: 5,
        sort: 'description',
        order: 'DESC',
      } as any);

      expect(tasksRepo.__qb.where).toHaveBeenCalledWith(
        'task.projectId = :projectId',
        { projectId: 'proj-1' },
      );
      expect(tasksRepo.__qb.orderBy).toHaveBeenCalledWith(
        'task.description',
        'DESC',
      );
      expect(tasksRepo.__qb.skip).toHaveBeenCalledWith(5);
      expect(tasksRepo.__qb.take).toHaveBeenCalledWith(5);
      expect(result).toEqual({ data: expect.any(Array), total: 1, page: 2, limit: 5 });
    });

    it('aplica search en description con LOWER LIKE', async () => {
      tasksRepo.__qb.getManyAndCount.mockResolvedValue([[], 0]);
      await service.findPaginated(undefined, { q: 'Deploy' } as any);
      expect(tasksRepo.__qb.andWhere).toHaveBeenCalledWith(
        'LOWER(task.description) LIKE :q',
        { q: '%deploy%' },
      );
    });
  });
});
