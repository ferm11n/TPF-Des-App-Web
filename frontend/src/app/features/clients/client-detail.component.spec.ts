import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { ClientDetailComponent } from './client-detail.component';
import { Client, ClientStatus, ContactType } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('ClientDetailComponent', () => {
  let http: HttpTestingController;

  function setup(routeId: string | null = 'c-1') {
    const paramMap = {
      get: (key: string) => (key === 'id' ? routeId : null),
    };
    TestBed.configureTestingModule({
      imports: [ClientDetailComponent],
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

  // Drena requests al endpoint /audit que dispara <app-history-list> embebido.
  // Este componente ya tiene su propio spec; acá solo necesitamos que no
  // queden requests pendientes para que verify() pase.
  function drainAudit(): void {
    http
      .match((req) => req.url.startsWith(`${environment.apiUrl}/audit`))
      .forEach((r) => r.flush({ data: [], total: 0, page: 1, limit: 10 }));
  }

  afterEach(() => {
    drainAudit();
    http?.verify();
  });

  it('carga el cliente y pasa a estado ready', () => {
    setup('c-1');
    const fixture = TestBed.createComponent(ClientDetailComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    expect(cmp.state()).toBe('loading');

    const req = http.expectOne(`${environment.apiUrl}/clients/c-1`);
    req.flush({
      id: 'c-1',
      name: 'Acme',
      status: ClientStatus.ACTIVE,
      contacts: [{ type: ContactType.EMAIL, value: 'a@b.com' }],
      projects: [],
    } as Client);
    fixture.detectChanges();

    expect(cmp.state()).toBe('ready');
    expect(cmp.client()?.name).toBe('Acme');
  });

  it('marca state=error si el cliente no existe', () => {
    setup('c-1');
    const fixture = TestBed.createComponent(ClientDetailComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    http.expectOne(`${environment.apiUrl}/clients/c-1`).flush(
      { message: 'Not found' },
      { status: 404, statusText: 'Not Found' },
    );
    fixture.detectChanges();

    expect(cmp.state()).toBe('error');
  });

  it('arranca con state=error si no hay id en la ruta', () => {
    setup(null);
    const fixture = TestBed.createComponent(ClientDetailComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    expect(cmp.state()).toBe('error');
  });
});
