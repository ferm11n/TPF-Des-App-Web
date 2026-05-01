import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { User } from '../modules/users/entities/user.entity';
import { Project } from '../modules/projects/entities/project.entity';
import { Client } from '../modules/clients/entities/client.entity';
import { Task } from '../modules/tasks/entities/task.entity';
import { ClientContact } from '../modules/clients/entities/client-contact.entity';
import { AuditLog } from '../modules/audit/entities/audit-log.entity';
import { Milestone } from '../modules/milestones/entities/milestone.entity';

//recibe ConfigService como parámetro
export const DatabaseConfig = (configService: ConfigService): TypeOrmModuleOptions => ({
  type: 'postgres',
  host: configService.get<string>('DB_HOST'),
  port: configService.get<number>('DB_PORT'),
  username: configService.get<string>('DB_USERNAME'),
  password: configService.get<string>('DB_PASSWORD'),
  database: configService.get<string>('DB_NAME'),
  entities: [User, Project, Client, Task, ClientContact, AuditLog, Milestone],
  synchronize: true,
  logging: true,
  dropSchema: false,
  ssl:
    configService.get<string>('DB_SSL') === 'true'
      ? { rejectUnauthorized: false }
      : undefined,
});