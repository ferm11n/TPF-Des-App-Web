import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { ProjectListComponent } from './project-list.component';
import { Project, ProjectStatus } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('ProjectListComponent', () => {
  let http: HttpTestingController;

  const buildProject = (over: Partial<Project> = {}): Project => ({
    id: 'p-1',
    name: 'Project X',
    description: '',
    status: ProjectStatus.ACTIVE,
    targetCompletionDate: undefined,
    client: null,
    tasks: [],
    ...over,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProjectListComponent],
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

  it('carga proyectos y pasa a ready', () => {
    const fixture = TestBed.createComponent(ProjectListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    http
      .expectOne((r) => r.url === `${environment.apiUrl}/projects`)
      .flush({ data: [buildProject()], total: 1, page: 1, limit: 100 });
    fixture.detectChanges();

    expect(cmp.state()).toBe('ready');
    expect(cmp.projects()).toHaveLength(1);
  });

  it('marca state=error cuando la API falla', () => {
    const fixture = TestBed.createComponent(ProjectListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    http
      .expectOne((r) => r.url === `${environment.apiUrl}/projects`)
      .flush(
        { message: 'boom' },
        { status: 500, statusText: 'Server Error' },
      );
    expect(cmp.state()).toBe('error');
  });

  it('filtra por estado', () => {
    const fixture = TestBed.createComponent(ProjectListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const list = [
      buildProject({ id: '1', status: ProjectStatus.ACTIVE }),
      buildProject({ id: '2', status: ProjectStatus.COMPLETED, name: 'Done' }),
      buildProject({ id: '3', status: ProjectStatus.ACTIVE, name: 'Active 2' }),
    ];
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/projects`)
      .flush({ data: list, total: list.length, page: 1, limit: 100 });
    fixture.detectChanges();

    cmp.statusFilter.set(ProjectStatus.ACTIVE);
    expect(cmp.filtered()).toHaveLength(2);

    cmp.statusFilter.set(ProjectStatus.COMPLETED);
    expect(cmp.filtered()).toHaveLength(1);
    expect(cmp.filtered()[0].id).toBe('2');

    cmp.statusFilter.set('all');
    expect(cmp.filtered()).toHaveLength(3);
  });

  it('combina búsqueda con filtro de estado', () => {
    const fixture = TestBed.createComponent(ProjectListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const list = [
      buildProject({ id: '1', name: 'Proyecto Alfa', status: ProjectStatus.ACTIVE }),
      buildProject({ id: '2', name: 'Proyecto Beta', status: ProjectStatus.ACTIVE }),
      buildProject({ id: '3', name: 'Alfa 2', status: ProjectStatus.COMPLETED }),
    ];
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/projects`)
      .flush({ data: list, total: list.length, page: 1, limit: 100 });
    fixture.detectChanges();

    cmp.search = 'alfa';
    expect(cmp.filtered()).toHaveLength(2);

    cmp.statusFilter.set(ProjectStatus.ACTIVE);
    expect(cmp.filtered()).toHaveLength(1);
    expect(cmp.filtered()[0].id).toBe('1');
  });

  it('actualiza el estado tras completar un proyecto', () => {
    const fixture = TestBed.createComponent(ProjectListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const p = buildProject({ id: 'p-1' });
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/projects`)
      .flush({ data: [p], total: 1, page: 1, limit: 100 });
    fixture.detectChanges();

    (cmp as any).complete(p);
    http.expectOne(`${environment.apiUrl}/projects/p-1`).flush({
      ...p,
      status: ProjectStatus.COMPLETED,
    });

    expect(cmp.projects()[0].status).toBe(ProjectStatus.COMPLETED);
  });

  it('quita el proyecto del listado tras DELETE exitoso', () => {
    const fixture = TestBed.createComponent(ProjectListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const list = [buildProject({ id: '1' }), buildProject({ id: '2' })];
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/projects`)
      .flush({ data: list, total: list.length, page: 1, limit: 100 });
    fixture.detectChanges();

    (cmp as any).remove(list[0]);
    http.expectOne(`${environment.apiUrl}/projects/1`).flush(null);

    expect(cmp.projects()).toHaveLength(1);
    expect(cmp.projects()[0].id).toBe('2');
  });
});
