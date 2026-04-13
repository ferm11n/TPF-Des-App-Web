import { IsString, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { TaskStatus } from '../entities/task.entity';

export class CreateTaskDto {
  @IsString()
  description!: string;

  @IsUUID()
  projectId!: string;
}

export class UpdateTaskDto {
  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(TaskStatus)
  @IsOptional()
  status?: TaskStatus;
}
