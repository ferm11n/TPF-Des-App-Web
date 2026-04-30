import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { AvatarService } from './avatar.service';
import { AuthService } from './auth.service';
import { API_BASE } from './api-base';

describe('AvatarService', () => {
  let service: AvatarService;
  let http: HttpTestingController;
  let auth: { patchUser: jest.Mock };

  beforeEach(() => {
    auth = { patchUser: jest.fn() };
    TestBed.configureTestingModule({
      providers: [
        AvatarService,
        { provide: AuthService, useValue: auth },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AvatarService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('upload envía POST multipart con clave "file" al endpoint correcto', () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'a.png', {
      type: 'image/png',
    });

    service.upload(file).subscribe();

    const req = http.expectOne(`${API_BASE}/auth/me/avatar`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeInstanceOf(FormData);
    const body = req.request.body as FormData;
    expect(body.get('file')).toBe(file);
    req.flush({ avatarUrl: 'https://r2/u/x.webp' });
  });

  it('upload exitoso patchea el avatarUrl en AuthService', () => {
    service.upload(new File([''], 'a.png', { type: 'image/png' })).subscribe();
    http
      .expectOne(`${API_BASE}/auth/me/avatar`)
      .flush({ avatarUrl: 'https://r2/u/x.webp' });
    expect(auth.patchUser).toHaveBeenCalledWith({
      avatarUrl: 'https://r2/u/x.webp',
    });
  });

  it('upload con error NO patchea el AuthService', () => {
    const errSpy = jest.fn();
    service.upload(new File([''], 'a.png', { type: 'image/png' })).subscribe({
      error: errSpy,
    });
    http
      .expectOne(`${API_BASE}/auth/me/avatar`)
      .flush({ message: 'bad' }, { status: 400, statusText: 'Bad Request' });

    expect(auth.patchUser).not.toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalled();
  });

  it('remove envía DELETE y patchea avatarUrl=null en éxito', () => {
    service.remove().subscribe();
    const req = http.expectOne(`${API_BASE}/auth/me/avatar`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    expect(auth.patchUser).toHaveBeenCalledWith({ avatarUrl: null });
  });

  it('remove con error NO patchea el AuthService', () => {
    service.remove().subscribe({ error: () => {} });
    http
      .expectOne(`${API_BASE}/auth/me/avatar`)
      .flush({ message: 'oops' }, { status: 500, statusText: 'Server Error' });
    expect(auth.patchUser).not.toHaveBeenCalled();
  });
});
