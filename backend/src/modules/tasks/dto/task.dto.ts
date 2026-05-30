import { IsString, IsEnum, IsOptional, IsUUID, MinLength, MaxLength, IsNotEmpty, ValidateIf } from 'class-validator';
import { TaskStatus } from '../entities/task.entity';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(500)
  description!: string;

  @IsUUID()
  @IsNotEmpty()
  projectId!: string;

  @IsOptional()
  @IsUUID()
  milestoneId?: string;
}

export class UpdateTaskDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(500)
  @IsOptional()
  description?: string;

  @IsEnum(TaskStatus)
  @IsOptional()
  status?: TaskStatus;

  // null permite desasignar la meta
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsUUID()
  milestoneId?: string | null;
}
