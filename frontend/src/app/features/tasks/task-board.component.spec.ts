import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { TaskBoardComponent } from './task-board.component';
import { Task, TaskStatus } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('TaskBoardComponent', () => {
  let fixture: ComponentFixture<TaskBoardComponent>;
  let component: TaskBoardComponent;
  let http: HttpTestingController;

  const buildTask = (overrides: Partial<Task> = {}): Task =>
    ({
      id: 't-1',
      description: 'Hacer X',
      status: TaskStatus.PENDING,
      ...overrides,
    } as Task);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TaskBoardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimations(),
        { provide: MatDialog, useValue: { open: jest.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskBoardComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function loadWithTasks(tasks: Task[]): void {
    component.projectId = 'proj-1';
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === `${environment.apiUrl}/tasks`)
      .flush(tasks);
    fixture.detectChanges();
  }

  /** Simula un drop entre columnas distintas con la card data. */
  function fakeDropEvent(
    fromCol: 'pending' | 'completed',
    toCol: 'pending' | 'completed',
    task: Task,
  ): CdkDragDrop<Task[]> {
    return {
      previousContainer: { id: fromCol } as any,
      container: { id: toCol, data: [task] } as any,
      item: { data: task } as any,
      previousIndex: 0,
      currentIndex: 0,
      isPointerOverContainer: true,
      distance: { x: 0, y: 0 },
      dropPoint: { x: 0, y: 0 },
      event: {} as any,
    };
  }

  it('renderiza 2 columnas Pendiente y Finalizada', () => {
    loadWithTasks([]);
    const cols = fixture.nativeElement.querySelectorAll('.column');
    expect(cols.length).toBe(2);
    const labels = Array.from(cols).map((c: any) =>
      c.querySelector('.column__label').textContent.trim(),
    );
    expect(labels).toEqual(['Pendiente', 'Finalizada']);
  });

  it('distribuye las tareas por status entre columnas', () => {
    loadWithTasks([
      buildTask({ id: '1', status: TaskStatus.PENDING }),
      buildTask({ id: '2', status: TaskStatus.PENDING }),
      buildTask({ id: '3', status: TaskStatus.COMPLETED }),
    ]);
    expect(component.byStatus().pending.length).toBe(2);
    expect(component.byStatus().completed.length).toBe(1);
  });

  it('drop entre columnas dispara service.update con el nuevo status (optimistic)', () => {
    const task = buildTask({ id: 't-1', status: TaskStatus.PENDING });
    loadWithTasks([task]);

    component.onDrop(fakeDropEvent('pending', 'completed', task));

    // Optimistic update aplicado antes del flush
    expect(component.byStatus().completed.find((t) => t.id === 't-1')).toBeDefined();

    const req = http.expectOne(
      (r) => r.url === `${environment.apiUrl}/tasks/t-1` && r.method === 'PUT',
    );
    expect(req.request.body).toEqual({ status: TaskStatus.COMPLETED });
    req.flush({ ...task, status: TaskStatus.COMPLETED });
  });

  it('si service.update falla, hace rollback al status original', () => {
    const task = buildTask({ id: 't-1', status: TaskStatus.PENDING });
    loadWithTasks([task]);

    component.onDrop(fakeDropEvent('pending', 'completed', task));
    // Optimistic: la tarea fue a completed
    expect(component.byStatus().completed.find((t) => t.id === 't-1')).toBeDefined();

    http
      .expectOne(`${environment.apiUrl}/tasks/t-1`)
      .flush({ message: 'fail' }, { status: 500, statusText: 'Error' });

    // Rollback: la tarea volvió a pending
    expect(component.byStatus().pending.find((t) => t.id === 't-1')).toBeDefined();
    expect(component.byStatus().completed.find((t) => t.id === 't-1')).toBeUndefined();
  });

  it('drop dentro de la misma columna no dispara update', () => {
    const task = buildTask({ id: 't-1', status: TaskStatus.PENDING });
    loadWithTasks([task]);

    // Mismo container origen y destino → ignora
    component.onDrop({
      previousContainer: { id: 'pending' } as any,
      container: { id: 'pending', data: [task] } as any,
      item: { data: task } as any,
    } as any);

    // No hay request a /tasks/:id
    http.expectNone(`${environment.apiUrl}/tasks/t-1`);
  });

  it('count chip se actualiza al mover', () => {
    const task = buildTask({ id: 't-1', status: TaskStatus.PENDING });
    loadWithTasks([
      task,
      buildTask({ id: 't-2', status: TaskStatus.PENDING }),
    ]);

    expect(component.byStatus().pending.length).toBe(2);
    expect(component.byStatus().completed.length).toBe(0);

    component.onDrop(fakeDropEvent('pending', 'completed', task));

    expect(component.byStatus().pending.length).toBe(1);
    expect(component.byStatus().completed.length).toBe(1);

    http
      .expectOne(`${environment.apiUrl}/tasks/t-1`)
      .flush({ ...task, status: TaskStatus.COMPLETED });
  });

  it('empty state se muestra por columna cuando no hay tareas', () => {
    loadWithTasks([buildTask({ id: '1', status: TaskStatus.COMPLETED })]);
    const html: string = fixture.nativeElement.innerHTML;
    // La columna pending está vacía
    expect(html).toContain('Sin tareas pendientes');
    // La columna completed tiene una tarea, no muestra empty
    expect(html).not.toContain('Sin tareas finalizadas');
  });
});
