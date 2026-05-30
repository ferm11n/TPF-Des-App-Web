import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ClientsService } from './clients.service';
import {
  Client,
  ClientStatus,
  ContactType,
  CreateClientRequest,
} from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('ClientsService', () => {
  let service: ClientsService;
  let http: HttpTestingController;
  const base = environment.apiUrl + '/clients';

  const sampleClient: Client = {
    id: 'c-1',
    name: 'Acme',
    status: ClientStatus.ACTIVE,
    contacts: [
      { type: ContactType.EMAIL, value: 'admin@acme.com' },
      { type: ContactType.PHONE, value: '+541112345678' },
    ],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ClientsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  describe('list', () => {
    it('hace GET /clients y devuelve el listado', (done) => {
      service.list().subscribe((clients) => {
        expect(clients).toEqual([sampleClient]);
        done();
      });

      const req = http.expectOne(base);
      expect(req.request.method).toBe('GET');
      req.flush([sampleClient]);
    });
  });

  describe('getById', () => {
    it('hace GET /clients/:id', (done) => {
      service.getById('c-1').subscribe((client) => {
        expect(client).toEqual(sampleClient);
        done();
      });

      const req = http.expectOne(`${base}/c-1`);
      expect(req.request.method).toBe('GET');
      req.flush(sampleClient);
    });

    it('propaga 404 cuando el cliente no existe', (done) => {
      service.getById('missing').subscribe({
        next: () => done.fail('debería haber fallado'),
        error: (err) => {
          expect(err.status).toBe(404);
          done();
        },
      });

      http.expectOne(`${base}/missing`).flush(
        { message: 'Client not found' },
        { status: 404, statusText: 'Not Found' },
      );
    });
  });

  describe('create', () => {
    it('hace POST con el payload correcto', (done) => {
      const payload: CreateClientRequest = {
        name: 'New Client',
        contacts: [{ type: ContactType.EMAIL, value: 'a@b.com' }],
      };

      service.create(payload).subscribe((c) => {
        expect(c.id).toBe('c-1');
        done();
      });

      const req = http.expectOne(base);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(payload);
      req.flush(sampleClient);
    });
  });

  describe('update', () => {
    it('hace PUT con id y payload', (done) => {
      service.update('c-1', { name: 'Renamed' }).subscribe((c) => {
        expect(c.name).toBe('Acme');
        done();
      });

      const req = http.expectOne(`${base}/c-1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ name: 'Renamed' });
      req.flush(sampleClient);
    });
  });

  describe('remove', () => {
    it('hace DELETE y resuelve sin body', (done) => {
      service.remove('c-1').subscribe(() => done());

      const req = http.expectOne(`${base}/c-1`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null);
    });

    it('propaga 409 cuando el cliente tiene proyectos vinculados', (done) => {
      service.remove('c-1').subscribe({
        next: () => done.fail('debería haber fallado'),
        error: (err) => {
          expect(err.status).toBe(409);
          expect(err.error.message).toContain('proyectos');
          done();
        },
      });

      http.expectOne(`${base}/c-1`).flush(
        { message: 'Cannot delete client with associated proyectos' },
        { status: 409, statusText: 'Conflict' },
      );
    });

    it('propaga 403 cuando el rol no es admin/manager', (done) => {
      service.remove('c-1').subscribe({
        next: () => done.fail('debería haber fallado'),
        error: (err) => {
          expect(err.status).toBe(403);
          done();
        },
      });

      http.expectOne(`${base}/c-1`).flush(
        { message: 'Forbidden' },
        { status: 403, statusText: 'Forbidden' },
      );
    });
  });
});
