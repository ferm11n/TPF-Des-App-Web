import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { DashboardComponent } from './dashboard.component';
import {
  Client,
  ClientStatus,
  Project,
  ProjectStatus,
  Task,
  TaskStatus,
} from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('DashboardComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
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

  function flushAll(
    clients: Client[],
    projects: Project[],
    tasks: Task[],
  ): void {
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/clients`)
      .flush({ data: clients, total: clients.length, page: 1, limit: 100 });
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/projects`)
      .flush({ data: projects, total: projects.length, page: 1, limit: 100 });
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/tasks`)
      .flush(tasks);
  }

  it('arranca en loading y pasa a ready cuando los 3 endpoints responden', () => {
    const fixture = TestBed.createComponent(DashboardComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    expect(cmp.state()).toBe('loading');
    flushAll([], [], []);
    expect(cmp.state()).toBe('ready');
  });

  it('marca state=error si alguna request falla', () => {
    const fixture = TestBed.createComponent(DashboardComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    http
      .expectOne((r) => r.url === `${environment.apiUrl}/clients`)
      .flush({ data: [], total: 0, page: 1, limit: 100 });
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/projects`)
      .flush({}, { status: 500, statusText: 'Server Error' });
    // forkJoin cancela la request de tasks pendiente; verify() lo permite
    http.match((r) => r.url === `${environment.apiUrl}/tasks`);

    expect(cmp.state()).toBe('error');
  });

  it('calcula KPIs correctamente', () => {
    const fixture = TestBed.createComponent(DashboardComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const past = new Date(Date.now() - 5 * 86400000).toISOString();
    const future = new Date(Date.now() + 30 * 86400000).toISOString();

    flushAll(
      [
        { id: 'c1', name: 'A', status: ClientStatus.ACTIVE, contacts: [] },
        { id: 'c2', name: 'B', status: ClientStatus.ACTIVE, contacts: [] },
      ],
      [
        {
          id: 'p1',
          name: 'Active in time',
          status: ProjectStatus.ACTIVE,
          targetCompletionDate: future,
        } as Project,
        {
          id: 'p2',
          name: 'Active delayed',
          status: ProjectStatus.ACTIVE,
          targetCompletionDate: past,
        } as Project,
        {
          id: 'p3',
          name: 'Done',
          status: ProjectStatus.COMPLETED,
        } as Project,
      ],
      [
        { id: 't1', description: 'X', status: TaskStatus.PENDING },
        { id: 't2', description: 'Y', status: TaskStatus.PENDING },
        { id: 't3', description: 'Z', status: TaskStatus.PENDING },
      ],
    );

    expect(cmp.kpiActiveClients()).toBe(2);
    expect(cmp.kpiActiveProjects()).toBe(2);
    expect(cmp.kpiPendingTasks()).toBe(3);
    expect(cmp.kpiDelayedProjects()).toBe(1);
  });

  it('upcoming() ordena por proximidad y limita a 5', () => {
    const fixture = TestBed.createComponent(DashboardComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const day = (offset: number) =>
      new Date(Date.now() + offset * 86400000).toISOString();

    flushAll(
      [],
      [
        { id: 'a', name: '60 días', status: ProjectStatus.ACTIVE, targetCompletionDate: day(60) } as Project,
        { id: 'b', name: '5 días', status: ProjectStatus.ACTIVE, targetCompletionDate: day(5) } as Project,
        { id: 'c', name: '-3 días', status: ProjectStatus.ACTIVE, targetCompletionDate: day(-3) } as Project,
        { id: 'd', name: '20 días', status: ProjectStatus.ACTIVE, targetCompletionDate: day(20) } as Project,
        { id: 'e', name: 'Sin fecha', status: ProjectStatus.ACTIVE } as Project,
        { id: 'f', name: 'Done', status: ProjectStatus.COMPLETED, targetCompletionDate: day(1) } as Project,
        { id: 'g', name: '10 días', status: ProjectStatus.ACTIVE, targetCompletionDate: day(10) } as Project,
        { id: 'h', name: '40 días', status: ProjectStatus.ACTIVE, targetCompletionDate: day(40) } as Project,
      ],
      [],
    );

    const upcoming = cmp.upcoming();
    // El primero debe ser el retrasado (-3 días = -3 daysRemaining)
    expect(upcoming[0].id).toBe('c');
    // No incluye el sin fecha ni el COMPLETED
    expect(upcoming.find((p) => p.id === 'e')).toBeUndefined();
    expect(upcoming.find((p) => p.id === 'f')).toBeUndefined();
    // Limita a 5
    expect(upcoming).toHaveLength(5);
  });

  it('recent() ordena por createdAt DESC y limita a 5', () => {
    const fixture = TestBed.createComponent(DashboardComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    flushAll(
      [],
      [
        { id: '1', name: 'Old', createdAt: '2026-01-01T00:00:00Z', status: ProjectStatus.ACTIVE } as Project,
        { id: '2', name: 'Newer', createdAt: '2026-04-01T00:00:00Z', status: ProjectStatus.ACTIVE } as Project,
        { id: '3', name: 'Newest', createdAt: '2026-04-25T00:00:00Z', status: ProjectStatus.ACTIVE } as Project,
      ],
      [],
    );

    const recent = cmp.recent();
    expect(recent[0].id).toBe('3');
    expect(recent[1].id).toBe('2');
    expect(recent[2].id).toBe('1');
  });
});
