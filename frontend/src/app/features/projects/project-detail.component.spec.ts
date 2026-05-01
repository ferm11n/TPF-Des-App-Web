import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { ProjectDetailComponent } from './project-detail.component';
import { Project, ProjectStatus } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('ProjectDetailComponent', () => {
  let http: HttpTestingController;

  function setup(routeId: string | null = 'p-1') {
    const paramMap = {
      get: (key: string) => (key === 'id' ? routeId : null),
    };
    TestBed.configureTestingModule({
      imports: [ProjectDetailComponent],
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

  // Drena requests de tabs embebidas (history-list, milestone-list, task-board)
  // que disparan GET al cargar. Cada uno se mockea con respuesta vacía.
  function drainSidecars(): void {
    http
      .match((req) => req.url.startsWith(`${environment.apiUrl}/audit`))
      .forEach((r) => r.flush({ data: [], total: 0, page: 1, limit: 10 }));
    http
      .match((req) => req.url.includes('/milestones'))
      .forEach((r) => r.flush([]));
    http
      .match((req) => req.url.startsWith(`${environment.apiUrl}/tasks`))
      .forEach((r) => r.flush([]));
  }

  afterEach(() => {
    drainSidecars();
    http?.verify();
  });

  it('carga el proyecto y muestra ready', () => {
    setup('p-1');
    const fixture = TestBed.createComponent(ProjectDetailComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    expect(cmp.state()).toBe('loading');

    http.expectOne(`${environment.apiUrl}/projects/p-1`).flush({
      id: 'p-1',
      name: 'Project X',
      description: 'desc',
      status: ProjectStatus.ACTIVE,
      tasks: [],
    } as Project);
    fixture.detectChanges();

    expect(cmp.state()).toBe('ready');
    expect(cmp.project()?.name).toBe('Project X');

    // Hijo: TaskList intenta cargar tareas — flush para no dejar pendiente
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/tasks`)
      .flush([]);
  });

  it('marca state=error si el proyecto no existe', () => {
    setup('missing');
    const fixture = TestBed.createComponent(ProjectDetailComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    http.expectOne(`${environment.apiUrl}/projects/missing`).flush(
      { message: 'Project not found' },
      { status: 404, statusText: 'Not Found' },
    );
    expect(cmp.state()).toBe('error');
  });

  it('arranca con state=error si no hay id', () => {
    setup(null);
    const fixture = TestBed.createComponent(ProjectDetailComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    expect(cmp.state()).toBe('error');
  });

  it('actualiza el proyecto al completar', () => {
    setup('p-1');
    const fixture = TestBed.createComponent(ProjectDetailComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const project = {
      id: 'p-1',
      name: 'P',
      status: ProjectStatus.ACTIVE,
      tasks: [],
    } as Project;
    http.expectOne(`${environment.apiUrl}/projects/p-1`).flush(project);
    fixture.detectChanges();
    http.expectOne((r) => r.url === `${environment.apiUrl}/tasks`).flush([]);

    (cmp as any).complete(project);
    http.expectOne(`${environment.apiUrl}/projects/p-1`).flush({
      ...project,
      status: ProjectStatus.COMPLETED,
    });

    expect(cmp.project()?.status).toBe(ProjectStatus.COMPLETED);
  });
});
