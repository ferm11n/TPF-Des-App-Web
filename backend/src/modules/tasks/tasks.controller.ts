import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TasksService } from './tasks.service';
import { CreateTaskDto, UpdateTaskDto } from './dto/task.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { Task } from './entities/task.entity';
import { CsvExportService } from '../../common/export/csv-export.service';

@ApiTags('Tasks')
@Controller('tasks')
@UseGuards(JwtAuthGuard)
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly csvExport: CsvExportService,
  ) {}

  @Get('export')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Exportar tareas a CSV (admin/manager)' })
  @ApiBearerAuth()
  async export(@Res() response: Response): Promise<void> {
    const filename = `tareas-${new Date().toISOString().slice(0, 10)}.csv`;
    await this.csvExport.streamCsv({
      response,
      filename,
      columns: [
        { key: 'id', header: 'ID' },
        { key: 'description', header: 'Descripción' },
        { key: 'status', header: 'Estado' },
        { key: 'projectName', header: 'Proyecto' },
        { key: 'createdAt', header: 'Creada el' },
      ],
      queryBuilder: this.tasksService.buildExportQuery(),
      transform: (row: any) => ({
        id: row.task_id,
        description: row.task_description,
        status: row.task_status,
        projectName: row.project_name ?? '',
        createdAt: row.task_createdAt?.toISOString?.() ?? '',
      }),
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a new task' })
  @ApiBearerAuth()
  async create(
    @Body() createTaskDto: CreateTaskDto,
    @CurrentUser() user: User,
  ): Promise<Task> {
    return this.tasksService.create(createTaskDto, {
      id: user.id,
      username: user.username,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all tasks' })
  @ApiBearerAuth()
  async findAll(
    @Query('projectId') projectId?: string,
  ): Promise<Task[]> {
    if (projectId) {
      return this.tasksService.findByProject(projectId);
    }
    return this.tasksService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get task by ID' })
  @ApiBearerAuth()
  async findOne(@Param('id') id: string): Promise<Task> {
    return this.tasksService.findById(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update task' })
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id') id: string,
    @Body() updateTaskDto: UpdateTaskDto,
    @CurrentUser() user: User,
  ): Promise<Task> {
    return this.tasksService.update(id, updateTaskDto, {
      id: user.id,
      username: user.username,
    });
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Dar de baja una tarea (admin/manager)' })
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.tasksService.remove(id, {
      id: user.id,
      username: user.username,
    });
  }
}
