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
import { UsersService } from './users.service';
import {
  CreateUserRequest,
  UpdateUserRequest,
  UserRole,
  UserStatus,
} from '../../shared/models';
import { NotificationService } from '../../core/services/notification.service';
import { AuthService } from '../../core/services/auth.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state.component';
import { LoadingSkeletonComponent } from '../../shared/components/loading-skeleton/loading-skeleton.component';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';

type FormState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatIconModule,
    PageHeaderComponent,
    ErrorStateComponent,
    LoadingSkeletonComponent,
    SpinnerComponent,
  ],
  template: `
    <app-page-header
      [eyebrow]="isEdit() ? 'Editar usuario' : 'Nuevo usuario'"
      [title]="isEdit() ? 'Editar datos del usuario' : 'Crear usuario'"
      [subtitle]="isEdit()
        ? 'Actualizá nombre, rol o estado. Solo cambiá la contraseña si necesitás resetearla.'
        : 'Cargá los datos del nuevo integrante del equipo y asigná un rol.'"
    >
      <a routerLink="/app/usuarios" class="btn btn--ghost">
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
          title="No pudimos cargar el usuario"
          (retry)="reload()"
        ></app-error-state>
      }
      @case ('ready') {
        <form [formGroup]="form" (ngSubmit)="submit()" class="card form">
          <div class="form__row">
            <label for="username">Nombre de usuario</label>
            <input
              id="username"
              type="text"
              formControlName="username"
              class="input"
              placeholder="Ej. juan_perez"
              autocomplete="username"
              [attr.aria-invalid]="form.controls.username.touched && form.controls.username.invalid ? 'true' : null"
            />
            @if (form.controls.username.touched && form.controls.username.errors) {
              <p class="form__error">
                @if (form.controls.username.errors['required']) {
                  El nombre de usuario es obligatorio.
                } @else if (form.controls.username.errors['minlength']) {
                  Mínimo 3 caracteres.
                } @else if (form.controls.username.errors['maxlength']) {
                  Máximo 100 caracteres.
                }
              </p>
            }
          </div>

          <div class="form__row">
            <label for="password">
              {{ isEdit() ? 'Contraseña nueva' : 'Contraseña' }}
              @if (isEdit()) {
                <span class="optional">(opcional, solo si querés resetearla)</span>
              }
            </label>
            <input
              id="password"
              type="password"
              formControlName="password"
              class="input"
              [placeholder]="isEdit() ? 'Dejar vacío para mantener la actual' : 'Mínimo 6 caracteres'"
              autocomplete="new-password"
              [attr.aria-invalid]="form.controls.password.touched && form.controls.password.invalid ? 'true' : null"
            />
            @if (form.controls.password.touched && form.controls.password.errors) {
              <p class="form__error">
                @if (form.controls.password.errors['required']) {
                  La contraseña es obligatoria.
                } @else if (form.controls.password.errors['minlength']) {
                  Mínimo 6 caracteres.
                }
              </p>
            }
          </div>

          <div class="form__row form__row--two">
            <div class="form__col">
              <label for="role">Rol</label>
              <select id="role" formControlName="role" class="input">
                <option [ngValue]="'admin'">Administrador</option>
                <option [ngValue]="'manager'">Manager</option>
                <option [ngValue]="'user'">Usuario</option>
              </select>
              <p class="form__hint">
                Admin gestiona usuarios. Admin y Manager pueden dar de baja registros.
              </p>
            </div>

            @if (isEdit()) {
              <div class="form__col">
                <label for="status">Estado</label>
                <select
                  id="status"
                  formControlName="status"
                  class="input"
                  [attr.disabled]="isEditingSelf() ? 'true' : null"
                >
                  <option [ngValue]="'Activo'">Activo</option>
                  <option [ngValue]="'Baja'">Baja</option>
                </select>
                @if (isEditingSelf()) {
                  <p class="form__hint">No podés cambiar tu propio estado.</p>
                }
              </div>
            }
          </div>

          <h3 class="form__section">Datos personales (opcionales)</h3>

          <div class="form__row form__row--two">
            <div class="form__col">
              <label for="firstName">Nombre</label>
              <input id="firstName" type="text" formControlName="firstName" class="input" maxlength="50" />
            </div>
            <div class="form__col">
              <label for="lastName">Apellido</label>
              <input id="lastName" type="text" formControlName="lastName" class="input" maxlength="50" />
            </div>
          </div>

          <div class="form__row">
            <label for="email">Email</label>
            <input id="email" type="email" formControlName="email" class="input" maxlength="255" placeholder="user@empresa.com" />
            @if (form.controls.email.touched && form.controls.email.errors?.['email']) {
              <p class="form__error">Ingresá un email válido.</p>
            }
          </div>

          <div class="form__row">
            <label for="phone">Teléfono</label>
            <input id="phone" type="tel" formControlName="phone" class="input" maxlength="30" placeholder="+54 9 11 ..." />
          </div>

          <div class="form__row">
            <label for="bio">Bio / cargo</label>
            <input id="bio" type="text" formControlName="bio" class="input" maxlength="200" placeholder="Project Manager, Dev Senior, etc." />
          </div>

          <div class="form__actions">
            <a routerLink="/app/usuarios" class="btn btn--ghost">Cancelar</a>
            <button
              type="submit"
              class="btn btn--primary"
              [disabled]="submitting() || form.invalid"
            >
              @if (submitting()) {
                <app-spinner [size]="16"></app-spinner>
                <span>Guardando...</span>
              } @else {
                <span>{{ isEdit() ? 'Guardar cambios' : 'Crear usuario' }}</span>
              }
            </button>
          </div>
        </form>
      }
    }
  `,
  styleUrls: ['./user-form.component.scss'],
})
export class UserFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly usersService = inject(UsersService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<FormState>('ready');
  readonly submitting = signal<boolean>(false);
  readonly userId = signal<string | null>(null);
  readonly isEdit = computed(() => this.userId() !== null);

  readonly isEditingSelf = computed(
    () => this.userId() !== null && this.userId() === this.auth.user()?.id,
  );

  readonly form = this.fb.nonNullable.group({
    username: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(100),
    ]),
    password: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.minLength(6),
    ]),
    role: this.fb.nonNullable.control<UserRole>(UserRole.USER),
    status: this.fb.nonNullable.control<UserStatus>(UserStatus.ACTIVE),
    firstName: this.fb.nonNullable.control(''),
    lastName: this.fb.nonNullable.control(''),
    email: this.fb.nonNullable.control('', [Validators.email]),
    phone: this.fb.nonNullable.control(''),
    bio: this.fb.nonNullable.control(''),
  });

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.userId.set(id);
      // En modo editar, password es opcional. Removemos el required.
      this.form.controls.password.setValidators([Validators.minLength(6)]);
      this.form.controls.password.updateValueAndValidity();
      this.loadUser(id);
    }
  }

  reload(): void {
    const id = this.userId();
    if (id) this.loadUser(id);
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const value = this.form.getRawValue();
    this.submitting.set(true);

    const id = this.userId();
    if (id) {
      const payload: UpdateUserRequest = {
        username: value.username,
        role: value.role,
        firstName: value.firstName?.trim() || null,
        lastName: value.lastName?.trim() || null,
        email: value.email?.trim() || null,
        phone: value.phone?.trim() || null,
        bio: value.bio?.trim() || null,
      };
      if (!this.isEditingSelf()) {
        payload.status = value.status;
      }
      if (value.password) {
        payload.password = value.password;
      }
      this.usersService
        .update(id, payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (user) => {
            this.submitting.set(false);
            this.notify.success(`Usuario "${user.username}" actualizado.`);
            this.router.navigate(['/app/usuarios']);
          },
          error: () => this.submitting.set(false),
        });
    } else {
      const payload: CreateUserRequest = {
        username: value.username,
        password: value.password,
        role: value.role,
      };
      if (value.firstName?.trim()) payload.firstName = value.firstName.trim();
      if (value.lastName?.trim()) payload.lastName = value.lastName.trim();
      if (value.email?.trim()) payload.email = value.email.trim();
      if (value.phone?.trim()) payload.phone = value.phone.trim();
      if (value.bio?.trim()) payload.bio = value.bio.trim();
      this.usersService
        .create(payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (user) => {
            this.submitting.set(false);
            this.notify.success(`Usuario "${user.username}" creado.`);
            this.router.navigate(['/app/usuarios']);
          },
          error: () => this.submitting.set(false),
        });
    }
  }

  private loadUser(id: string): void {
    this.state.set('loading');
    this.usersService
      .getById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (user) => {
          this.form.patchValue({
            username: user.username,
            role: user.role,
            status: user.status,
            password: '',
            firstName: user.firstName ?? '',
            lastName: user.lastName ?? '',
            email: user.email ?? '',
            phone: user.phone ?? '',
            bio: user.bio ?? '',
          });
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }
}
