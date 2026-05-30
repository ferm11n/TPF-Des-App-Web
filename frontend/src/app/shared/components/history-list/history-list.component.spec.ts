import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { HistoryListComponent } from './history-list.component';
import { AuditService } from '../../../core/services/audit.service';
import { PaginatedResponse, AuditLog } from '../../models';

describe('HistoryListComponent', () => {
  let fixture: ComponentFixture<HistoryListComponent>;
  let component: HistoryListComponent;
  let audit: { list: jest.Mock };

  function setInputs(et: string, eid: string): void {
    component.entityType = et as any;
    component.entityId = eid;
    component.ngOnChanges();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    audit = { list: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [HistoryListComponent],
      providers: [{ provide: AuditService, useValue: audit }],
    }).compileComponents();

    fixture = TestBed.createComponent(HistoryListComponent);
    component = fixture.componentInstance;
  });

  it('llama a AuditService.list con entityType, entityId, page=1, limit=10', () => {
    audit.list.mockReturnValue(of({ data: [], total: 0, page: 1, limit: 10 }));
    setInputs('Project', 'p-1');
    expect(audit.list).toHaveBeenCalledWith({
      entityType: 'Project',
      entityId: 'p-1',
      page: 1,
      limit: 10,
    });
  });

  it('renderiza filas con username, label de acción y diff cuando hay changes', () => {
    const entries: AuditLog[] = [
      {
        id: 'a-1',
        entityType: 'Client',
        entityId: 'cli-1',
        action: 'updated',
        changes: { name: { from: 'Acme', to: 'Acme Corp' } },
        userId: 'u-1',
        username: 'admin',
        createdAt: '2026-04-30T22:00:00Z',
      },
    ];
    audit.list.mockReturnValue(
      of({ data: entries, total: 1, page: 1, limit: 10 } as PaginatedResponse<AuditLog>),
    );
    setInputs('Client', 'cli-1');

    const html: string = fixture.nativeElement.innerHTML;
    expect(html).toContain('admin');
    expect(html).toContain('Modificado');
    expect(html).toContain('name');
    expect(html).toContain('Acme');
    expect(html).toContain('Acme Corp');
  });

  it('muestra empty state cuando no hay entries', () => {
    audit.list.mockReturnValue(of({ data: [], total: 0, page: 1, limit: 10 }));
    setInputs('User', 'u-1');
    expect(fixture.nativeElement.innerHTML).toContain('Sin actividad');
  });

  it('muestra error state cuando el GET falla', () => {
    audit.list.mockReturnValue(throwError(() => new Error('boom')));
    setInputs('Project', 'p-1');
    expect(fixture.nativeElement.innerHTML).toContain(
      'No pudimos cargar el historial',
    );
  });

  it('paginator avanza y vuelve a llamar al service con page+1', () => {
    audit.list.mockReturnValue(
      of({ data: [], total: 25, page: 1, limit: 10 }),
    );
    setInputs('Project', 'p-1');

    component.nextPage();
    expect(audit.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2 }),
    );
  });

  it('paginator no permite ir a página 0', () => {
    audit.list.mockReturnValue(of({ data: [], total: 5, page: 1, limit: 10 }));
    setInputs('Project', 'p-1');

    component.prevPage();
    // Solo se llamó la inicial, no una de prev
    expect(audit.list).toHaveBeenCalledTimes(1);
  });
});
