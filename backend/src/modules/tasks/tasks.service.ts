import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task, TaskStatus } from './entities/task.entity';
import { CreateTaskDto, UpdateTaskDto } from './dto/task.dto';
import { ProjectsService } from '../projects/projects.service';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private tasksRepository: Repository<Task>,
    private projectsService: ProjectsService,
  ) {}

  async create(createTaskDto: CreateTaskDto): Promise<Task> {
    // Validar que el proyecto existe
    const project = await this.projectsService.findById(createTaskDto.projectId);

    const task = this.tasksRepository.create({
      description: createTaskDto.description,
      status: TaskStatus.PENDING,
      project,
    });

    return this.tasksRepository.save(task);
  }

  async findByProject(projectId: string): Promise<Task[]> {
    return this.tasksRepository.find({
      where: {
        project: { id: projectId },
        status: TaskStatus.PENDING,
      },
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

  async update(id: string, updateTaskDto: UpdateTaskDto): Promise<Task> {
    const task = await this.findById(id);

    if (updateTaskDto.description !== undefined) {
      task.description = updateTaskDto.description;
    }

    if (updateTaskDto.status) {
      task.status = updateTaskDto.status;
    }

    return this.tasksRepository.save(task);
  }

  async remove(id: string): Promise<void> {
    const task = await this.findById(id);
    
    // 1. Cambiamos el estado a INACTIVE (baja)
    task.status = TaskStatus.INACTIVE;
    await this.tasksRepository.save(task);
    
    await this.tasksRepository.softDelete(task.id);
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

  async findAll(): Promise<Task[]> {
    return this.tasksRepository.find({
      where: { status: TaskStatus.PENDING },
      relations: ['project'],
    });
  }
}
