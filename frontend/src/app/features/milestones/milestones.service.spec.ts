import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { MilestonesService } from './milestones.service';
import { MilestoneStatus } from '../../shared/models';
import { API_BASE } from '../../core/services/api-base';

describe('MilestonesService', () => {
  let service: MilestonesService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        MilestonesService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(MilestonesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('listByProject hace GET al endpoint anidado', () => {
    service.listByProject('p-1').subscribe();
    const req = http.expectOne(`${API_BASE}/projects/p-1/milestones`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('create hace POST al endpoint anidado con el payload', () => {
    service.create('p-1', { name: 'Sprint 1' }).subscribe();
    const req = http.expectOne(`${API_BASE}/projects/p-1/milestones`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Sprint 1' });
    req.flush({ id: 'm-1', name: 'Sprint 1', status: MilestoneStatus.ACTIVE });
  });

  it('update hace PUT a /milestones/:id', () => {
    service.update('m-1', { name: 'renamed' }).subscribe();
    const req = http.expectOne(`${API_BASE}/milestones/m-1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'renamed' });
    req.flush({});
  });

  it('complete hace POST a /milestones/:id/complete', () => {
    service.complete('m-1').subscribe();
    const req = http.expectOne(`${API_BASE}/milestones/m-1/complete`);
    expect(req.request.method).toBe('POST');
    req.flush({});
  });

  it('remove hace DELETE a /milestones/:id', () => {
    service.remove('m-1').subscribe();
    const req = http.expectOne(`${API_BASE}/milestones/m-1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });
});
