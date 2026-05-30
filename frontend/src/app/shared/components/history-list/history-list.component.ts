import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnChanges,
  inject,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { AuditService } from '../../../core/services/audit.service';
import {
  AuditEntityType,
  AuditLog,
  PaginatedResponse,
} from '../../models';
import { LoadingSkeletonComponent } from '../loading-skeleton/loading-skeleton.component';
import { EmptyStateComponent } from '../empty-state/empty-state.component';
import { ErrorStateComponent } from '../error-state/error-state.component';

const ACTION_LABEL: Record<string, string> = {
  created: 'Creado',
  updated: 'Modificado',
  deleted: 'Dado de baja',
  restored: 'Restaurado',
  login_blocked: 'Login bloqueado',
};

const ACTION_TONE: Record<string, string> = {
  created: 'green',
  updated: 'blue',
  deleted: 'red',
  restored: 'gray',
  login_blocked: 'red',
};

@Component({
  selector: 'app-history-list',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    MatIconModule,
    LoadingSkeletonComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="history">
      @switch (state()) {
        @case ('loading') {
          @for (i of [1, 2, 3]; track i) {
            <div class="entry-skel">
              <app-loading-skeleton [height]="14" width="40%"></app-loading-skeleton>
              <app-loading-skeleton [height]="12" width="70%" style="margin-top: 0.4rem;"></app-loading-skeleton>
            </div>
          }
        }
        @case ('error') {
          <app-error-state
            title="No pudimos cargar el historial"
            (retry)="load()"
          ></app-error-state>
        }
        @case ('ready') {
          @if (entries().length === 0) {
            <app-empty-state
              title="Sin actividad"
              description="No hay cambios registrados todavía."
            >
              <mat-icon icon style="font-size: 28px; width: 28px; height: 28px;">history</mat-icon>
            </app-empty-state>
          } @else {
            <ul class="entries">
              @for (entry of entries(); track entry.id) {
                <li class="entry">
                  <span class="entry__action" [attr.data-tone]="tone(entry.action)">
                    {{ label(entry.action) }}
                  </span>
                  <div class="entry__body">
                    <p class="entry__head">
                      <strong>{{ entry.username || 'sistema' }}</strong>
                      <span class="entry__time">
                        {{ entry.createdAt | date: 'dd/MM/yyyy HH:mm' }}
                      </span>
                    </p>
                    @if (entry.changes && hasChanges(entry.changes)) {
                      <ul class="diff">
                        @for (field of changeKeys(entry.changes); track field) {
                          <li class="diff__row">
                            <code>{{ field }}</code>:
                            <span class="diff__from">{{ render(entry.changes[field].from) }}</span>
                            <mat-icon class="diff__arrow">arrow_forward</mat-icon>
                            <span class="diff__to">{{ render(entry.changes[field].to) }}</span>
                          </li>
                        }
                      </ul>
                    }
                  </div>
                </li>
              }
            </ul>

            @if (totalPages() > 1) {
              <div class="paginator">
                <button type="button" class="btn-page" [disabled]="page() === 1" (click)="prevPage()">
                  <mat-icon>chevron_left</mat-icon>
                </button>
                <span class="paginator__info">Página {{ page() }} de {{ totalPages() }}</span>
                <button
                  type="button"
                  class="btn-page"
                  [disabled]="page() >= totalPages()"
                  (click)="nextPage()"
                >
                  <mat-icon>chevron_right</mat-icon>
                </button>
              </div>
            }
          }
        }
      }
    </div>
  `,
  styles: [`
    .history { display: flex; flex-direction: column; gap: 1rem; }
    .entry-skel { padding: 0.8rem 0; border-bottom: 1px solid var(--border); }
    .entries { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.8rem; }
    .entry {
      display: grid;
      grid-template-columns: 110px 1fr;
      gap: 0.8rem;
      padding: 0.8rem;
      background: var(--bg-base);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
    }
    .entry__action {
      align-self: start;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 600;
      text-align: center;
      letter-spacing: 0.02em;
      &[data-tone='green'] { background: rgba(16,185,129,0.12); color: #10b981; }
      &[data-tone='blue']  { background: rgba(14,165,233,0.12); color: #0ea5e9; }
      &[data-tone='red']   { background: rgba(239,68,68,0.12); color: #ef4444; }
      &[data-tone='gray']  { background: rgba(148,163,184,0.12); color: #94a3b8; }
    }
    .entry__head {
      margin: 0 0 0.4rem;
      display: flex;
      gap: 0.5rem;
      align-items: baseline;
      flex-wrap: wrap;
    }
    .entry__time { color: var(--text-muted); font-size: 0.82rem; }
    .diff {
      list-style: none;
      padding: 0;
      margin: 0.3rem 0 0;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      font-size: 0.85rem;
    }
    .diff__row { display: inline-flex; gap: 0.4rem; align-items: center; flex-wrap: wrap; }
    .diff__from { color: var(--text-muted); text-decoration: line-through; }
    .diff__to { color: var(--text); font-weight: 500; }
    .diff__arrow { font-size: 14px; width: 14px; height: 14px; color: var(--text-muted); }
    code {
      background: var(--bg-surface);
      padding: 0.05rem 0.35rem;
      border-radius: 4px;
      font-size: 0.78rem;
      color: var(--text);
    }
    .paginator {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      justify-content: flex-end;
      padding-top: 0.4rem;
    }
    .paginator__info { font-size: 0.85rem; color: var(--text-muted); }
    .btn-page {
      display: inline-flex; align-items: center; justify-content: center;
      padding: 0.35rem;
      background: transparent;
      border: 1px solid var(--border-strong);
      border-radius: 6px;
      color: var(--text);
      cursor: pointer;
      &:disabled { opacity: 0.4; cursor: not-allowed; }
      &:hover:not(:disabled) { background: var(--bg-surface); }
    }
  `],
})
export class HistoryListComponent implements OnChanges {
  @Input() entityType!: AuditEntityType;
  @Input() entityId!: string;
  @Input() limit = 10;

  private readonly auditService = inject(AuditService);

  readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  readonly entries = signal<AuditLog[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);

  ngOnChanges(): void {
    if (this.entityType && this.entityId) {
      this.page.set(1);
      this.load();
    }
  }

  load(): void {
    this.state.set('loading');
    this.auditService
      .list({
        entityType: this.entityType,
        entityId: this.entityId,
        page: this.page(),
        limit: this.limit,
      })
      .subscribe({
        next: (res: PaginatedResponse<AuditLog>) => {
          this.entries.set(res.data);
          this.total.set(res.total);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  totalPages(): number {
    return Math.max(1, Math.ceil(this.total() / this.limit));
  }

  prevPage(): void {
    if (this.page() > 1) {
      this.page.update((p) => p - 1);
      this.load();
    }
  }

  nextPage(): void {
    if (this.page() < this.totalPages()) {
      this.page.update((p) => p + 1);
      this.load();
    }
  }

  label(action: string): string {
    return ACTION_LABEL[action] ?? action;
  }

  tone(action: string): string {
    return ACTION_TONE[action] ?? 'gray';
  }

  hasChanges(changes: any): boolean {
    return changes && Object.keys(changes).length > 0;
  }

  changeKeys(changes: any): string[] {
    return changes ? Object.keys(changes) : [];
  }

  render(value: unknown): string {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'string') return value;
    return JSON.stringify(value);
  }
}
