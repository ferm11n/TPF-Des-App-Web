import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Milestone, MilestoneStatus } from './entities/milestone.entity';
import { Project } from '../projects/entities/project.entity';
import { CreateMilestoneDto, UpdateMilestoneDto } from './dto/milestone.dto';
import { AuditActor } from '../clients/clients.service';
import { AuditService } from '../audit/audit.service';
import {
  AuditAction,
  AuditEntityType,
} from '../audit/entities/audit-log.entity';

@Injectable()
export class MilestonesService {
  private readonly logger = new Logger(MilestonesService.name);

  constructor(
    @InjectRepository(Milestone)
    private readonly repo: Repository<Milestone>,
    @InjectRepository(Project)
    private readonly projectsRepo: Repository<Project>,
    private readonly auditService: AuditService,
  ) {}

  async create(
    projectId: string,
    dto: CreateMilestoneDto,
    actor?: AuditActor,
  ): Promise<Milestone> {
    const project = await this.projectsRepo.findOne({ where: { id: projectId } });
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const milestone = this.repo.create({
      name: dto.name,
      description: dto.description,
      targetDate: dto.targetDate ? new Date(dto.targetDate) : undefined,
      status: MilestoneStatus.ACTIVE,
      projectId,
    });
    const saved = await this.repo.save(milestone);

    if (actor) {
      await this.auditService.recordSafe({
        entityType: AuditEntityType.MILESTONE,
        entityId: saved.id,
        action: AuditAction.CREATED,
        userId: actor.id,
        username: actor.username,
      });
    }
    return saved;
  }

  async findByProject(projectId: string): Promise<Milestone[]> {
    return this.repo.find({
      where: { projectId },
      relations: ['tasks'],
      order: { createdAt: 'ASC' },
    });
  }

  async findById(id: string): Promise<Milestone> {
    const milestone = await this.repo.findOne({
      where: { id },
      relations: ['tasks', 'project'],
    });
    if (!milestone) {
      throw new NotFoundException('Milestone not found');
    }
    return milestone;
  }

  async update(
    id: string,
    dto: UpdateMilestoneDto,
    actor?: AuditActor,
  ): Promise<Milestone> {
    const milestone = await this.findById(id);

    // Cambios a status=Baja deben ir vía softDelete (ruta DELETE), no por update
    if (dto.status === MilestoneStatus.INACTIVE) {
      throw new BadRequestException(
        'Para dar de baja una meta usá el endpoint DELETE',
      );
    }

    const before = {
      name: milestone.name,
      description: milestone.description,
      targetDate: milestone.targetDate,
      status: milestone.status,
    };

    if (dto.name !== undefined) milestone.name = dto.name;
    if (dto.description !== undefined) milestone.description = dto.description;
    if (dto.targetDate !== undefined) {
      milestone.targetDate = dto.targetDate ? new Date(dto.targetDate) : null;
    }
    if (dto.status !== undefined) milestone.status = dto.status;

    const saved = await this.repo.save(milestone);

    if (actor) {
      const after = {
        name: saved.name,
        description: saved.description,
        targetDate: saved.targetDate,
        status: saved.status,
      };
      const changes = this.auditService.diff(before, after);
      if (Object.keys(changes).length > 0) {
        await this.auditService.recordSafe({
          entityType: AuditEntityType.MILESTONE,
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

  async complete(id: string, actor?: AuditActor): Promise<Milestone> {
    const milestone = await this.findById(id);
    if (milestone.status === MilestoneStatus.COMPLETED) {
      throw new BadRequestException('La meta ya está cumplida');
    }
    milestone.status = MilestoneStatus.COMPLETED;
    const saved = await this.repo.save(milestone);

    if (actor) {
      await this.auditService.recordSafe({
        entityType: AuditEntityType.MILESTONE,
        entityId: id,
        action: AuditAction.UPDATED,
        changes: { status: { from: 'Activa', to: 'Cumplida' } },
        userId: actor.id,
        username: actor.username,
      });
    }
    return saved;
  }

  async remove(id: string, actor?: AuditActor): Promise<void> {
    const milestone = await this.findById(id);
    milestone.status = MilestoneStatus.INACTIVE;
    await this.repo.save(milestone);
    await this.repo.softDelete(milestone.id);

    if (actor) {
      await this.auditService.recordSafe({
        entityType: AuditEntityType.MILESTONE,
        entityId: id,
        action: AuditAction.DELETED,
        userId: actor.id,
        username: actor.username,
      });
    }
  }
}
