import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TasksService } from './tasks.service';
import { Task, TaskStatus } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('TasksService', () => {
  let service: TasksService;
  let http: HttpTestingController;
  const base = environment.apiUrl + '/tasks';

  const sampleTask: Task = {
    id: 't-1',
    description: 'Hacer X',
    status: TaskStatus.PENDING,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TasksService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('list', () => {
    it('hace GET sin params cuando no se especifica projectId', (done) => {
      service.list().subscribe((tasks) => {
        expect(tasks).toEqual([sampleTask]);
        done();
      });
      const req = http.expectOne(base);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.has('projectId')).toBe(false);
      req.flush([sampleTask]);
    });

    it('hace GET con ?projectId cuando se filtra por proyecto', (done) => {
      service.list('p-1').subscribe(() => done());
      const req = http.expectOne((r) => r.url === base);
      expect(req.request.params.get('projectId')).toBe('p-1');
      req.flush([sampleTask]);
    });
  });

  describe('create', () => {
    it('hace POST con la descripción y el projectId', (done) => {
      service
        .create({ description: 'Tarea nueva', projectId: 'p-1' })
        .subscribe((t) => {
          expect(t).toEqual(sampleTask);
          done();
        });
      const req = http.expectOne(base);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        description: 'Tarea nueva',
        projectId: 'p-1',
      });
      req.flush(sampleTask);
    });

    it('propaga 404 cuando el proyecto no existe', (done) => {
      service.create({ description: 'X', projectId: 'missing' }).subscribe({
        next: () => done.fail('debería fallar'),
        error: (err) => {
          expect(err.status).toBe(404);
          done();
        },
      });
      http
        .expectOne(base)
        .flush({ message: 'Project not found' }, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('update', () => {
    it('hace PUT cambiando estado a Finalizado', (done) => {
      service
        .update('t-1', { status: TaskStatus.COMPLETED })
        .subscribe(() => done());
      const req = http.expectOne(`${base}/t-1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ status: TaskStatus.COMPLETED });
      req.flush({ ...sampleTask, status: TaskStatus.COMPLETED });
    });
  });

  describe('remove', () => {
    it('hace DELETE', (done) => {
      service.remove('t-1').subscribe(() => done());
      const req = http.expectOne(`${base}/t-1`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null);
    });

    it('propaga 403 si no es admin/manager', (done) => {
      service.remove('t-1').subscribe({
        next: () => done.fail('debería fallar'),
        error: (err) => {
          expect(err.status).toBe(403);
          done();
        },
      });
      http.expectOne(`${base}/t-1`).flush(
        { message: 'Forbidden' },
        { status: 403, statusText: 'Forbidden' },
      );
    });
  });
});
