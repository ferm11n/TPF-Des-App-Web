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
import { PageQueryDto, PaginatedResult } from '../../common/dto/page-query.dto';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { CreateProjectDto, UpdateProjectDto } from './dto/project.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { Project } from './entities/project.entity';
import { CsvExportService } from '../../common/export/csv-export.service';

@ApiTags('Projects')
@Controller('projects')
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly csvExport: CsvExportService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new project' })
  @ApiBearerAuth()
  async create(
    @Body() createProjectDto: CreateProjectDto,
    @CurrentUser() user: User,
  ): Promise<Project> {
    return this.projectsService.create(createProjectDto, {
      id: user.id,
      username: user.username,
    });
  }

  @Get('export')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Exportar proyectos a CSV (admin/manager)' })
  @ApiBearerAuth()
  async export(@Res() response: Response): Promise<void> {
    const filename = `proyectos-${new Date().toISOString().slice(0, 10)}.csv`;
    await this.csvExport.streamCsv({
      response,
      filename,
      columns: [
        { key: 'id', header: 'ID' },
        { key: 'name', header: 'Nombre' },
        { key: 'description', header: 'Descripción' },
        { key: 'status', header: 'Estado' },
        { key: 'targetCompletionDate', header: 'Fecha objetivo' },
        { key: 'clientName', header: 'Cliente' },
        { key: 'createdAt', header: 'Creado el' },
      ],
      queryBuilder: this.projectsService.buildExportQuery(),
      transform: (row: any) => ({
        id: row.project_id,
        name: row.project_name,
        description: row.project_description ?? '',
        status: row.project_status,
        targetCompletionDate: row.project_targetCompletionDate
          ? new Date(row.project_targetCompletionDate).toISOString().slice(0, 10)
          : '',
        clientName: row.client_name ?? '',
        createdAt: row.project_createdAt?.toISOString?.() ?? '',
      }),
    });
  }

  @Get()
  @ApiOperation({
    summary: 'List projects with pagination/sort/search',
  })
  @ApiBearerAuth()
  async findAll(
    @Query() query: PageQueryDto,
  ): Promise<PaginatedResult<Project>> {
    return this.projectsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get project by ID' })
  @ApiBearerAuth()
  async findOne(@Param('id') id: string): Promise<Project> {
    return this.projectsService.findById(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update project' })
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id') id: string,
    @Body() updateProjectDto: UpdateProjectDto,
    @CurrentUser() user: User,
  ): Promise<Project> {
    return this.projectsService.update(id, updateProjectDto, {
      id: user.id,
      username: user.username,
    });
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Dar de baja un proyecto (admin/manager)' })
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.projectsService.remove(id, {
      id: user.id,
      username: user.username,
    });
  }
}
