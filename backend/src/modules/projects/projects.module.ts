import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsService } from './projects.service';
import { ProjectsController } from './projects.controller';
import { Project } from './entities/project.entity';
import { Client } from '../clients/entities/client.entity';

import { CsvExportModule } from '../../common/export/csv-export.module';

@Module({
  imports: [TypeOrmModule.forFeature([Project, Client]), CsvExportModule],
  providers: [ProjectsService],
  controllers: [ProjectsController],
  exports: [ProjectsService],
})
export class ProjectsModule {}
