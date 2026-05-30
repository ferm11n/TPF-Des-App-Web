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

const TOKEN_KEY = 'atlas.token';
const FAKE_TOKEN = 'fake.jwt.token';

function seedToken(): void {
  sessionStorage.setItem(TOKEN_KEY, FAKE_TOKEN);
}

function makeJwtMock() {
  return {
    isExpired: () => false,
    decode: () => ({
      sub: 'user-1',
      username: 'admin',
      role: UserRole.ADMIN,
      iat: 0,
      exp: 9999999999,
    }),
  };
}

describe('AuthService — token & storage hardening', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  function build(jwtMock = makeJwtMock()): AuthService {
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: JwtDecoderService, useValue: jwtMock },
      ],
    });
    const service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    return service;
  }

  it('login guarda el token en sessionStorage (NO localStorage)', () => {
    const service = build();
    service
      .login({ username: 'admin', password: 'password123' })
      .subscribe();
    http.expectOne(`${API_BASE}/auth/login`).flush({
      access_token: FAKE_TOKEN,
      user: {
        id: 'user-1',
        username: 'admin',
        status: UserStatus.ACTIVE,
        role: UserRole.ADMIN,
      },
    });

    expect(sessionStorage.getItem(TOKEN_KEY)).toBe(FAKE_TOKEN);
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('login NO guarda info del usuario en ningún storage', () => {
    const service = build();
    service.login({ username: 'admin', password: 'pass' }).subscribe();
    http.expectOne(`${API_BASE}/auth/login`).flush({
      access_token: FAKE_TOKEN,
      user: {
        id: 'user-1',
        username: 'admin',
        status: UserStatus.ACTIVE,
        role: UserRole.ADMIN,
        firstName: 'Andrea',
        email: 'andrea@x.com',
      },
    });

    // sessionStorage solo tiene la key del token
    expect(Object.keys(sessionStorage).filter((k) => k !== TOKEN_KEY)).toEqual([]);
    expect(Object.keys(localStorage)).toEqual([]);
    // Pero el user vive en memoria con todos los campos
    expect(service.user()?.firstName).toBe('Andrea');
  });

  it('al boot con token válido en sessionStorage, dispara GET /auth/me para hidratar', () => {
    seedToken();
    const service = build();

    const req = http.expectOne(`${API_BASE}/auth/me`);
    expect(req.request.method).toBe('GET');
    req.flush({
      id: 'user-1',
      username: 'admin',
      status: UserStatus.ACTIVE,
      role: UserRole.ADMIN,
      firstName: 'Andrea',
      lastName: 'Junes',
      email: 'andrea@x.com',
    });

    // El user se hidrata con los campos extra que vienen del backend
    expect(service.user()?.firstName).toBe('Andrea');
    expect(service.user()?.email).toBe('andrea@x.com');
  });

  it('si /auth/me responde 401 al boot, hace logout (sessionStorage limpio)', () => {
    seedToken();
    const service = build();

    http
      .expectOne(`${API_BASE}/auth/me`)
      .flush({ message: 'unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(service.token()).toBeNull();
    expect(service.user()).toBeNull();
  });

  it('logout limpia el token de sessionStorage', () => {
    seedToken();
    const service = build();
    // Drenar el GET /auth/me del boot
    http.expectOne(`${API_BASE}/auth/me`).flush({
      id: 'user-1',
      username: 'admin',
      status: UserStatus.ACTIVE,
      role: UserRole.ADMIN,
    });

    expect(sessionStorage.getItem(TOKEN_KEY)).toBe(FAKE_TOKEN);

    service.logout(false);

    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(service.token()).toBeNull();
    expect(service.user()).toBeNull();
  });

  it('al boot SIN token, NO dispara GET /auth/me y user es null', () => {
    const service = build();

    // No debería haber requests pendientes
    http.expectNone(`${API_BASE}/auth/me`);
    expect(service.user()).toBeNull();
    expect(service.token()).toBeNull();
  });
});

describe('AuthService — updateProfile', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    seedToken();
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: JwtDecoderService, useValue: makeJwtMock() },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    // El constructor dispara GET /auth/me — drenarlo
    http.expectOne(`${API_BASE}/auth/me`).flush({
      id: 'user-1',
      username: 'admin',
      status: UserStatus.ACTIVE,
      role: UserRole.ADMIN,
      firstName: null,
      lastName: null,
      email: null,
    });
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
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
    // El firstName que vino del /auth/me sigue siendo null, no fue tocado
    expect(service.user()?.firstName ?? null).toBeNull();
  });
});
