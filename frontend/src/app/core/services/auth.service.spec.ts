import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { JwtDecoderService } from './jwt-decoder.service';
import { API_BASE } from './api-base';
import { UserRole, UserStatus } from '../../shared/models';

describe('AuthService — updateProfile', () => {
  let service: AuthService;
  let http: HttpTestingController;

  function seedSession() {
    localStorage.setItem('atlas.token', 'fake.jwt.token');
    localStorage.setItem(
      'atlas.user',
      JSON.stringify({
        id: 'user-1',
        username: 'admin',
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        firstName: null,
        lastName: null,
        email: null,
      }),
    );
  }

  beforeEach(() => {
    seedSession();
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        // Mockear el decoder para que el token "fake.jwt.token" no sea
        // tratado como expirado y readToken/readUser conserven el user.
        {
          provide: JwtDecoderService,
          useValue: {
            isExpired: () => false,
            decode: () => ({ sub: 'user-1', username: 'admin', role: UserRole.ADMIN }),
          },
        },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('PUT /auth/me/profile envía el payload del request', () => {
    const payload = {
      firstName: 'Andrea',
      lastName: 'Junes',
      email: 'andrea@test.com',
      phone: null,
      bio: null,
    };

    service.updateProfile(payload).subscribe();

    const req = http.expectOne(`${API_BASE}/auth/me/profile`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush({
      id: 'user-1',
      username: 'admin',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      ...payload,
    });
  });

  it('en éxito patchea el signal user con los nuevos campos', (done) => {
    const updated = {
      id: 'user-1',
      username: 'admin',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      firstName: 'Andrea',
      lastName: 'Junes',
      email: 'andrea@test.com',
      phone: null,
      bio: null,
    };

    service.updateProfile({ firstName: 'Andrea' }).subscribe(() => {
      const u = service.user();
      expect(u?.firstName).toBe('Andrea');
      expect(u?.lastName).toBe('Junes');
      expect(u?.email).toBe('andrea@test.com');
      done();
    });

    http.expectOne(`${API_BASE}/auth/me/profile`).flush(updated);
  });

  it('con error NO patchea el signal user', () => {
    const errSpy = jest.fn();
    service.updateProfile({ email: 'duplicate@x.com' }).subscribe({ error: errSpy });

    http.expectOne(`${API_BASE}/auth/me/profile`).flush(
      { message: 'El email ya está en uso' },
      { status: 409, statusText: 'Conflict' },
    );

    expect(errSpy).toHaveBeenCalled();
    expect(service.user()?.firstName ?? null).toBeNull();
  });
});
