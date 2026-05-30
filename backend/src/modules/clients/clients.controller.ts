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
import { ClientsService } from './clients.service';
import { CreateClientDto, UpdateClientDto } from './dto/client.dto';
import { PageQueryDto, PaginatedResult } from '../../common/dto/page-query.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { Client } from './entities/client.entity';
import { CsvExportService } from '../../common/export/csv-export.service';

@ApiTags('Clients')
@Controller('clients')
@UseGuards(JwtAuthGuard)
export class ClientsController {
  constructor(
    private readonly clientsService: ClientsService,
    private readonly csvExport: CsvExportService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new client' })
  @ApiBearerAuth()
  async create(
    @Body() createClientDto: CreateClientDto,
    @CurrentUser() user: User,
  ): Promise<Client> {
    return this.clientsService.create(createClientDto, {
      id: user.id,
      username: user.username,
    });
  }

  @Get('export')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Exportar clientes activos a CSV (admin/manager)' })
  @ApiBearerAuth()
  async export(@Res() response: Response): Promise<void> {
    const filename = `clientes-${new Date().toISOString().slice(0, 10)}.csv`;
    await this.csvExport.streamCsv({
      response,
      filename,
      columns: [
        { key: 'id', header: 'ID' },
        { key: 'name', header: 'Nombre' },
        { key: 'status', header: 'Estado' },
        { key: 'createdAt', header: 'Creado el' },
        { key: 'updatedAt', header: 'Actualizado el' },
      ],
      queryBuilder: this.clientsService.buildExportQuery(),
      transform: (row: any) => ({
        id: row.client_id ?? row.id,
        name: row.client_name ?? row.name,
        status: row.client_status ?? row.status,
        createdAt: (row.client_createdAt ?? row.createdAt)?.toISOString?.() ?? '',
        updatedAt: (row.client_updatedAt ?? row.updatedAt)?.toISOString?.() ?? '',
      }),
    });
  }

  @Get()
  @ApiOperation({
    summary: 'List active clients with pagination/sort/search',
  })
  @ApiBearerAuth()
  async findAll(@Query() query: PageQueryDto): Promise<PaginatedResult<Client>> {
    return this.clientsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get client by ID' })
  @ApiBearerAuth()
  async findOne(@Param('id') id: string): Promise<Client> {
    return this.clientsService.findById(id);
  }

  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Update client (admin/manager)' })
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id') id: string,
    @Body() updateClientDto: UpdateClientDto,
    @CurrentUser() user: User,
  ): Promise<Client> {
    return this.clientsService.update(id, updateClientDto, {
      id: user.id,
      username: user.username,
    });
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Dar de baja un cliente (admin/manager)' })
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.clientsService.remove(id, {
      id: user.id,
      username: user.username,
    });
  }
}
