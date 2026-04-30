import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { UserFormComponent } from './user-form.component';
import { User, UserRole, UserStatus } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('UserFormComponent', () => {
  let http: HttpTestingController;

  function setup(routeId: string | null = null) {
    const paramMap = {
      get: (key: string) => (key === 'id' ? routeId : null),
    };
    TestBed.configureTestingModule({
      imports: [UserFormComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimations(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  }

  afterEach(() => http?.verify());

  describe('modo crear', () => {
    it('valida username y password como requeridos', () => {
      setup(null);
      const fixture = TestBed.createComponent(UserFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      cmp.submit();
      expect(cmp.form.controls.username.errors?.['required']).toBeTruthy();
      expect(cmp.form.controls.password.errors?.['required']).toBeTruthy();
    });

    it('envía POST con username, password y role', () => {
      setup(null);
      const fixture = TestBed.createComponent(UserFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      cmp.form.patchValue({
        username: 'newuser',
        password: 'secret123',
        role: UserRole.MANAGER,
      });
      cmp.submit();

      const req = http.expectOne(`${environment.apiUrl}/users`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        username: 'newuser',
        password: 'secret123',
        role: UserRole.MANAGER,
      });
      req.flush({
        id: 'new-1',
        username: 'newuser',
        status: UserStatus.ACTIVE,
        role: UserRole.MANAGER,
      } as User);
    });
  });

  describe('modo editar', () => {
    it('hace GET y popula el form (sin password)', () => {
      setup('u-1');
      const fixture = TestBed.createComponent(UserFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      expect(cmp.state()).toBe('loading');

      http.expectOne(`${environment.apiUrl}/users/u-1`).flush({
        id: 'u-1',
        username: 'admin',
        status: UserStatus.ACTIVE,
        role: UserRole.ADMIN,
      } as User);

      expect(cmp.state()).toBe('ready');
      expect(cmp.form.controls.username.value).toBe('admin');
      expect(cmp.form.controls.password.value).toBe('');
      expect(cmp.form.controls.role.value).toBe(UserRole.ADMIN);
    });

    it('en edit, password es opcional (form puede ser válido sin tocarla)', () => {
      setup('u-1');
      const fixture = TestBed.createComponent(UserFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      http.expectOne(`${environment.apiUrl}/users/u-1`).flush({
        id: 'u-1',
        username: 'admin',
        status: UserStatus.ACTIVE,
        role: UserRole.ADMIN,
      } as User);

      // password vacío debería ser válido en edit
      expect(cmp.form.controls.password.valid).toBe(true);
    });

    it('PUT excluye password si está vacío', () => {
      setup('u-1');
      const fixture = TestBed.createComponent(UserFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      http.expectOne(`${environment.apiUrl}/users/u-1`).flush({
        id: 'u-1',
        username: 'admin',
        status: UserStatus.ACTIVE,
        role: UserRole.ADMIN,
      } as User);

      cmp.form.controls.username.setValue('admin_renamed');
      cmp.submit();

      const req = http.expectOne(`${environment.apiUrl}/users/u-1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body.username).toBe('admin_renamed');
      expect(req.request.body.password).toBeUndefined();
      req.flush({
        id: 'u-1',
        username: 'admin_renamed',
        status: UserStatus.ACTIVE,
        role: UserRole.ADMIN,
      } as User);
    });

    it('PUT incluye password cuando se completa', () => {
      setup('u-1');
      const fixture = TestBed.createComponent(UserFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      http.expectOne(`${environment.apiUrl}/users/u-1`).flush({
        id: 'u-1',
        username: 'admin',
        status: UserStatus.ACTIVE,
        role: UserRole.ADMIN,
      } as User);

      cmp.form.patchValue({ password: 'newpassword' });
      cmp.submit();

      const req = http.expectOne(`${environment.apiUrl}/users/u-1`);
      expect(req.request.body.password).toBe('newpassword');
      req.flush({
        id: 'u-1',
        username: 'admin',
        status: UserStatus.ACTIVE,
        role: UserRole.ADMIN,
      } as User);
    });

    it('marca state=error si la carga inicial falla', () => {
      setup('u-1');
      const fixture = TestBed.createComponent(UserFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      http
        .expectOne(`${environment.apiUrl}/users/u-1`)
        .flush({}, { status: 404, statusText: 'Not Found' });

      expect(cmp.state()).toBe('error');
    });
  });
});
