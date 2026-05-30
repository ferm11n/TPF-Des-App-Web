import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { TaskListComponent } from './task-list.component';
import { Task, TaskStatus } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('TaskListComponent', () => {
  let http: HttpTestingController;

  const buildTask = (over: Partial<Task> = {}): Task => ({
    id: 't-1',
    description: 'Hacer X',
    status: TaskStatus.PENDING,
    ...over,
  });

  function setup() {
    TestBed.configureTestingModule({
      imports: [TaskListComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimations(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  }

  function create(projectId = 'p-1') {
    setup();
    const fixture = TestBed.createComponent(TaskListComponent);
    fixture.componentInstance.projectId = projectId;
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http?.verify());

  it('carga tareas filtradas por proyecto', () => {
    const fixture = create('p-1');
    const cmp = fixture.componentInstance;

    const req = http.expectOne((r) => r.url === `${environment.apiUrl}/tasks`);
    expect(req.request.params.get('projectId')).toBe('p-1');
    req.flush([buildTask(), buildTask({ id: 't-2' })]);

    expect(cmp.state()).toBe('ready');
    expect(cmp.tasks()).toHaveLength(2);
  });

  it('agrega tarea optimista al final del listado', () => {
    const fixture = create('p-1');
    const cmp = fixture.componentInstance;

    http.expectOne((r) => r.url === `${environment.apiUrl}/tasks`).flush([]);

    cmp.newTaskDescription = 'Nueva tarea';
    cmp.addTask();

    const req = http.expectOne(`${environment.apiUrl}/tasks`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      description: 'Nueva tarea',
      projectId: 'p-1',
    });

    req.flush(buildTask({ id: 't-new', description: 'Nueva tarea' }));

    expect(cmp.tasks()).toHaveLength(1);
    expect(cmp.tasks()[0].description).toBe('Nueva tarea');
    expect(cmp.newTaskDescription).toBe('');
  });

  it('no envía nada si la descripción es muy corta', () => {
    const fixture = create('p-1');
    const cmp = fixture.componentInstance;
    http.expectOne((r) => r.url === `${environment.apiUrl}/tasks`).flush([]);

    cmp.newTaskDescription = 'ok';
    cmp.addTask();
    // No debería haber un POST porque tiene menos de 3 chars
    http.expectNone(`${environment.apiUrl}/tasks`);
  });

  it('toggleStatus aplica optimismo y revierte si falla', () => {
    const fixture = create('p-1');
    const cmp = fixture.componentInstance;

    const t = buildTask({ status: TaskStatus.PENDING });
    http.expectOne((r) => r.url === `${environment.apiUrl}/tasks`).flush([t]);

    cmp.toggleStatus(t);
    // Optimismo: ya cambió a Finalizado en memoria
    expect(cmp.tasks()[0].status).toBe(TaskStatus.COMPLETED);

    const req = http.expectOne(`${environment.apiUrl}/tasks/t-1`);
    expect(req.request.body).toEqual({ status: TaskStatus.COMPLETED });

    // Falla → revierte
    req.flush({ message: 'boom' }, { status: 500, statusText: 'Server Error' });
    expect(cmp.tasks()[0].status).toBe(TaskStatus.PENDING);
  });

  it('quita la tarea del listado tras DELETE exitoso', () => {
    const fixture = create('p-1');
    const cmp = fixture.componentInstance;

    const t = buildTask({ id: 't-1' });
    http.expectOne((r) => r.url === `${environment.apiUrl}/tasks`).flush([t, buildTask({ id: 't-2' })]);

    (cmp as any).removeTask(t);
    http.expectOne(`${environment.apiUrl}/tasks/t-1`).flush(null);

    expect(cmp.tasks()).toHaveLength(1);
    expect(cmp.tasks()[0].id).toBe('t-2');
  });

  it('counts() refleja el desglose por estado', () => {
    const fixture = create('p-1');
    const cmp = fixture.componentInstance;

    http.expectOne((r) => r.url === `${environment.apiUrl}/tasks`).flush([
      buildTask({ id: '1', status: TaskStatus.PENDING }),
      buildTask({ id: '2', status: TaskStatus.PENDING }),
      buildTask({ id: '3', status: TaskStatus.COMPLETED }),
    ]);

    expect(cmp.counts()).toEqual({ all: 3, pending: 2, completed: 1 });
  });
});
