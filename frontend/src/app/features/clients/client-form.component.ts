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
import { MatIconModule } from '@angular/material/icon';
import { ClientsService } from './clients.service';
import {
  ClientContact,
  CreateClientRequest,
  UpdateClientRequest,
} from '../../shared/models';
import { NotificationService } from '../../core/services/notification.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { ContactListInputComponent } from './contact-list-input/contact-list-input.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';

type FormState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-client-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatIconModule,
    PageHeaderComponent,
    ContactListInputComponent,
    ErrorStateComponent,
    LoadingSkeletonComponent,
    SpinnerComponent,
  ],
  template: `
    <app-page-header
      [eyebrow]="isEdit() ? 'Editar cliente' : 'Nuevo cliente'"
      [title]="isEdit() ? 'Editar datos del cliente' : 'Crear cliente'"
      [subtitle]="isEdit()
        ? 'Actualizá la información y los contactos.'
        : 'Cargá los datos básicos y los medios de contacto.'"
    >
      <a routerLink="/app/clientes" class="btn btn--ghost">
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
          title="No pudimos cargar el cliente"
          (retry)="reload()"
        ></app-error-state>
      }
      @case ('ready') {
        <form [formGroup]="form" (ngSubmit)="submit()" class="card form">
          <div class="form__row">
            <label for="name">Nombre del cliente</label>
            <input
              id="name"
              type="text"
              formControlName="name"
              class="input"
              placeholder="Ej. Acme S.A."
              autocomplete="organization"
              [attr.aria-invalid]="
                form.controls.name.touched && form.controls.name.invalid ? 'true' : null
              "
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
            <app-contact-list-input formControlName="contacts"></app-contact-list-input>
          </div>

          <div class="form__actions">
            <a routerLink="/app/clientes" class="btn btn--ghost">Cancelar</a>
            <button
              type="submit"
              class="btn btn--primary"
              [disabled]="submitting() || form.invalid"
            >
              @if (submitting()) {
                <app-spinner [size]="16"></app-spinner>
                <span>Guardando...</span>
              } @else {
                <span>{{ isEdit() ? 'Guardar cambios' : 'Crear cliente' }}</span>
              }
            </button>
          </div>
        </form>
      }
    }
  `,
  styleUrls: ['./client-form.component.scss'],
})
export class ClientFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly clientsService = inject(ClientsService);
  private readonly notify = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<FormState>('ready');
  readonly submitting = signal<boolean>(false);
  readonly clientId = signal<string | null>(null);
  readonly isEdit = computed(() => this.clientId() !== null);

  readonly form = this.fb.nonNullable.group({
    name: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(150),
    ]),
    contacts: this.fb.nonNullable.control<ClientContact[]>([]),
  });

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.clientId.set(id);
      this.loadClient(id);
    }
  }

  reload(): void {
    const id = this.clientId();
    if (id) this.loadClient(id);
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const value = this.form.getRawValue();
    this.submitting.set(true);

    const id = this.clientId();
    if (id) {
      const payload: UpdateClientRequest = {
        name: value.name,
        contacts: value.contacts,
      };
      this.clientsService
        .update(id, payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (client) => {
            this.submitting.set(false);
            this.notify.success(`Cliente "${client.name}" actualizado.`);
            this.router.navigate(['/app/clientes', client.id]);
          },
          error: () => this.submitting.set(false),
        });
    } else {
      const payload: CreateClientRequest = {
        name: value.name,
        contacts: value.contacts,
      };
      this.clientsService
        .create(payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (client) => {
            this.submitting.set(false);
            this.notify.success(`Cliente "${client.name}" creado correctamente.`);
            this.router.navigate(['/app/clientes', client.id]);
          },
          error: () => this.submitting.set(false),
        });
    }
  }

  private loadClient(id: string): void {
    this.state.set('loading');
    this.clientsService
      .getById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (client) => {
          this.form.patchValue({
            name: client.name,
            contacts: client.contacts ?? [],
          });
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }
}
