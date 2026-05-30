import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ExportService } from './export.service';
import { environment } from '../../../environments/environment';

describe('ExportService', () => {
  let service: ExportService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ExportService);
    http = TestBed.inject(HttpTestingController);

    // Stubs de las APIs del browser que jsdom no implementa
    (URL as any).createObjectURL = jest.fn(() => 'blob:fake-url');
    (URL as any).revokeObjectURL = jest.fn();
  });

  afterEach(() => {
    http.verify();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('hace GET /resource/export con responseType blob', (done) => {
    service.downloadCsv('clients', 'clientes.csv').subscribe(() => done());

    const req = http.expectOne(`${environment.apiUrl}/clients/export`);
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['ID,Nombre\n1,Acme\n']));
  });

  it('crea una URL del Blob, configura download y dispara click', (done) => {
    const clickSpy = jest.fn();
    let capturedLink: HTMLAnchorElement | null = null;

    // Capturamos la referencia tomando la versión nativa antes de espiar
    const nativeCreateElement = Object.getPrototypeOf(document).createElement;
    jest.spyOn(document, 'createElement').mockImplementation(function (
      this: Document,
      tag: any,
    ) {
      const el = nativeCreateElement.call(this, tag) as HTMLElement;
      if (tag === 'a') {
        capturedLink = el as HTMLAnchorElement;
        capturedLink.click = clickSpy;
      }
      return el;
    } as any);

    service.downloadCsv('projects', 'proyectos.csv').subscribe(() => {
      expect(URL.createObjectURL).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(capturedLink?.download).toBe('proyectos.csv');
      expect(capturedLink?.href).toContain('blob:fake-url');
      done();
    });

    http
      .expectOne(`${environment.apiUrl}/projects/export`)
      .flush(new Blob(['data']));
  });

  it('libera la URL del blob después de disparar la descarga', (done) => {
    jest.useFakeTimers();

    service.downloadCsv('tasks', 'x.csv').subscribe(() => {
      // El revoke se ejecuta en setTimeout(_, 0)
      jest.advanceTimersByTime(1);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake-url');
      done();
    });

    http.expectOne(`${environment.apiUrl}/tasks/export`).flush(new Blob(['x']));
  });

  it('propaga error cuando el backend devuelve 403', (done) => {
    service.downloadCsv('clients', 'x.csv').subscribe({
      next: () => done.fail('debería fallar'),
      error: (err) => {
        expect(err.status).toBe(403);
        done();
      },
    });

    http
      .expectOne(`${environment.apiUrl}/clients/export`)
      .flush(new Blob(['Forbidden']), { status: 403, statusText: 'Forbidden' });
  });
});
