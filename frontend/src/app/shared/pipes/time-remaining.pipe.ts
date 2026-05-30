import { Pipe, PipeTransform } from '@angular/core';
import { TimeMetrics } from '../models';

/**
 * Recibe una fecha (ISO string o Date) y devuelve un objeto con días restantes
 * y flag de retraso. Coincide con la lógica del backend (ProjectsService.getTimeMetrics).
 */
export function calculateTimeMetrics(target?: string | Date | null): TimeMetrics {
  if (!target) {
    return { daysRemaining: null, isDelayed: false, isUrgent: false };
  }

  const targetDate = target instanceof Date ? target : new Date(target);
  if (isNaN(targetDate.getTime())) {
    return { daysRemaining: null, isDelayed: false, isUrgent: false };
  }

  const diff = targetDate.getTime() - Date.now();
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));

  return {
    daysRemaining: days,
    isDelayed: days < 0,
    isUrgent: days >= 0 && days <= 7,
  };
}

@Pipe({
  name: 'timeRemaining',
  standalone: true,
})
export class TimeRemainingPipe implements PipeTransform {
  transform(target?: string | Date | null): TimeMetrics {
    return calculateTimeMetrics(target);
  }
}

@Pipe({
  name: 'timeRemainingLabel',
  standalone: true,
})
export class TimeRemainingLabelPipe implements PipeTransform {
  transform(target?: string | Date | null): string {
    const m = calculateTimeMetrics(target);
    if (m.daysRemaining === null) return 'Sin fecha objetivo';
    if (m.isDelayed) {
      const days = Math.abs(m.daysRemaining);
      return `Retrasado ${days} ${days === 1 ? 'día' : 'días'}`;
    }
    if (m.daysRemaining === 0) return 'Vence hoy';
    if (m.daysRemaining === 1) return 'Falta 1 día';
    return `Faltan ${m.daysRemaining} días`;
  }
}
