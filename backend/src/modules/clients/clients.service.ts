import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Client, ClientStatus } from './entities/client.entity';
import { ClientContact, ContactType } from './entities/client-contact.entity';
import { CreateClientDto, UpdateClientDto } from './dto/client.dto';
import { Project } from '../projects/entities/project.entity';
import { AuditService } from '../audit/audit.service';
import {
  AuditAction,
  AuditEntityType,
} from '../audit/entities/audit-log.entity';
import {
  PageQueryDto,
  PaginatedResult,
  SortOrder,
} from '../../common/dto/page-query.dto';

export interface AuditActor {
  id: string;
  username: string;
}

const CLIENT_SORTABLE_FIELDS = new Set(['name', 'status', 'createdAt', 'updatedAt']);

@Injectable()
export class ClientsService {
  private readonly logger = new Logger(ClientsService.name);

  constructor(
    @InjectRepository(Client)
    private clientsRepository: Repository<Client>,
    @InjectRepository(ClientContact)
    private contactsRepository: Repository<ClientContact>,
    @InjectRepository(Project)
    private projectsRepository: Repository<Project>,
    private readonly auditService: AuditService,
  ) {}

  /**
   * USE CASE: createClientWithContacts
   * Crea un nuevo cliente con sus contactos asociados
   */
  private async createClientWithContacts(
    name: string,
    contacts?: Array<{ type: ContactType; value: string }>,
  ): Promise<Client> {
    this.logger.debug(`Creating new client: ${name}`);

    const client = this.clientsRepository.create({
      name,
      status: ClientStatus.ACTIVE,
    });

    const savedClient = await this.clientsRepository.save(client);

    if (contacts && contacts.length > 0) {
      const clientContacts = contacts.map((contact) =>
        this.contactsRepository.create({ ...contact, client: savedClient }),
      );
      savedClient.contacts = await this.contactsRepository.save(clientContacts);
    }

    const result = await this.clientsRepository.findOneOrFail({
      where: { id: savedClient.id },
      relations: ['contacts'],
    });

    this.logger.log(`Client created successfully: ${name}`);
    return result;
  }

  /**
   * USE CASE: updateClientContacts
   * Actualiza los contactos de un cliente
   */
  private async updateClientContacts(
    clientId: string,
    contacts: Array<{ type: ContactType; value: string }>,
  ): Promise<ClientContact[]> {
    this.logger.debug(`Updating contacts for client: ${clientId}`);

    // Eliminar contactos existentes
    await this.contactsRepository.delete({ client: { id: clientId } });

    // Crear nuevos contactos
    const client = { id: clientId } as any;
    const newContacts = contacts.map((contact) =>
      this.contactsRepository.create({ ...contact, client }),
    );

    return this.contactsRepository.save(newContacts);
  }

  /**
   * USE CASE: deactivateClientIfPossible
   * Desactiva un cliente validando que no tenga proyectos activos
   */
  private async deactivateClientIfPossible(clientId: string): Promise<Client> {
    this.logger.debug(`Attempting to deactivate client: ${clientId}`);

    // Misma regla que remove(): un cliente con cualquier proyecto asociado
    // (sin importar su estado) no puede darse de baja.
    const projectCount = await this.projectsRepository.count({
      where: { client: { id: clientId } },
    });

    if (projectCount > 0) {
      this.logger.warn(
        `Cannot deactivate client ${clientId}: has ${projectCount} associated project(s)`,
      );
      throw new ConflictException(
        `Cannot deactivate client with ${projectCount} associated project(s)`,
      );
    }

    const client = await this.findById(clientId);
    client.status = ClientStatus.INACTIVE;
    const updatedClient = await this.clientsRepository.save(client);

    this.logger.log(`Client deactivated successfully: ${clientId}`);
    return updatedClient;
  }


  async create(
    createClientDto: CreateClientDto,
    actor?: AuditActor,
  ): Promise<Client> {
    const created = await this.createClientWithContacts(
      createClientDto.name,
      createClientDto.contacts,
    );
    if (actor) {
      await this.auditService.recordSafe({
        entityType: AuditEntityType.CLIENT,
        entityId: created.id,
        action: AuditAction.CREATED,
        userId: actor.id,
        username: actor.username,
      });
    }
    return created;
  }

