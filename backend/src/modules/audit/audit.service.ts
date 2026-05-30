import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AuditAction,
  AuditChanges,
  AuditEntityType,
  AuditLog,
} from './entities/audit-log.entity';

export interface RecordAuditInput {
  entityType: AuditEntityType;
  entityId: string;
  action: AuditAction;
  changes?: AuditChanges;
  userId: string | null;
  username: string | null;
}

export interface ListAuditQuery {
  entityType: AuditEntityType;
  entityId: string;
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLog)
    private readonly repo: Repository<AuditLog>,
  ) {}

  async record(input: RecordAuditInput): Promise<void> {
    const entry = this.repo.create({
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      changes: input.changes,
      userId: input.userId,
      username: input.username,
    });
    await this.repo.save(entry);
  }

  /**
   * Variante best-effort: si el log falla, loggea warn pero no propaga error.
   * Pensado para llamarse desde flows transaccionales donde no querés que
   * un fallo de auditoría rompa la operación principal.
   */
  async recordSafe(input: RecordAuditInput): Promise<void> {
    try {
      await this.record(input);
    } catch (err: any) {
      this.logger.warn(
        `Audit record failed (entityType=${input.entityType} action=${input.action}): ${err?.message}`,
      );
    }
  }

  async listForEntity(
    query: ListAuditQuery,
  ): Promise<PaginatedResult<AuditLog>> {
    const skip = (query.page - 1) * query.limit;
    const [data, total] = await this.repo.findAndCount({
      where: {
        entityType: query.entityType,
        entityId: query.entityId,
      },
      order: { createdAt: 'DESC' },
      skip,
      take: query.limit,
    });
    return { data, total, page: query.page, limit: query.limit };
  }

  /**
   * Calcula el diff entre dos objetos (before/after) y devuelve `{ field: { from, to } }`.
   * Sirve para alimentar `record()` con `action=updated`.
   */
  diff<T extends Record<string, any>>(
    before: T,
    after: T,
    skipFields: string[] = ['updatedAt', 'password'],
  ): AuditChanges {
    const changes: AuditChanges = {};
    const skip = new Set(skipFields);
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const key of keys) {
      if (skip.has(key)) continue;
      const a = before[key];
      const b = after[key];
      if (JSON.stringify(a) !== JSON.stringify(b)) {
        changes[key] = { from: a, to: b };
      }
    }
    return changes;
  }
}
