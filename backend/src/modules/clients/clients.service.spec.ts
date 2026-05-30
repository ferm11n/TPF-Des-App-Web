import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ClientsService } from './clients.service';
import { Client, ClientStatus } from './entities/client.entity';
import { ClientContact, ContactType } from './entities/client-contact.entity';
import { Project } from '../projects/entities/project.entity';
import { AuditService } from '../audit/audit.service';
import {
  AuditAction,
  AuditEntityType,
} from '../audit/entities/audit-log.entity';

describe('ClientsService', () => {
  let service: ClientsService;
  let clientsRepo: any;
  let contactsRepo: any;
  let projectsRepo: any;
  let auditService: jest.Mocked<AuditService>;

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

    clientsRepo = {
      findOne: jest.fn(),
      findOneOrFail: jest.fn(),
      find: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn(async (c) => ({ ...c, id: c.id || 'client-1' })),
      softDelete: jest.fn(),
      createQueryBuilder: jest.fn(() => qb),
      __qb: qb,
    };
    contactsRepo = {
      delete: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn(async (cs) => cs),
    };
    projectsRepo = {
      count: jest.fn().mockResolvedValue(0),
    };

    const auditMock = {
      record: jest.fn().mockResolvedValue(undefined),
      recordSafe: jest.fn().mockResolvedValue(undefined),
      diff: jest.fn((before: any, after: any) => {
        const c: any = {};
        for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
          if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) {
            c[k] = { from: before[k], to: after[k] };
          }
        }
        return c;
      }),
      listForEntity: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientsService,
        { provide: getRepositoryToken(Client), useValue: clientsRepo },
        { provide: getRepositoryToken(ClientContact), useValue: contactsRepo },
        { provide: getRepositoryToken(Project), useValue: projectsRepo },
        { provide: AuditService, useValue: auditMock },
      ],
    }).compile();

    service = module.get(ClientsService);
    auditService = module.get(AuditService) as any;
  });

  describe('create', () => {
    it('crea un cliente con sus contactos', async () => {
      const created = buildClient({ contacts: [{ type: ContactType.EMAIL, value: 'a@b.com' } as any] });
      clientsRepo.save.mockResolvedValue(created);
      clientsRepo.findOneOrFail.mockResolvedValue(created);

      const result = await service.create({
        name: 'Acme',
        contacts: [{ type: ContactType.EMAIL, value: 'a@b.com' }],
      });

      expect(clientsRepo.save).toHaveBeenCalled();
      expect(contactsRepo.save).toHaveBeenCalled();
      expect(result).toEqual(created);
    });

    it('crea un cliente sin contactos cuando no se proveen', async () => {
      const created = buildClient();
      clientsRepo.save.mockResolvedValue(created);
      clientsRepo.findOneOrFail.mockResolvedValue(created);

      await service.create({ name: 'Acme' });

      expect(contactsRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll (paginado)', () => {
    it('solo lista clientes activos con sus contactos y proyectos en shape paginado', async () => {
      const list = [buildClient(), buildClient({ id: 'client-2' })];
      clientsRepo.__qb.getManyAndCount.mockResolvedValue([list, 2]);

      const result = await service.findAll();

      expect(clientsRepo.__qb.where).toHaveBeenCalledWith(
        'client.status = :status',
        { status: ClientStatus.ACTIVE },
      );
      expect(clientsRepo.__qb.leftJoinAndSelect).toHaveBeenCalledWith(
        'client.contacts',
        'contacts',
      );
      expect(clientsRepo.__qb.leftJoinAndSelect).toHaveBeenCalledWith(
        'client.projects',
        'projects',
      );
      expect(result).toEqual({ data: list, total: 2, page: 1, limit: 20 });
    });

    it('expone los proyectos vinculados en el listado (regresión: el conteo en el front)', async () => {
      const projectStub = { id: 'p-1', name: 'P1', status: 'Activo' } as any;
      const clientWithProjects = buildClient({
        id: 'client-1',
        projects: [projectStub],
      });
      clientsRepo.__qb.getManyAndCount.mockResolvedValue([
        [clientWithProjects],
        1,
      ]);

      const result = await service.findAll();

      expect(result.data[0].projects).toBeDefined();
      expect(result.data[0].projects).toHaveLength(1);
      expect(result.data[0].projects[0].id).toBe('p-1');
    });

    it('aplica skip/take según page y limit', async () => {
      clientsRepo.__qb.getManyAndCount.mockResolvedValue([[], 0]);
      await service.findAll({ page: 3, limit: 5 } as any);
      expect(clientsRepo.__qb.skip).toHaveBeenCalledWith(10);
      expect(clientsRepo.__qb.take).toHaveBeenCalledWith(5);
    });

    it('aplica search ILIKE-like (LOWER) sobre name', async () => {
      clientsRepo.__qb.getManyAndCount.mockResolvedValue([[], 0]);
      await service.findAll({ q: 'Acme' } as any);
      expect(clientsRepo.__qb.andWhere).toHaveBeenCalledWith(
        'LOWER(client.name) LIKE :q',
        { q: '%acme%' },
      );
    });

    it('orderBy con sort field permitido', async () => {
      clientsRepo.__qb.getManyAndCount.mockResolvedValue([[], 0]);
      await service.findAll({ sort: 'name', order: 'DESC' } as any);
      expect(clientsRepo.__qb.orderBy).toHaveBeenCalledWith('client.name', 'DESC');
    });

    it('orderBy ignora sort field no permitido (cae a createdAt)', async () => {
      clientsRepo.__qb.getManyAndCount.mockResolvedValue([[], 0]);
      await service.findAll({ sort: 'password' } as any);
      expect(clientsRepo.__qb.orderBy).toHaveBeenCalledWith(
        'client.createdAt',
        'ASC',
      );
    });
  });

  describe('findById', () => {
    it('lanza NotFound si el cliente no existe o está dado de baja', async () => {
      clientsRepo.findOne.mockResolvedValue(null);
      await expect(service.findById('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update con cambio de estado a INACTIVE', () => {
    it('falla si el cliente tiene proyectos asociados (de cualquier estado)', async () => {
      const client = buildClient();
      clientsRepo.findOne.mockResolvedValue(client);
      projectsRepo.count.mockResolvedValue(2);

      await expect(
        service.update('client-1', { status: ClientStatus.INACTIVE }),
      ).rejects.toThrow(ConflictException);

      // Misma regla que remove(): cuenta TODOS los proyectos, sin filtrar por estado.
      expect(projectsRepo.count).toHaveBeenCalledWith({
        where: { client: { id: 'client-1' } },
      });
    });

    it('da de baja el cliente solo cuando no tiene ningún proyecto asociado', async () => {
      const client = buildClient();
      clientsRepo.findOne.mockResolvedValue(client);
      projectsRepo.count.mockResolvedValue(0);
      clientsRepo.save.mockImplementation(async (c: Client) => c);

      const result = await service.update('client-1', {
        status: ClientStatus.INACTIVE,
      });

      expect(result.status).toBe(ClientStatus.INACTIVE);
    });
  });

  describe('update con nombre y contactos', () => {
    it('actualiza nombre sin tocar estado ni contactos', async () => {
      const client = buildClient();
      clientsRepo.findOne.mockResolvedValue(client);
      clientsRepo.save.mockImplementation(async (c: Client) => c);

      const result = await service.update('client-1', { name: 'Acme Renamed' });

      expect(result.name).toBe('Acme Renamed');
      expect(contactsRepo.delete).not.toHaveBeenCalled();
    });

    it('reemplaza los contactos cuando vienen en el DTO', async () => {
      const client = buildClient();
      clientsRepo.findOne.mockResolvedValue(client);
      clientsRepo.save.mockImplementation(async (c: Client) => c);

      await service.update('client-1', {
        contacts: [
          { type: ContactType.PHONE, value: '+541112345678' },
        ],
      });

      expect(contactsRepo.delete).toHaveBeenCalledWith({
        client: { id: 'client-1' },
      });
      expect(contactsRepo.save).toHaveBeenCalled();
    });
  });

  describe('remove (regla crítica)', () => {
    it('falla con Conflict si el cliente tiene proyectos asociados (de cualquier estado)', async () => {
      const client = buildClient();
      clientsRepo.findOne.mockResolvedValue(client);
      projectsRepo.count.mockResolvedValue(1);

      await expect(service.remove('client-1')).rejects.toThrow(ConflictException);
      expect(clientsRepo.softDelete).not.toHaveBeenCalled();
    });

    it('hace soft delete y marca como INACTIVE cuando no tiene proyectos', async () => {
      const client = buildClient();
      clientsRepo.findOne.mockResolvedValue(client);
      projectsRepo.count.mockResolvedValue(0);
      clientsRepo.save.mockImplementation(async (c: Client) => c);

      await service.remove('client-1');

      expect(clientsRepo.softDelete).toHaveBeenCalledWith('client-1');
      expect(clientsRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: ClientStatus.INACTIVE }),
      );
    });
  });

  describe('audit emission', () => {
    const actor = { id: 'user-1', username: 'admin' };

    it('create con actor registra audit con action=created', async () => {
      const created = buildClient({ id: 'new-client' });
      clientsRepo.save.mockResolvedValue(created);
      clientsRepo.findOneOrFail.mockResolvedValue(created);

      await service.create({ name: 'Acme' } as any, actor);

      expect(auditService.recordSafe).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: AuditEntityType.CLIENT,
          entityId: 'new-client',
          action: AuditAction.CREATED,
          userId: 'user-1',
          username: 'admin',
        }),
      );
    });

    it('update con actor registra audit con action=updated y diff de campos modificados', async () => {
      const client = buildClient({ name: 'old-name', status: ClientStatus.ACTIVE });
      clientsRepo.findOne.mockResolvedValue(client);
      clientsRepo.save.mockImplementation(async (c: Client) => c);

      await service.update('client-1', { name: 'new-name' } as any, actor);

      expect(auditService.recordSafe).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: AuditEntityType.CLIENT,
          entityId: 'client-1',
          action: AuditAction.UPDATED,
          changes: { name: { from: 'old-name', to: 'new-name' } },
        }),
      );
    });

    it('remove con actor registra audit con action=deleted', async () => {
      const client = buildClient();
      clientsRepo.findOne.mockResolvedValue(client);
      projectsRepo.count.mockResolvedValue(0);
      clientsRepo.save.mockImplementation(async (c: Client) => c);

      await service.remove('client-1', actor);

      expect(auditService.recordSafe).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: AuditEntityType.CLIENT,
          entityId: 'client-1',
          action: AuditAction.DELETED,
          userId: 'user-1',
          username: 'admin',
        }),
      );
    });

    it('cuando NO se pasa actor, no llama a audit (backward compat)', async () => {
      const client = buildClient();
      clientsRepo.findOne.mockResolvedValue(client);
      clientsRepo.save.mockImplementation(async (c: Client) => c);

      await service.update('client-1', { name: 'x' } as any);

      expect(auditService.recordSafe).not.toHaveBeenCalled();
    });
  });
});
