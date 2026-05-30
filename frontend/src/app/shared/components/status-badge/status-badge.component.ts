import { Component, Input, computed, signal } from '@angular/core';
import {
  ClientStatus,
  ProjectStatus,
  TaskStatus,
  UserStatus,
} from '../../models';

type AnyStatus = ClientStatus | ProjectStatus | TaskStatus | UserStatus | string;

const STATUS_CONFIG: Record<string, { label: string; tone: string }> = {
  Activo: { label: 'Activo', tone: 'active' },
  Baja: { label: 'Baja', tone: 'inactive' },
  Pendiente: { label: 'Pendiente', tone: 'pending' },
  Finalizado: { label: 'Finalizado', tone: 'completed' },
};

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span class="badge" [attr.data-tone]="tone()">
      <span class="badge__dot"></span>
      {{ label() }}
    </span>
  `,
  styles: [`
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.25rem 0.7rem;
      border-radius: var(--radius-pill);
      font-size: 0.78rem;
      font-weight: 600;
      letter-spacing: 0.02em;
      border: 1px solid transparent;
      white-space: nowrap;
    }
    .badge__dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
    }
    .badge[data-tone='active'] {
      background: rgba(16, 185, 129, 0.12);
      color: #6ee7b7;
      border-color: rgba(16, 185, 129, 0.3);
      .badge__dot { background: #10b981; box-shadow: 0 0 8px #10b981; }
    }
    .badge[data-tone='pending'] {
      background: rgba(34, 211, 238, 0.1);
      color: #67e8f9;
      border-color: rgba(34, 211, 238, 0.3);
      .badge__dot { background: #22d3ee; }
    }
    .badge[data-tone='completed'] {
      background: rgba(59, 130, 246, 0.12);
      color: #93c5fd;
      border-color: rgba(59, 130, 246, 0.3);
      .badge__dot { background: #60a5fa; }
    }
    .badge[data-tone='inactive'] {
      background: rgba(148, 163, 184, 0.12);
      color: #94a3b8;
      border-color: rgba(148, 163, 184, 0.25);
      .badge__dot { background: #94a3b8; }
    }
  `],
})
export class StatusBadgeComponent {
  private readonly _status = signal<AnyStatus>('');

  @Input({ required: true })
  set status(value: AnyStatus) {
    this._status.set(value);
  }

  readonly label = computed(() => STATUS_CONFIG[this._status()]?.label ?? this._status());
  readonly tone = computed(() => STATUS_CONFIG[this._status()]?.tone ?? 'inactive');
}
