import {
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { ProjectsService } from './projects.service';
import { ClientsService } from '../clients/clients.service';
import {
  Client,
  ClientStatus,
  CreateProjectRequest,
  Project,
  UpdateProjectRequest,
} from '../../shared/models';
import { NotificationService } from '../../core/services/notification.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';

type FormState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-project-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    PageHeaderComponent,
    ErrorStateComponent,
    LoadingSkeletonComponent,
    SpinnerComponent,
  ],
  template: `
    <app-page-header
      [eyebrow]="isEdit() ? 'Editar proyecto' : 'Nuevo proyecto'"
      [title]="isEdit() ? 'Editar datos del proyecto' : 'Crear proyecto'"
      [subtitle]="isEdit()
        ? 'Actualizá los datos, el cliente asociado o la fecha objetivo.'
        : 'Cargá el nombre, asigná un cliente activo y definí un plazo.'"
    >
      <a routerLink="/app/proyectos" class="btn btn--ghost">
        <mat-icon>arrow_back</mat-icon>
        Cancelar
      </a>
    </app-page-header>

    @switch (state()) {
      @case ('loading') {
        <div class="card">
          <app-loading-skeleton [height]="20" width="60%"></app-loading-skeleton>
          <app-loading-skeleton [height]="14" width="40%" style="margin-top: 1rem;"></app-loading-skeleton>
          <app-loading-skeleton [height]="48" width="100%" style="margin-top: 1.5rem;"></app-loading-skeleton>
        </div>
      }
      @case ('error') {
        <app-error-state
          title="No pudimos cargar el proyecto"
          (retry)="reload()"
        ></app-error-state>
      }
      @case ('ready') {
        @if (warnInactiveClient()) {
          <div class="warn">
            <mat-icon>warning</mat-icon>
            <span>
              El cliente original de este proyecto fue dado de baja.
              Reasigná uno activo para poder guardar.
            </span>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" class="card form">
          <div class="form__row">
            <label for="name">Nombre del proyecto</label>
            <input
              id="name"
              type="text"
              formControlName="name"
              class="input"
              placeholder="Ej. Migración a la nube"
              [attr.aria-invalid]="form.controls.name.touched && form.controls.name.invalid ? 'true' : null"
            />
            @if (form.controls.name.touched && form.controls.name.errors) {
              <p class="form__error">
                @if (form.controls.name.errors['required']) {
                  El nombre es obligatorio.
                } @else if (form.controls.name.errors['minlength']) {
                  Mínimo 3 caracteres.
                } @else if (form.controls.name.errors['maxlength']) {
                  Máximo 150 caracteres.
                }
              </p>
            }
          </div>

          <div class="form__row">
            <label for="description">Descripción <span class="optional">(opcional)</span></label>
            <textarea
              id="description"
              formControlName="description"
              class="input textarea"
              rows="3"
              placeholder="Resumen breve del alcance, contexto u objetivo del proyecto."
              maxlength="500"
            ></textarea>
            <p class="form__hint">{{ form.controls.description.value.length }}/500 caracteres</p>
          </div>

          <div class="form__row form__row--two">
            <div class="form__col">
              <label for="clientId">Cliente <span class="optional">(opcional)</span></label>
              <select id="clientId" formControlName="clientId" class="input">
                <option [ngValue]="null">— Sin cliente —</option>
                @for (c of activeClients(); track c.id) {
                  <option [ngValue]="c.id">{{ c.name }}</option>
                }
              </select>
              <p class="form__hint">
                Solo se listan los clientes activos. Asignar uno inactivo es rechazado por la API.
              </p>
            </div>

            <div class="form__col">
              <label for="targetCompletionDate">Fecha objetivo <span class="optional">(opcional)</span></label>
              <input
                id="targetCompletionDate"
                type="date"
                formControlName="targetCompletionDate"
                class="input"
              />
              <p class="form__hint">
                Define el plazo objetivo para calcular días restantes y retrasos.
              </p>
            </div>
          </div>

          <div class="form__actions">
            <a routerLink="/app/proyectos" class="btn btn--ghost">Cancelar</a>
            <button
              type="submit"
              class="btn btn--primary"
              [disabled]="submitting() || form.invalid"
            >
              @if (submitting()) {
                <app-spinner [size]="16"></app-spinner>
                <span>Guardando...</span>
              } @else {
                <span>{{ isEdit() ? 'Guardar cambios' : 'Crear proyecto' }}</span>
              }
            </button>
          </div>
        </form>
      }
    }
  `,
  styleUrls: ['./project-form.component.scss'],
})
export class ProjectFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly projectsService = inject(ProjectsService);
  private readonly clientsService = inject(ClientsService);
  private readonly notify = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<FormState>('ready');
  readonly submitting = signal<boolean>(false);
  readonly projectId = signal<string | null>(null);
  readonly isEdit = computed(() => this.projectId() !== null);
  readonly activeClients = signal<Client[]>([]);
  readonly warnInactiveClient = signal<boolean>(false);

  readonly form = this.fb.nonNullable.group({
    name: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(150),
    ]),
    description: this.fb.nonNullable.control(''),
    targetCompletionDate: this.fb.control<string | null>(null),
    clientId: this.fb.control<string | null>(null),
  });

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.projectId.set(id);
      this.loadEdit(id);
    } else {
      this.loadClientsOnly();
    }
  }

  reload(): void {
    const id = this.projectId();
    if (id) this.loadEdit(id);
    else this.loadClientsOnly();
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const value = this.form.getRawValue();
    this.submitting.set(true);

    const id = this.projectId();
    if (id) {
      const payload: UpdateProjectRequest = {
        name: value.name,
        description: value.description || undefined,
        targetCompletionDate: value.targetCompletionDate || undefined,
        clientId: value.clientId || undefined,
      };
      this.projectsService
        .update(id, payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (project) => {
            this.submitting.set(false);
            this.notify.success(`Proyecto "${project.name}" actualizado.`);
            this.router.navigate(['/app/proyectos', project.id]);
          },
          error: () => this.submitting.set(false),
        });
    } else {
      const payload: CreateProjectRequest = {
        name: value.name,
        description: value.description || undefined,
        targetCompletionDate: value.targetCompletionDate || undefined,
        clientId: value.clientId || undefined,
      };
      this.projectsService
        .create(payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (project) => {
            this.submitting.set(false);
            this.notify.success(`Proyecto "${project.name}" creado.`);
            this.router.navigate(['/app/proyectos', project.id]);
          },
          error: () => this.submitting.set(false),
        });
    }
  }

  private loadEdit(id: string): void {
    this.state.set('loading');
    forkJoin({
      project: this.projectsService.getById(id),
      clients: this.clientsService.list({ limit: 100 }),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ project, clients }) => {
          this.activeClients.set(
            clients.data.filter((c) => c.status === ClientStatus.ACTIVE),
          );
          this.populateFromProject(project);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  private loadClientsOnly(): void {
    this.state.set('loading');
    this.clientsService
      .list({ limit: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.activeClients.set(
            res.data.filter((c) => c.status === ClientStatus.ACTIVE),
          );
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  private populateFromProject(project: Project): void {
    let date: string | null = null;
    if (project.targetCompletionDate) {
      const d = new Date(project.targetCompletionDate);
      date = d.toISOString().slice(0, 10);
    }

    const clientId = project.client?.id ?? null;
    const clientStillActive =
      !clientId ||
      this.activeClients().some((c) => c.id === clientId);
    this.warnInactiveClient.set(!clientStillActive);

    this.form.patchValue({
      name: project.name,
      description: project.description ?? '',
      targetCompletionDate: date,
      clientId: clientStillActive ? clientId : null,
    });
  }
}
