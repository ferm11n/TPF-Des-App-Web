import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { UsersService } from './users.service';
import { User, UserRole, UserStatus } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('UsersService', () => {
  let service: UsersService;
  let http: HttpTestingController;
  const base = environment.apiUrl + '/users';

  const sampleUser: User = {
    id: 'u-1',
    username: 'admin',
    status: UserStatus.ACTIVE,
    role: UserRole.ADMIN,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(UsersService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('list', () => {
    it('hace GET /users', (done) => {
      service.list().subscribe((users) => {
        expect(users).toEqual([sampleUser]);
        done();
      });
      http.expectOne(base).flush([sampleUser]);
    });
  });

  describe('getById', () => {
    it('hace GET /users/:id', (done) => {
      service.getById('u-1').subscribe((u) => {
        expect(u).toEqual(sampleUser);
        done();
      });
      http.expectOne(`${base}/u-1`).flush(sampleUser);
    });
  });

  describe('create', () => {
    it('hace POST con payload', (done) => {
      service
        .create({
          username: 'newuser',
          password: 'secret123',
          role: UserRole.MANAGER,
        })
        .subscribe(() => done());

      const req = http.expectOne(base);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        username: 'newuser',
        password: 'secret123',
        role: UserRole.MANAGER,
      });
      req.flush(sampleUser);
    });

    it('propaga 403 cuando el caller no es admin', (done) => {
      service
        .create({ username: 'x', password: 'y' })
        .subscribe({
          next: () => done.fail('debería fallar'),
          error: (err) => {
            expect(err.status).toBe(403);
            done();
          },
        });
      http.expectOne(base).flush(
        { message: 'Forbidden' },
        { status: 403, statusText: 'Forbidden' },
      );
    });

    it('propaga 409 cuando el username está en uso', (done) => {
      service.create({ username: 'admin', password: 'x' }).subscribe({
        next: () => done.fail('debería fallar'),
        error: (err) => {
          expect(err.status).toBe(409);
          done();
        },
      });
      http
        .expectOne(base)
        .flush(
          { message: 'Username already exists' },
          { status: 409, statusText: 'Conflict' },
        );
    });
  });

  describe('update', () => {
    it('hace PUT con id', (done) => {
      service
        .update('u-1', { role: UserRole.MANAGER })
        .subscribe(() => done());
      const req = http.expectOne(`${base}/u-1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ role: UserRole.MANAGER });
      req.flush(sampleUser);
    });
  });

  describe('deactivate', () => {
    it('hace PUT con status=Baja (no DELETE)', (done) => {
      service.deactivate('u-1').subscribe(() => done());
      const req = http.expectOne(`${base}/u-1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ status: UserStatus.INACTIVE });
      req.flush(sampleUser);
    });
  });
});
