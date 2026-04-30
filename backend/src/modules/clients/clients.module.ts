import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsService } from './clients.service';
import { ClientsController } from './clients.controller';
import { Client } from './entities/client.entity';
import { ClientContact } from './entities/client-contact.entity';
import { Project } from '../projects/entities/project.entity';
import { CsvExportModule } from '../../common/export/csv-export.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Client, ClientContact, Project]),
    CsvExportModule,
  ],
  providers: [ClientsService],
  controllers: [ClientsController],
  exports: [ClientsService],
})
export class ClientsModule {}
