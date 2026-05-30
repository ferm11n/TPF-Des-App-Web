import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { ClientListComponent } from './client-list.component';
import { Client, ClientStatus, ContactType } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('ClientListComponent', () => {
  let http: HttpTestingController;

  const buildClient = (over: Partial<Client> = {}): Client => ({
    id: 'c-1',
    name: 'Acme',
    status: ClientStatus.ACTIVE,
    contacts: [{ type: ContactType.EMAIL, value: 'a@b.com' }],
    projects: [],
    ...over,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ClientListComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimations(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('arranca en loading y pasa a ready después de la respuesta', () => {
    const fixture = TestBed.createComponent(ClientListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    expect(cmp.state()).toBe('loading');

    const req = http.expectOne((r) => r.url === `${environment.apiUrl}/clients`);
    req.flush({ data: [buildClient()], total: 1, page: 1, limit: 100 });
    fixture.detectChanges();

    expect(cmp.state()).toBe('ready');
    expect(cmp.clients()).toHaveLength(1);
  });

  it('marca state=error cuando la API falla', () => {
    const fixture = TestBed.createComponent(ClientListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    http
      .expectOne((r) => r.url === `${environment.apiUrl}/clients`)
      .flush(
        { message: 'boom' },
        { status: 500, statusText: 'Server Error' },
      );
    fixture.detectChanges();

    expect(cmp.state()).toBe('error');
  });

  it('filtra por búsqueda case-insensitive', () => {
    const fixture = TestBed.createComponent(ClientListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const list = [
      buildClient({ id: '1', name: 'Acme Corp' }),
      buildClient({ id: '2', name: 'Globex' }),
      buildClient({ id: '3', name: 'Stark Industries' }),
    ];
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/clients`)
      .flush({ data: list, total: list.length, page: 1, limit: 100 });
    fixture.detectChanges();

    cmp.search = 'acme';
    expect(cmp.filtered()).toHaveLength(1);
    expect(cmp.filtered()[0].name).toBe('Acme Corp');

    cmp.search = '';
    expect(cmp.filtered()).toHaveLength(3);
  });

  it('quita el cliente del listado tras un DELETE exitoso', () => {
    const fixture = TestBed.createComponent(ClientListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const list = [buildClient({ id: '1' }), buildClient({ id: '2', name: 'Other' })];
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/clients`)
      .flush({ data: list, total: list.length, page: 1, limit: 100 });
    fixture.detectChanges();

    // Llamamos directo al método privado vía any (lo hace el confirm dialog en producción)
    (cmp as any).remove(list[0]);
    http.expectOne(`${environment.apiUrl}/clients/1`).flush(null);

    expect(cmp.clients()).toHaveLength(1);
    expect(cmp.clients()[0].id).toBe('2');
  });

  it('NO modifica el listado si el DELETE falla', () => {
    const fixture = TestBed.createComponent(ClientListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const list = [buildClient({ id: '1' })];
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/clients`)
      .flush({ data: list, total: list.length, page: 1, limit: 100 });
    fixture.detectChanges();

    (cmp as any).remove(list[0]);
    http.expectOne(`${environment.apiUrl}/clients/1`).flush(
      { message: 'Cannot delete client with associated projects' },
      { status: 409, statusText: 'Conflict' },
    );

    expect(cmp.clients()).toHaveLength(1);
  });
});
