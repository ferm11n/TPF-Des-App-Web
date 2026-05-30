import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { Project, ProjectStatus } from './entities/project.entity';
import { Client, ClientStatus } from '../clients/entities/client.entity';
import { AuditService } from '../audit/audit.service';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let projectsRepo: any;
  let clientsRepo: any;

  const buildProject = (overrides: Partial<Project> = {}): Project =>
    ({
      id: 'proj-1',
      name: 'Project X',
      description: '',
      status: ProjectStatus.ACTIVE,
      targetCompletionDate: null,
      client: null,
      tasks: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    } as any);

  const buildClient = (overrides: Partial<Client> = {}): Client =>
    ({
      id: 'client-1',
      name: 'Acme',
      status: ClientStatus.ACTIVE,
      contacts: [],
      projects: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    } as Client);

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

    projectsRepo = {
      findOne: jest.fn(),
      findOneOrFail: jest.fn(),
      find: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn(async (p) => ({ ...p, id: p.id || 'proj-1' })),
      softDelete: jest.fn(),
      createQueryBuilder: jest.fn(() => qb),
      __qb: qb,
    };
    clientsRepo = {
      findOne: jest.fn(),
    };

    const auditMock = {
      record: jest.fn().mockResolvedValue(undefined),
      recordSafe: jest.fn().mockResolvedValue(undefined),
      diff: jest.fn(() => ({})),
      listForEntity: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        { provide: getRepositoryToken(Project), useValue: projectsRepo },
        { provide: getRepositoryToken(Client), useValue: clientsRepo },
        { provide: AuditService, useValue: auditMock },
      ],
    }).compile();

    service = module.get(ProjectsService);
  });

  describe('create', () => {
    it('crea un proyecto sin cliente cuando no se provee clientId', async () => {
      const proj = buildProject();
      projectsRepo.save.mockResolvedValue(proj);
      projectsRepo.findOneOrFail.mockResolvedValue(proj);

      const result = await service.create({ name: 'Project X' });

      expect(clientsRepo.findOne).not.toHaveBeenCalled();
      expect(result.name).toBe('Project X');
    });

    it('regla crítica: rechaza asignación si el cliente está dado de baja', async () => {
      clientsRepo.findOne.mockResolvedValue(null);

      await expect(
        service.create({ name: 'Project X', clientId: 'client-baja' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('asigna el cliente cuando está activo', async () => {
      const client = buildClient();
      const proj = buildProject({ client });
      clientsRepo.findOne.mockResolvedValue(client);
      projectsRepo.save.mockResolvedValue(proj);
      projectsRepo.findOneOrFail.mockResolvedValue(proj);

      const result = await service.create({
        name: 'Project X',
        clientId: 'client-1',
      });

      expect(clientsRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'client-1', status: ClientStatus.ACTIVE },
      });
      expect(result.client?.id).toBe('client-1');
    });

    it('parsea targetCompletionDate como Date', async () => {
      const proj = buildProject();
      projectsRepo.save.mockResolvedValue(proj);
      projectsRepo.findOneOrFail.mockResolvedValue(proj);

      await service.create({
        name: 'Project X',
        targetCompletionDate: '2026-12-31',
      });

      expect(projectsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          targetCompletionDate: expect.any(Date),
        }),
      );
    });
  });

  describe('update con reasignación de cliente', () => {
    it('reasigna a otro cliente activo', async () => {
      const oldClient = buildClient();
      const newClient = buildClient({ id: 'client-2', name: 'Other' });
      const proj = buildProject({ client: oldClient });
      projectsRepo.findOne.mockResolvedValue(proj);
      clientsRepo.findOne.mockResolvedValue(newClient);
      projectsRepo.save.mockImplementation(async (p: Project) => p);

      const result = await service.update('proj-1', { clientId: 'client-2' });

      expect(result.client.id).toBe('client-2');
    });

    it('ignora la reasignación silenciosamente cuando el clientId coincide con el actual', async () => {
      const client = buildClient();
      const proj = buildProject({ client });
      projectsRepo.findOne.mockResolvedValue(proj);
      projectsRepo.save.mockImplementation(async (p: Project) => p);

      await service.update('proj-1', { clientId: 'client-1' });

      // No se debe haber consultado un nuevo cliente porque el id es igual
      expect(clientsRepo.findOne).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('marca el proyecto como INACTIVE y hace soft delete', async () => {
      const proj = buildProject();
      projectsRepo.findOne.mockResolvedValue(proj);
      projectsRepo.save.mockImplementation(async (p: Project) => p);

      await service.remove('proj-1');

      expect(projectsRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: ProjectStatus.INACTIVE }),
      );
      expect(projectsRepo.softDelete).toHaveBeenCalledWith('proj-1');
    });
  });

  describe('findById', () => {
    it('tira NotFound cuando el proyecto está dado de baja (TypeORM excluye soft-deleted)', async () => {
      projectsRepo.findOne.mockResolvedValue(null);
      await expect(service.findById('proj-1')).rejects.toThrow(NotFoundException);
    });

    it('devuelve el proyecto Finalizado (no debe tirar NotFound)', async () => {
      const completed = buildProject({ status: ProjectStatus.COMPLETED });
      projectsRepo.findOne.mockResolvedValue(completed);

      const result = await service.findById('proj-1');

      expect(result.status).toBe(ProjectStatus.COMPLETED);
      expect(projectsRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'proj-1' },
        relations: ['client', 'tasks'],
      });
    });
  });

  describe('findAll (paginado)', () => {
    it('devuelve proyectos en shape paginado con relaciones cargadas', async () => {
      const list = [
        buildProject({ id: 'a', status: ProjectStatus.ACTIVE }),
        buildProject({ id: 'b', status: ProjectStatus.COMPLETED }),
      ];
      projectsRepo.__qb.getManyAndCount.mockResolvedValue([list, 2]);

      const result = await service.findAll();

      expect(projectsRepo.__qb.leftJoinAndSelect).toHaveBeenCalledWith(
        'project.client',
        'client',
      );
      expect(projectsRepo.__qb.leftJoinAndSelect).toHaveBeenCalledWith(
        'project.tasks',
        'tasks',
      );
      expect(result).toEqual({ data: list, total: 2, page: 1, limit: 20 });
    });

    it('search en project.name OR client.name', async () => {
      projectsRepo.__qb.getManyAndCount.mockResolvedValue([[], 0]);
      await service.findAll({ q: 'Atlas' } as any);
      expect(projectsRepo.__qb.where).toHaveBeenCalledWith(
        '(LOWER(project.name) LIKE :q OR LOWER(client.name) LIKE :q)',
        { q: '%atlas%' },
      );
    });
  });

  describe('getTimeMetrics', () => {
    it('devuelve daysRemaining null si no hay fecha objetivo', () => {
      const proj = buildProject({ targetCompletionDate: undefined as any });
      const m = service.getTimeMetrics(proj);
      expect(m.daysRemaining).toBeNull();
      expect(m.isDelayed).toBe(false);
    });

    it('marca como retrasado cuando la fecha objetivo pasó', () => {
      const past = new Date(Date.now() - 5 * 86400000);
      const proj = buildProject({ targetCompletionDate: past });
      const m = service.getTimeMetrics(proj);
      expect(m.isDelayed).toBe(true);
      expect(m.daysRemaining).toBeLessThan(0);
    });

    it('calcula días restantes cuando la fecha es futura', () => {
      const future = new Date(Date.now() + 10 * 86400000);
      const proj = buildProject({ targetCompletionDate: future });
      const m = service.getTimeMetrics(proj);
      expect(m.isDelayed).toBe(false);
      expect(m.daysRemaining).toBeGreaterThan(0);
    });
  });
});
