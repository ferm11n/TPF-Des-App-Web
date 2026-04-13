import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
} from 'typeorm';
import { ClientContact } from './client-contact.entity';
import { Project } from '../../projects/entities/project.entity';

export enum ClientStatus {
  ACTIVE = 'Activo',
  INACTIVE = 'Baja',
}

@Entity('clients')
export class Client {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 150 })
  name!: string;

  @Column({ type: 'enum', enum: ClientStatus, default: ClientStatus.ACTIVE })
  status!: ClientStatus;

  @OneToMany(() => ClientContact, (contact) => contact.client, {
    cascade: true,
    eager: true,
  })
  contacts!: ClientContact[];

  @OneToMany(() => Project, (project) => project.client)
  projects!: Project[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt?: Date;
}