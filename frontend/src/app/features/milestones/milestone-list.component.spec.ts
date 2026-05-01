import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { provideAnimations } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { MilestoneListComponent } from './milestone-list.component';
import { MilestonesService } from './milestones.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { Milestone, MilestoneStatus, UserRole } from '../../shared/models';

describe('MilestoneListComponent', () => {
  let fixture: ComponentFixture<MilestoneListComponent>;
  let component: MilestoneListComponent;

  const milestonesService = {
    listByProject: jest.fn(),
    create: jest.fn(),
    complete: jest.fn(),
    remove: jest.fn(),
  };
  const auth = {
    hasRole: jest.fn(() => true),
    user: signal(null),
  };
  const notify = {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
  };
  const dialog = { open: jest.fn() };

  const buildMilestone = (overrides: Partial<Milestone> = {}): Milestone => ({
    id: 'm-1',
    name: 'Sprint 1',
    status: MilestoneStatus.ACTIVE,
    projectId: 'p-1',
    tasks: [],
    ...overrides,
  });

  beforeEach(async () => {
    milestonesService.listByProject.mockReset();
    milestonesService.create.mockReset();
    milestonesService.complete.mockReset();
    milestonesService.remove.mockReset();
    notify.success.mockReset();
    dialog.open.mockReset();

    await TestBed.configureTestingModule({
      imports: [MilestoneListComponent],
      providers: [
        provideAnimations(),
        { provide: MilestonesService, useValue: milestonesService },
        { provide: AuthService, useValue: auth },
        { provide: NotificationService, useValue: notify },
      ],
    })
      .overrideProvider(MatDialog, { useValue: dialog })
      .compileComponents();

    fixture = TestBed.createComponent(MilestoneListComponent);
    component = fixture.componentInstance;
  });

  it('al setear projectId carga las metas y pasa a ready', () => {
    milestonesService.listByProject.mockReturnValue(
      of([buildMilestone({ name: 'MVP' })]),
    );
    component.projectId = 'p-1';
    fixture.detectChanges();

    expect(milestonesService.listByProject).toHaveBeenCalledWith('p-1');
    expect(component.state()).toBe('ready');
    expect(component.milestones()[0].name).toBe('MVP');
  });

  it('addMilestone llama create con el name y agrega al listado', () => {
    milestonesService.listByProject.mockReturnValue(of([]));
    component.projectId = 'p-1';
    fixture.detectChanges();

    milestonesService.create.mockReturnValue(
      of(buildMilestone({ id: 'new', name: 'Beta' })),
    );

    component.newName = 'Beta';
    component.addMilestone();

    expect(milestonesService.create).toHaveBeenCalledWith('p-1', {
      name: 'Beta',
      targetDate: undefined,
    });
    expect(component.milestones().some((m) => m.id === 'new')).toBe(true);
    expect(notify.success).toHaveBeenCalled();
  });

  it('complete llama service.complete y actualiza la meta in-place', () => {
    const ms = buildMilestone({ id: 'm-1', status: MilestoneStatus.ACTIVE });
    milestonesService.listByProject.mockReturnValue(of([ms]));
    component.projectId = 'p-1';
    fixture.detectChanges();

    milestonesService.complete.mockReturnValue(
      of({ ...ms, status: MilestoneStatus.COMPLETED }),
    );
    component.complete(ms);

    expect(component.milestones()[0].status).toBe(MilestoneStatus.COMPLETED);
  });

  it('confirmRemove con confirm dispara service.remove', () => {
    const ms = buildMilestone();
    milestonesService.listByProject.mockReturnValue(of([ms]));
    component.projectId = 'p-1';
    fixture.detectChanges();

    dialog.open.mockReturnValue({ afterClosed: () => of(true) });
    milestonesService.remove.mockReturnValue(of(undefined));

    component.confirmRemove(ms);

    expect(milestonesService.remove).toHaveBeenCalledWith('m-1');
    expect(component.milestones()).toHaveLength(0);
  });

  it('confirmRemove con cancel NO dispara service.remove', () => {
    const ms = buildMilestone();
    milestonesService.listByProject.mockReturnValue(of([ms]));
    component.projectId = 'p-1';
    fixture.detectChanges();

    dialog.open.mockReturnValue({ afterClosed: () => of(false) });
    component.confirmRemove(ms);

    expect(milestonesService.remove).not.toHaveBeenCalled();
  });

  it('progress calcula done/total a partir de tasks', () => {
    const ms = buildMilestone({
      tasks: [
        { id: 't1', description: '', status: 'Finalizado' as any } as any,
        { id: 't2', description: '', status: 'Pendiente' as any } as any,
        { id: 't3', description: '', status: 'Finalizado' as any } as any,
      ],
    });
    expect(component.progress(ms)).toEqual({ done: 2, total: 3 });
  });
});
