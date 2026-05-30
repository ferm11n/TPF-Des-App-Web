import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { ProjectFormComponent } from './project-form.component';
import {
  Client,
  ClientStatus,
  Project,
  ProjectStatus,
} from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('ProjectFormComponent', () => {
  let http: HttpTestingController;

  function setup(routeId: string | null = null) {
    const paramMap = {
      get: (key: string) => (key === 'id' ? routeId : null),
    };
    TestBed.configureTestingModule({
      imports: [ProjectFormComponent],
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

  const buildClient = (over: Partial<Client> = {}): Client => ({
    id: 'c-1',
    name: 'Acme',
    status: ClientStatus.ACTIVE,
    contacts: [],
    ...over,
  });

  describe('modo crear', () => {
    it('al iniciar lista clientes activos', () => {
      setup(null);
      const fixture = TestBed.createComponent(ProjectFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      const __cs = [
        buildClient({ id: 'c-1', name: 'Acme', status: ClientStatus.ACTIVE }),
        buildClient({ id: 'c-2', name: 'Inactive', status: ClientStatus.INACTIVE }),
      ];
      http.expectOne((r) => r.url === `${environment.apiUrl}/clients`).flush({ data: __cs, total: __cs.length, page: 1, limit: 100 });

      expect(cmp.activeClients()).toHaveLength(1);
      expect(cmp.activeClients()[0].id).toBe('c-1');
    });

    it('valida nombre requerido', () => {
      setup(null);
      const fixture = TestBed.createComponent(ProjectFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      http.expectOne((r) => r.url === `${environment.apiUrl}/clients`).flush({ data: [], total: 0, page: 1, limit: 100 });

      cmp.form.controls.name.setValue('');
      cmp.submit();

      expect(cmp.form.invalid).toBe(true);
    });

    it('envía POST con el payload correcto', () => {
      setup(null);
      const fixture = TestBed.createComponent(ProjectFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      http.expectOne((r) => r.url === `${environment.apiUrl}/clients`).flush({ data: [buildClient()], total: 1, page: 1, limit: 100 });

      cmp.form.controls.name.setValue('Migración');
      cmp.form.controls.description.setValue('Mover infra');
      cmp.form.controls.targetCompletionDate.setValue('2026-12-31');
      cmp.form.controls.clientId.setValue('c-1');

      cmp.submit();

      const req = http.expectOne(`${environment.apiUrl}/projects`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        name: 'Migración',
        description: 'Mover infra',
        targetCompletionDate: '2026-12-31',
        clientId: 'c-1',
      });

      req.flush({
        id: 'new-1',
        name: 'Migración',
        status: ProjectStatus.ACTIVE,
      } as Project);
    });

    it('omite campos opcionales vacíos en el payload', () => {
      setup(null);
      const fixture = TestBed.createComponent(ProjectFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      http.expectOne((r) => r.url === `${environment.apiUrl}/clients`).flush({ data: [], total: 0, page: 1, limit: 100 });

      cmp.form.controls.name.setValue('Solo nombre');
      cmp.submit();

      const req = http.expectOne(`${environment.apiUrl}/projects`);
      expect(req.request.body).toEqual({
        name: 'Solo nombre',
        description: undefined,
        targetCompletionDate: undefined,
        clientId: undefined,
      });
      req.flush({
        id: 'p',
        name: 'Solo nombre',
        status: ProjectStatus.ACTIVE,
      } as Project);
    });
  });

  describe('modo editar', () => {
    it('hace forkJoin de proyecto + clientes y popula el form', () => {
      setup('p-1');
      const fixture = TestBed.createComponent(ProjectFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      expect(cmp.state()).toBe('loading');

      http.expectOne(`${environment.apiUrl}/projects/p-1`).flush({
        id: 'p-1',
        name: 'Existing',
        description: 'desc',
        status: ProjectStatus.ACTIVE,
        targetCompletionDate: '2026-12-31',
        client: buildClient({ id: 'c-1' }),
      } as Project);

      http.expectOne((r) => r.url === `${environment.apiUrl}/clients`).flush({ data: [buildClient({ id: 'c-1' })], total: 1, page: 1, limit: 100 });

      expect(cmp.state()).toBe('ready');
      expect(cmp.form.controls.name.value).toBe('Existing');
      expect(cmp.form.controls.clientId.value).toBe('c-1');
      expect(cmp.warnInactiveClient()).toBe(false);
    });

    it('marca warnInactiveClient cuando el cliente del proyecto ya no está activo', () => {
      setup('p-1');
      const fixture = TestBed.createComponent(ProjectFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      // Proyecto trae cliente c-baja
      http.expectOne(`${environment.apiUrl}/projects/p-1`).flush({
        id: 'p-1',
        name: 'Existing',
        status: ProjectStatus.ACTIVE,
        client: buildClient({ id: 'c-baja', status: ClientStatus.INACTIVE }),
      } as Project);

      // El listado de clientes no incluye c-baja porque /clients filtra activos
      const __cs = [
        buildClient({ id: 'c-otro', name: 'Otro' }),
      ];
      http.expectOne((r) => r.url === `${environment.apiUrl}/clients`).flush({ data: __cs, total: __cs.length, page: 1, limit: 100 });

      expect(cmp.warnInactiveClient()).toBe(true);
      expect(cmp.form.controls.clientId.value).toBeNull();
    });

    it('envía PUT con el id', () => {
      setup('p-1');
      const fixture = TestBed.createComponent(ProjectFormComponent);
      const cmp = fixture.componentInstance;
      fixture.detectChanges();

      http.expectOne(`${environment.apiUrl}/projects/p-1`).flush({
        id: 'p-1',
        name: 'Existing',
        status: ProjectStatus.ACTIVE,
      } as Project);
      http.expectOne((r) => r.url === `${environment.apiUrl}/clients`).flush({ data: [], total: 0, page: 1, limit: 100 });

      cmp.form.controls.name.setValue('Renamed');
      cmp.submit();

      const req = http.expectOne(`${environment.apiUrl}/projects/p-1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body.name).toBe('Renamed');
      req.flush({
        id: 'p-1',
        name: 'Renamed',
        status: ProjectStatus.ACTIVE,
      } as Project);
    });
  });
});
