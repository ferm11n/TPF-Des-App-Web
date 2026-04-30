import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ProjectsService } from './projects.service';
import { Project, ProjectStatus } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let http: HttpTestingController;
  const base = environment.apiUrl + '/projects';

  const sampleProject: Project = {
    id: 'p-1',
    name: 'Project X',
    description: 'desc',
    status: ProjectStatus.ACTIVE,
    targetCompletionDate: '2026-12-31',
    client: null,
    tasks: [],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProjectsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('list', () => {
    it('hace GET /projects y devuelve el listado', (done) => {
      service.list().subscribe((projects) => {
        expect(projects).toEqual([sampleProject]);
        done();
      });
      const req = http.expectOne(base);
      expect(req.request.method).toBe('GET');
      req.flush([sampleProject]);
    });
  });

  describe('getById', () => {
    it('hace GET /projects/:id', (done) => {
      service.getById('p-1').subscribe((p) => {
        expect(p).toEqual(sampleProject);
        done();
      });
      const req = http.expectOne(`${base}/p-1`);
      expect(req.request.method).toBe('GET');
      req.flush(sampleProject);
    });
  });

  describe('create', () => {
    it('hace POST con payload', (done) => {
      service
        .create({
          name: 'Nuevo',
          targetCompletionDate: '2027-06-30',
          clientId: 'c-1',
        })
        .subscribe((p) => {
          expect(p.id).toBe('p-1');
          done();
        });
      const req = http.expectOne(base);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        name: 'Nuevo',
        targetCompletionDate: '2027-06-30',
        clientId: 'c-1',
      });
      req.flush(sampleProject);
    });

    it('propaga 400 cuando el cliente no está activo', (done) => {
      service.create({ name: 'X', clientId: 'baja' }).subscribe({
        next: () => done.fail('debería fallar'),
        error: (err) => {
          expect(err.status).toBe(400);
          expect(err.error.message).toContain('Active');
          done();
        },
      });
      http
        .expectOne(base)
        .flush(
          { message: 'Client not found or not in Active status' },
          { status: 400, statusText: 'Bad Request' },
        );
    });
  });

  describe('update', () => {
    it('hace PUT y devuelve el proyecto actualizado', (done) => {
      service.update('p-1', { name: 'Renamed' }).subscribe((p) => {
        expect(p.name).toBe('Project X');
        done();
      });
      const req = http.expectOne(`${base}/p-1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ name: 'Renamed' });
      req.flush(sampleProject);
    });
  });

  describe('complete', () => {
    it('hace PUT con status=Finalizado', (done) => {
      service.complete('p-1').subscribe(() => done());
      const req = http.expectOne(`${base}/p-1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ status: ProjectStatus.COMPLETED });
      req.flush({ ...sampleProject, status: ProjectStatus.COMPLETED });
    });
  });

  describe('remove', () => {
    it('hace DELETE', (done) => {
      service.remove('p-1').subscribe(() => done());
      const req = http.expectOne(`${base}/p-1`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null);
    });

    it('propaga 403 cuando no es admin/manager', (done) => {
      service.remove('p-1').subscribe({
        next: () => done.fail('debería fallar'),
        error: (err) => {
          expect(err.status).toBe(403);
          done();
        },
      });
      http
        .expectOne(`${base}/p-1`)
        .flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    });
  });
});
