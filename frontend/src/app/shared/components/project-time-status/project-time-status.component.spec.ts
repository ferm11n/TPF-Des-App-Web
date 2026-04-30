import { TestBed } from '@angular/core/testing';
import { ProjectTimeStatusComponent } from './project-time-status.component';

describe('ProjectTimeStatusComponent', () => {
  function build(target: string | Date | null) {
    TestBed.configureTestingModule({ imports: [ProjectTimeStatusComponent] });
    const fixture = TestBed.createComponent(ProjectTimeStatusComponent);
    fixture.componentInstance.target = target as any;
    fixture.detectChanges();
    return fixture;
  }

  it('tone none cuando no hay fecha', () => {
    const fixture = build(null);
    expect(fixture.componentInstance.tone()).toBe('none');
    expect(fixture.componentInstance.label()).toBe('Sin fecha objetivo');
  });

  it('tone late cuando la fecha pasó', () => {
    const past = new Date(Date.now() - 5 * 86400000).toISOString();
    const fixture = build(past);
    expect(fixture.componentInstance.tone()).toBe('late');
    expect(fixture.componentInstance.label()).toContain('Retrasado');
  });

  it('tone urgent cuando faltan menos de 7 días', () => {
    const soon = new Date(Date.now() + 3 * 86400000).toISOString();
    const fixture = build(soon);
    expect(fixture.componentInstance.tone()).toBe('urgent');
    expect(fixture.componentInstance.label()).toContain('Faltan 3');
  });

  it('tone ok cuando faltan más de 7 días', () => {
    const far = new Date(Date.now() + 30 * 86400000).toISOString();
    const fixture = build(far);
    expect(fixture.componentInstance.tone()).toBe('ok');
    expect(fixture.componentInstance.label()).toContain('Faltan');
  });

  it('label "Falta 1 día" cuando daysRemaining = 1', () => {
    // 15 horas en el futuro → Math.ceil(15h / 1día) = 1
    const inFifteenHours = new Date(Date.now() + 15 * 3600000).toISOString();
    const fixture = build(inFifteenHours);
    expect(fixture.componentInstance.label()).toBe('Falta 1 día');
  });
});
