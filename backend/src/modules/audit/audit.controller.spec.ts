import { Test, TestingModule } from '@nestjs/testing';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuditEntityType } from './entities/audit-log.entity';

describe('AuditController', () => {
  let controller: AuditController;
  let service: jest.Mocked<AuditService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuditController],
      providers: [
        {
          provide: AuditService,
          useValue: { listForEntity: jest.fn() },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AuditController);
    service = module.get(AuditService);
  });

  it('GET /audit propaga query a AuditService.listForEntity', async () => {
    service.listForEntity.mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 20,
    } as any);

    await controller.list({
      entityType: AuditEntityType.PROJECT,
      entityId: 'p-1',
      page: 2,
      limit: 10,
    });

    expect(service.listForEntity).toHaveBeenCalledWith({
      entityType: AuditEntityType.PROJECT,
      entityId: 'p-1',
      page: 2,
      limit: 10,
    });
  });

  it('GET /audit devuelve el shape paginado tal cual lo da el service', async () => {
    const expected = {
      data: [{ id: 'a-1' } as any],
      total: 1,
      page: 1,
      limit: 20,
    };
    service.listForEntity.mockResolvedValue(expected as any);

    const result = await controller.list({
      entityType: AuditEntityType.CLIENT,
      entityId: 'cli-1',
      page: 1,
      limit: 20,
    });

    expect(result).toEqual(expected);
  });

  it('endpoint protegido por JwtAuthGuard', () => {
    const guards = Reflect.getMetadata('__guards__', controller.list);
    expect(guards).toBeDefined();
    expect(guards.length).toBeGreaterThan(0);
  });
});
