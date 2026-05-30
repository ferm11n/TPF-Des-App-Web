import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MilestonesService } from './milestones.service';
import {
  CreateMilestoneDto,
  UpdateMilestoneDto,
} from './dto/milestone.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { Milestone } from './entities/milestone.entity';

@ApiTags('Milestones')
@Controller()
@UseGuards(JwtAuthGuard)
export class MilestonesController {
  constructor(private readonly milestonesService: MilestonesService) {}

  @Post('projects/:projectId/milestones')
  @ApiOperation({ summary: 'Crear meta intermedia para un proyecto' })
  @ApiBearerAuth()
  async create(
    @Param('projectId') projectId: string,
    @Body() dto: CreateMilestoneDto,
    @CurrentUser() user: User,
  ): Promise<Milestone> {
    return this.milestonesService.create(projectId, dto, {
      id: user.id,
      username: user.username,
    });
  }

  @Get('projects/:projectId/milestones')
  @ApiOperation({ summary: 'Listar metas de un proyecto con sus tareas' })
  @ApiBearerAuth()
  async listByProject(
    @Param('projectId') projectId: string,
  ): Promise<Milestone[]> {
    return this.milestonesService.findByProject(projectId);
  }

  @Get('milestones/:id')
  @ApiOperation({ summary: 'Detalle de una meta' })
  @ApiBearerAuth()
  async findOne(@Param('id') id: string): Promise<Milestone> {
    return this.milestonesService.findById(id);
  }

  @Put('milestones/:id')
  @ApiOperation({ summary: 'Actualizar una meta' })
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateMilestoneDto,
    @CurrentUser() user: User,
  ): Promise<Milestone> {
    return this.milestonesService.update(id, dto, {
      id: user.id,
      username: user.username,
    });
  }

  @Post('milestones/:id/complete')
  @ApiOperation({ summary: 'Marcar meta como cumplida' })
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async complete(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<Milestone> {
    return this.milestonesService.complete(id, {
      id: user.id,
      username: user.username,
    });
  }

  @Delete('milestones/:id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Dar de baja una meta (admin/manager)' })
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.milestonesService.remove(id, {
      id: user.id,
      username: user.username,
    });
  }
}
