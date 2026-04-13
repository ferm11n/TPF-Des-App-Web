import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project, ProjectStatus } from './entities/project.entity';
import { CreateProjectDto, UpdateProjectDto } from './dto/project.dto';
import { ClientsService } from '../clients/clients.service';
import { ClientStatus } from '../clients/entities/client.entity';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private projectsRepository: Repository<Project>,
    private clientsService: ClientsService,
  ) {}

  async create(createProjectDto: CreateProjectDto): Promise<Project> {
    // Validar cliente si se proporciona
    if (createProjectDto.clientId) {
      const client = await this.clientsService.findById(createProjectDto.clientId);
      if (client.status !== ClientStatus.ACTIVE) {
        throw new BadRequestException('Client must be in Active status');
      }
    }

    const project = this.projectsRepository.create({
      name: createProjectDto.name,
      description: createProjectDto.description,
      targetCompletionDate: createProjectDto.targetCompletionDate
        ? new Date(createProjectDto.targetCompletionDate)
        : undefined,
      status: ProjectStatus.ACTIVE,
      client: createProjectDto.clientId ? { id: createProjectDto.clientId } : undefined,
    });

    return this.projectsRepository.save(project);
  }

  async findAll(): Promise<Project[]> {
    return this.projectsRepository.find({
      where: { status: ProjectStatus.ACTIVE },
      relations: ['client', 'tasks'],
    });
  }

  async findById(id: string): Promise<Project> {
    const project = await this.projectsRepository.findOne({
      where: { id, status: ProjectStatus.ACTIVE },
      relations: ['client', 'tasks'],
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  async update(id: string, updateProjectDto: UpdateProjectDto): Promise<Project> {
    const project = await this.findById(id);

    // Validar nuevo cliente si se proporciona
    if (updateProjectDto.clientId && updateProjectDto.clientId !== project.client?.id) {
      const client = await this.clientsService.findById(updateProjectDto.clientId);
      if (client.status !== ClientStatus.ACTIVE) {
        throw new BadRequestException('Client must be in Active status');
      }
      project.client = client;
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

    return this.projectsRepository.save(project);
  }

  async remove(id: string): Promise<void> {
    const project = await this.findById(id);
    await this.projectsRepository.softDelete(project.id);
  }

  // ✅ Aquí está la corrección: añadimos "| null" al tipo de retorno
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