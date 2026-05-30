import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project, ProjectStatus } from './entities/project.entity';
import { CreateProjectDto, UpdateProjectDto } from './dto/project.dto';
import { Client, ClientStatus } from '../clients/entities/client.entity';
import { AuditService } from '../audit/audit.service';
import {
  AuditAction,
  AuditEntityType,
} from '../audit/entities/audit-log.entity';
import { AuditActor } from '../clients/clients.service';
import {
  PageQueryDto,
  PaginatedResult,
  SortOrder,
} from '../../common/dto/page-query.dto';

const PROJECT_SORTABLE_FIELDS = new Set([
  'name',
  'status',
  'createdAt',
  'updatedAt',
  'targetCompletionDate',
]);

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    @InjectRepository(Project)
    private projectsRepository: Repository<Project>,
    @InjectRepository(Client)
    private clientRepository: Repository<Client>,
    private readonly auditService: AuditService,
  ) {}

  /**
   * USE CASE: validateClientAssignment
   * Valida que un cliente exista y esté activo antes de asignarlo a un proyecto
   */
  private async validateClientAssignment(clientId: string): Promise<Client> {
    this.logger.debug(`Validating client assignment: ${clientId}`);

    const client = await this.clientRepository.findOne({
      where: { id: clientId, status: ClientStatus.ACTIVE },
    });

    if (!client) {
      this.logger.warn(`Invalid client assignment attempt: ${clientId}`);
      throw new BadRequestException('Client not found or not in Active status');
    }

    return client;
  }

  /**
   * USE CASE: createProjectWithClient
   * Crea un nuevo proyecto asignado a un cliente validado
   */
  private async createProjectWithClient(
    name: string,
    description?: string,
    targetCompletionDate?: string,
    clientId?: string,
  ): Promise<Project> {
    this.logger.debug(`Creating new project: ${name}`);

    let client = undefined;
    if (clientId) {
      client = await this.validateClientAssignment(clientId);
    }

    const project = this.projectsRepository.create({
      name,
      description,
      targetCompletionDate: targetCompletionDate ? new Date(targetCompletionDate) : undefined,
      status: ProjectStatus.ACTIVE,
      client,
    });

    const savedProject = await this.projectsRepository.save(project);
    this.logger.log(`Project created successfully: ${name}`);

    return this.projectsRepository.findOneOrFail({
      where: { id: savedProject.id },
      relations: ['client', 'tasks'],
    });
  }

  /**
   * USE CASE: reassignProjectToClient
   * Reasigna un proyecto a un cliente diferente
   */
  private async reassignProjectToClient(projectId: string, newClientId: string): Promise<Client> {
    this.logger.debug(`Reassigning project ${projectId} to client ${newClientId}`);

    const project = await this.findById(projectId);

    if (project.client?.id === newClientId) {
      throw new BadRequestException('Project is already assigned to this client');
    }

    const newClient = await this.validateClientAssignment(newClientId);
    this.logger.log(`Project ${projectId} reassigned to client ${newClientId}`);

    return newClient;
  }

  /**
   * USE CASE: completeProject
   * Marca un proyecto como completado
   */
  private async completeProject(projectId: string): Promise<Project> {
    this.logger.debug(`Completing project: ${projectId}`);

    const project = await this.findById(projectId);

    if (project.status === ProjectStatus.COMPLETED) {
      throw new BadRequestException('Project is already completed');
    }

    project.status = ProjectStatus.COMPLETED;
    const completedProject = await this.projectsRepository.save(project);

    this.logger.log(`Project completed: ${projectId}`);
    return completedProject;
  }

  // ============ Standard Repository Methods ============

  async create(
    createProjectDto: CreateProjectDto,
    actor?: AuditActor,
  ): Promise<Project> {
    const created = await this.createProjectWithClient(
      createProjectDto.name,
      createProjectDto.description,
      createProjectDto.targetCompletionDate,
      createProjectDto.clientId,
    );
    if (actor) {
      await this.auditService.recordSafe({
        entityType: AuditEntityType.PROJECT,
        entityId: created.id,
        action: AuditAction.CREATED,
        userId: actor.id,
        username: actor.username,
      });
    }
    return created;
  }

  async findAll(query?: PageQueryDto): Promise<PaginatedResult<Project>> {
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;
    const sort = PROJECT_SORTABLE_FIELDS.has(query?.sort ?? '')
      ? (query!.sort as string)
      : 'createdAt';
    const order = query?.order ?? SortOrder.ASC;

    const qb = this.projectsRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.client', 'client')
      .leftJoinAndSelect('project.tasks', 'tasks');

    if (query?.q) {
      qb.where(
        '(LOWER(project.name) LIKE :q OR LOWER(client.name) LIKE :q)',
        { q: `%${query.q.toLowerCase()}%` },
      );
    }

    qb.orderBy(`project.${sort}`, order)
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  async findById(id: string): Promise<Project> {
    const project = await this.projectsRepository.findOne({
      where: { id },
      relations: ['client', 'tasks'],
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  async update(
    id: string,
    updateProjectDto: UpdateProjectDto,
    actor?: AuditActor,
  ): Promise<Project> {
    const project = await this.findById(id);

    const before = {
      name: project.name,
      description: project.description,
      status: project.status,
      targetCompletionDate: project.targetCompletionDate?.toISOString?.(),
      clientId: project.client?.id,
    };

    // Reasignar cliente si se proporciona uno diferente
    if (updateProjectDto.clientId && updateProjectDto.clientId !== project.client?.id) {
      project.client = await this.reassignProjectToClient(id, updateProjectDto.clientId);
    }

    if (updateProjectDto.name) {
      project.name = updateProjectDto.name;
    }

    if (updateProjectDto.description !== undefined) {
      project.description = updateProjectDto.description;
    }

    if (updateProjectDto.status) {
      project.status = updateProjectDto.status;
    }

    if (updateProjectDto.targetCompletionDate) {
      project.targetCompletionDate = new Date(updateProjectDto.targetCompletionDate);
    }

    const saved = await this.projectsRepository.save(project);

    if (actor) {
      const after = {
        name: saved.name,
        description: saved.description,
        status: saved.status,
        targetCompletionDate: saved.targetCompletionDate?.toISOString?.(),
        clientId: saved.client?.id,
      };
      const changes = this.auditService.diff(before, after);
      if (Object.keys(changes).length > 0) {
        await this.auditService.recordSafe({
          entityType: AuditEntityType.PROJECT,
          entityId: id,
          action: AuditAction.UPDATED,
          changes,
          userId: actor.id,
          username: actor.username,
        });
      }
    }

    return saved;
  }

  /**
   * QueryBuilder listo para stream() — endpoint de export CSV.
   * Hace LEFT JOIN con cliente para incluir el nombre.
   */
  buildExportQuery() {
    return this.projectsRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.client', 'client')
      .orderBy('project.createdAt', 'ASC');
  }

  async remove(id: string, actor?: AuditActor): Promise<void> {
    // 1. Buscamos el proyecto (esto ya valida que exista)
    const project = await this.findById(id);

    project.status = ProjectStatus.INACTIVE;

    await this.projectsRepository.save(project);

    await this.projectsRepository.softDelete(project.id);

    if (actor) {
      await this.auditService.recordSafe({
        entityType: AuditEntityType.PROJECT,
        entityId: id,
        action: AuditAction.DELETED,
        userId: actor.id,
        username: actor.username,
      });
    }

    this.logger.log(`Project soft deleted and status set to INACTIVE: ${id}`);
  }

  /**
   * Calcula métricas de tiempo del proyecto
   */
  getTimeMetrics(project: Project): { daysRemaining: number | null; isDelayed: boolean } {
    if (!project.targetCompletionDate) {
      return { daysRemaining: null, isDelayed: false };
    }

    const now = new Date();
    const target = new Date(project.targetCompletionDate);
    const daysRemaining = Math.ceil(
      (target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    );

    return {
      daysRemaining,
      isDelayed: daysRemaining < 0,
    };
  }
}