import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task, TaskStatus } from './entities/task.entity';
import { CreateTaskDto, UpdateTaskDto } from './dto/task.dto';
import { ProjectsService } from '../projects/projects.service';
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

const TASK_SORTABLE_FIELDS = new Set([
  'description',
  'status',
  'createdAt',
  'updatedAt',
]);

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private tasksRepository: Repository<Task>,
    private projectsService: ProjectsService,
    private readonly auditService: AuditService,
  ) {}

  async create(createTaskDto: CreateTaskDto, actor?: AuditActor): Promise<Task> {
    // Validar que el proyecto existe
    const project = await this.projectsService.findById(createTaskDto.projectId);

    const task = this.tasksRepository.create({
      description: createTaskDto.description,
      status: TaskStatus.PENDING,
      project,
      milestoneId: createTaskDto.milestoneId ?? null,
    });

    const saved = await this.tasksRepository.save(task);
    if (actor) {
      await this.auditService.recordSafe({
        entityType: AuditEntityType.TASK,
        entityId: saved.id,
        action: AuditAction.CREATED,
        userId: actor.id,
        username: actor.username,
      });
    }
    return saved;
  }

  async findByProject(projectId: string): Promise<Task[]> {
    // No filtramos por status: TypeORM excluye soft-deleted (Baja).
    // El frontend filtra entre Pendientes y Finalizadas con tabs.
    return this.tasksRepository.find({
      where: { project: { id: projectId } },
      relations: ['project'],
    });
  }

  async findById(id: string): Promise<Task> {
    const task = await this.tasksRepository.findOne({
      where: { id },
      relations: ['project'],
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  async update(
    id: string,
    updateTaskDto: UpdateTaskDto,
    actor?: AuditActor,
  ): Promise<Task> {
    const task = await this.findById(id);

    const before = { description: task.description, status: task.status };

    if (updateTaskDto.description !== undefined) {
      task.description = updateTaskDto.description;
    }

    if (updateTaskDto.status) {
      task.status = updateTaskDto.status;
    }

    if (updateTaskDto.milestoneId !== undefined) {
      task.milestoneId = updateTaskDto.milestoneId;
    }

    const saved = await this.tasksRepository.save(task);

    if (actor) {
      const after = { description: saved.description, status: saved.status };
      const changes = this.auditService.diff(before, after);
      if (Object.keys(changes).length > 0) {
        await this.auditService.recordSafe({
          entityType: AuditEntityType.TASK,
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

  async remove(id: string, actor?: AuditActor): Promise<void> {
    const task = await this.findById(id);

    // 1. Cambiamos el estado a INACTIVE (baja)
    task.status = TaskStatus.INACTIVE;
    await this.tasksRepository.save(task);

    await this.tasksRepository.softDelete(task.id);

    if (actor) {
      await this.auditService.recordSafe({
        entityType: AuditEntityType.TASK,
        entityId: id,
        action: AuditAction.DELETED,
        userId: actor.id,
        username: actor.username,
      });
    }
  }

  async removeByProject(projectId: string): Promise<void> {
    // 1. Actualizamos masivamente el estado de todas las tareas del proyecto a INACTIVE
    await this.tasksRepository.update(
      { project: { id: projectId } },
      { status: TaskStatus.INACTIVE }
    );
    
    await this.tasksRepository.softDelete({
      project: { id: projectId },
    });
  }

  /**
   * QueryBuilder para export CSV. Trae todas las no-baja con su proyecto.
   */
  buildExportQuery() {
    return this.tasksRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.project', 'project')
      .orderBy('task.createdAt', 'ASC');
  }

  async findAll(): Promise<Task[]> {
    // Solo pendientes — usado por el dashboard para el KPI de "tareas pendientes".
    // Los listados por proyecto traen todas (vía findByProject).
    return this.tasksRepository.find({
      where: { status: TaskStatus.PENDING },
      relations: ['project'],
    });
  }

  /**
   * Listado paginado/filtrable. Usado por endpoint principal /tasks.
   * - projectId: filtra por proyecto (opcional)
   * - q: search en description
   * - sort/order/page/limit: estándar PageQueryDto
   */
  async findPaginated(
    projectId: string | undefined,
    query: PageQueryDto,
  ): Promise<PaginatedResult<Task>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const sort = TASK_SORTABLE_FIELDS.has(query.sort ?? '')
      ? (query.sort as string)
      : 'createdAt';
    const order = query.order ?? SortOrder.ASC;

    const qb = this.tasksRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.project', 'project');

    if (projectId) {
      qb.where('task.projectId = :projectId', { projectId });
    }

    if (query.q) {
      qb.andWhere('LOWER(task.description) LIKE :q', {
        q: `%${query.q.toLowerCase()}%`,
      });
    }

    qb.orderBy(`task.${sort}`, order)
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }
}
