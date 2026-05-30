import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export enum AuditEntityType {
  USER = 'User',
  CLIENT = 'Client',
  PROJECT = 'Project',
  TASK = 'Task',
  CLIENT_CONTACT = 'ClientContact',
  MILESTONE = 'Milestone',
}

export enum AuditAction {
  CREATED = 'created',
  UPDATED = 'updated',
  DELETED = 'deleted',
  RESTORED = 'restored',
  LOGIN_BLOCKED = 'login_blocked',
}

export interface AuditChanges {
  [field: string]: { from: unknown; to: unknown };
}

@Entity('audit_log')
@Index(['entityType', 'entityId'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'enum', enum: AuditEntityType })
  entityType!: AuditEntityType;

  @Column({ type: 'varchar', length: 64 })
  entityId!: string;

  @Column({ type: 'enum', enum: AuditAction })
  action!: AuditAction;

  @Column({ type: 'jsonb', nullable: true })
  changes?: AuditChanges | null;

  @Column({ type: 'uuid', nullable: true })
  userId?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  username?: string | null;

  @CreateDateColumn()
  createdAt!: Date;
}
