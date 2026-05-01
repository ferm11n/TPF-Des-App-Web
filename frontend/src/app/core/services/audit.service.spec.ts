import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { AuditService } from './audit.service';
import { API_BASE } from './api-base';

describe('AuditService', () => {
  let service: AuditService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuditService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AuditService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('GET /audit con entityType y entityId obligatorios', () => {
    service.list({ entityType: 'Client', entityId: 'cli-1' }).subscribe();
    const req = http.expectOne(
      (r) =>
        r.url === `${API_BASE}/audit` &&
        r.params.get('entityType') === 'Client' &&
        r.params.get('entityId') === 'cli-1',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ data: [], total: 0, page: 1, limit: 20 });
  });

  it('GET /audit propaga page y limit cuando vienen', () => {
    service
      .list({ entityType: 'Project', entityId: 'p-1', page: 3, limit: 10 })
      .subscribe();
    const req = http.expectOne(
      (r) =>
        r.params.get('page') === '3' && r.params.get('limit') === '10',
    );
    req.flush({ data: [], total: 0, page: 3, limit: 10 });
  });

  it('parsea correctamente el response paginado', (done) => {
    const expected = {
      data: [
        {
          id: 'a-1',
          entityType: 'Project',
          entityId: 'p-1',
          action: 'updated',
          changes: { name: { from: 'old', to: 'new' } },
          userId: 'u-1',
          username: 'admin',
          createdAt: '2026-04-30T22:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
    };

    service.list({ entityType: 'Project', entityId: 'p-1' }).subscribe((r) => {
      expect(r).toEqual(expected as any);
      done();
    });

    http.expectOne(`${API_BASE}/audit?entityType=Project&entityId=p-1`).flush(expected);
  });
});
