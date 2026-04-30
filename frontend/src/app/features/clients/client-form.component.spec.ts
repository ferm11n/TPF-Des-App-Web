import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { ClientFormComponent } from './client-form.component';
import { Client, ClientStatus, ContactType } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('ClientFormComponent', () => {
  let http: HttpTestingController;

  function setup(routeId: string | null = null) {
    const paramMap = {
      get: (key: string) => (key === 'id' ? routeId : null),
    };
    TestBed.configureTestingModule({
      imports: [ClientFormComponent],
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
    it('arranca con form vacío y modo create', () => {
      setup(null);
      const fixture = TestBed.createComponent(ClientFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      expect(cmp.isEdit()).toBe(false);
      expect(cmp.form.controls.name.value).toBe('');
    });

    it('valida nombre requerido', () => {
      setup(null);
      const fixture = TestBed.createComponent(ClientFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      cmp.form.controls.name.setValue('');
      cmp.submit();

      expect(cmp.form.invalid).toBe(true);
      expect(cmp.form.controls.name.errors).toBeTruthy();
    });

    it('envía POST con el payload correcto', () => {
      setup(null);
      const fixture = TestBed.createComponent(ClientFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      cmp.form.controls.name.setValue('Acme');
      cmp.form.controls.contacts.setValue([
        { type: ContactType.EMAIL, value: 'a@b.com' },
      ]);
      cmp.submit();

      const req = http.expectOne(`${environment.apiUrl}/clients`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        name: 'Acme',
        contacts: [{ type: ContactType.EMAIL, value: 'a@b.com' }],
      });

      req.flush({
        id: 'new-1',
        name: 'Acme',
        status: ClientStatus.ACTIVE,
        contacts: [],
      } as Client);

      expect(cmp.submitting()).toBe(false);
    });
  });

  describe('modo editar', () => {
    it('hace GET del cliente al iniciar y popula el form', () => {
      setup('c-1');
      const fixture = TestBed.createComponent(ClientFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      expect(cmp.isEdit()).toBe(true);
      expect(cmp.state()).toBe('loading');

      const req = http.expectOne(`${environment.apiUrl}/clients/c-1`);
      req.flush({
        id: 'c-1',
        name: 'Globex',
        status: ClientStatus.ACTIVE,
        contacts: [{ type: ContactType.EMAIL, value: 'info@globex.com' }],
      } as Client);

      expect(cmp.state()).toBe('ready');
      expect(cmp.form.controls.name.value).toBe('Globex');
    });

    it('marca state=error si la carga inicial falla', () => {
      setup('c-1');
      const fixture = TestBed.createComponent(ClientFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      http.expectOne(`${environment.apiUrl}/clients/c-1`).flush(
        { message: 'Not found' },
        { status: 404, statusText: 'Not Found' },
      );

      expect(cmp.state()).toBe('error');
    });

    it('envía PUT al guardar', () => {
      setup('c-1');
      const fixture = TestBed.createComponent(ClientFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      http.expectOne(`${environment.apiUrl}/clients/c-1`).flush({
        id: 'c-1',
        name: 'Globex',
        status: ClientStatus.ACTIVE,
        contacts: [],
      } as Client);

      cmp.form.controls.name.setValue('Globex Inc.');
      cmp.submit();

      const req = http.expectOne(`${environment.apiUrl}/clients/c-1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body.name).toBe('Globex Inc.');
      req.flush({
        id: 'c-1',
        name: 'Globex Inc.',
        status: ClientStatus.ACTIVE,
        contacts: [],
      } as Client);
    });
  });
});