  async findAll(query?: PageQueryDto): Promise<PaginatedResult<Client>> {
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;
    const sort = CLIENT_SORTABLE_FIELDS.has(query?.sort ?? '')
      ? (query!.sort as string)
      : 'createdAt';
    const order = query?.order ?? SortOrder.ASC;

    const qb = this.clientsRepository
      .createQueryBuilder('client')
      .leftJoinAndSelect('client.contacts', 'contacts')
      .leftJoinAndSelect('client.projects', 'projects')
      .where('client.status = :status', { status: ClientStatus.ACTIVE });

    if (query?.q) {
      qb.andWhere('LOWER(client.name) LIKE :q', {
        q: `%${query.q.toLowerCase()}%`,
      });
    }

    qb.orderBy(`client.${sort}`, order)
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  async findById(id: string): Promise<Client> {
    const client = await this.clientsRepository.findOne({
      where: { id, status: ClientStatus.ACTIVE },
      relations: ['contacts', 'projects'],
    });

    if (!client) {
      throw new NotFoundException('Client not found');
    }

    return client;
  }

  async update(
    id: string,
    updateClientDto: UpdateClientDto,
    actor?: AuditActor,
  ): Promise<Client> {
    const client = await this.findById(id);

    // Snapshot pre-cambio para diff
    const before = { name: client.name, status: client.status };

    // Validar cambio de estado a "Inactivo"
    if (
      updateClientDto.status === ClientStatus.INACTIVE &&
      client.status === ClientStatus.ACTIVE
    ) {
      const deactivated = await this.deactivateClientIfPossible(id);
      if (actor) {
        await this.auditService.recordSafe({
          entityType: AuditEntityType.CLIENT,
          entityId: id,
          action: AuditAction.UPDATED,
          changes: this.auditService.diff(before, {
            name: deactivated.name,
            status: deactivated.status,
          }),
          userId: actor.id,
          username: actor.username,
        });
      }
      return deactivated;
    }

    // Actualizar nombre
    if (updateClientDto.name) {
      client.name = updateClientDto.name;
    }

    // Actualizar estado
    if (updateClientDto.status) {
      client.status = updateClientDto.status;
    }

    const updatedClient = await this.clientsRepository.save(client);

    // Actualizar contactos si se proporcionan
    if (updateClientDto.contacts && updateClientDto.contacts.length > 0) {
      updatedClient.contacts = await this.updateClientContacts(id, updateClientDto.contacts);
    }

    if (actor) {
      const after = {
        name: updatedClient.name,
        status: updatedClient.status,
      };
      const changes = this.auditService.diff(before, after);
      if (Object.keys(changes).length > 0) {
        await this.auditService.recordSafe({
          entityType: AuditEntityType.CLIENT,
          entityId: id,
          action: AuditAction.UPDATED,
          changes,
          userId: actor.id,
          username: actor.username,
        });
      }
    }

    return updatedClient;
  }

  /**
   * Devuelve un QueryBuilder listo para stream() — usado por el endpoint
   * de export CSV. Solo trae clientes activos. No incluye relaciones
   * para que el cursor sea eficiente sobre la tabla principal.
   */
  buildExportQuery() {
    return this.clientsRepository
      .createQueryBuilder('client')
      .where('client.status = :status', { status: ClientStatus.ACTIVE })
      .orderBy('client.createdAt', 'ASC');
  }

  async remove(id: string, actor?: AuditActor): Promise<void> {
    const client = await this.findById(id);

    //validamos regla de negocio
    const projectCount = await this.projectsRepository.count({
      where: { client: { id } },
    });

    if (projectCount > 0) {
      this.logger.warn(`Cannot delete client ${id}: has associated projects`);
      throw new ConflictException(
        'Cannot delete client with associated projects',
      );
    }

    client.status = ClientStatus.INACTIVE;
    await this.clientsRepository.save(client);

    await this.clientsRepository.softDelete(client.id);

    if (actor) {
      await this.auditService.recordSafe({
        entityType: AuditEntityType.CLIENT,
        entityId: id,
        action: AuditAction.DELETED,
        userId: actor.id,
        username: actor.username,
      });
    }

    this.logger.log(`Client soft deleted and status set to INACTIVE: ${id}`);
  }
}
