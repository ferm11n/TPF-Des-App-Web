import { Component, effect, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { AuthService } from '../../core/services/auth.service';
import { AvatarService } from '../../core/services/avatar.service';
import { NotificationService } from '../../core/services/notification.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { SpinnerComponent } from '../../shared/components/spinner/spinner.component';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog.component';

const ACCEPTED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

@Component({
  selector: 'app-account',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatIconModule,
    MatDialogModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    SpinnerComponent,
    AvatarComponent,
  ],
  template: `
    <app-page-header
      eyebrow="Mi cuenta"
      title="Datos personales y seguridad"
      subtitle="Acá podés revisar tu información y cambiar tu contraseña."
    ></app-page-header>

    <div class="account">
      <section class="card">
        <h2 class="card__title">Mi perfil</h2>
        <div class="profile">
          <app-avatar
            class="profile__avatar"
            size="xl"
            [avatarUrl]="user()?.avatarUrl"
            [username]="user()?.username ?? ''"
            [role]="user()?.role ?? null"
          ></app-avatar>
          <div class="profile__data">
            <p class="profile__name">{{ displayName() }}</p>
            @if (displayName() !== (user()?.username ?? '')) {
              <p class="profile__handle">{{ '@' + (user()?.username ?? '') }}</p>
            }
            <p class="profile__role">{{ roleLabel() }}</p>
            <app-status-badge [status]="user()?.status ?? 'Activo'"></app-status-badge>
          </div>
        </div>
      </section>

      <section class="card">
        <h2 class="card__title">Datos personales</h2>
        <p class="card__hint">
          Estos datos los usás vos y los ven el resto de los usuarios cuando aparecés en historiales, listados, etc.
        </p>
        <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="form">
          <div class="form__grid">
            <div class="form__row">
              <label for="firstName">Nombre</label>
              <input
                id="firstName"
                type="text"
                formControlName="firstName"
                class="input"
                maxlength="50"
                autocomplete="given-name"
              />
            </div>
            <div class="form__row">
              <label for="lastName">Apellido</label>
              <input
                id="lastName"
                type="text"
                formControlName="lastName"
                class="input"
                maxlength="50"
                autocomplete="family-name"
              />
            </div>
          </div>

          <div class="form__row">
            <label for="email">Email</label>
            <input
              id="email"
              type="email"
              formControlName="email"
              class="input"
              maxlength="255"
              autocomplete="email"
              placeholder="tu@email.com"
            />
            @if (profileForm.controls.email.touched && profileForm.controls.email.errors?.['email']) {
              <p class="form__error">Ingresá un email válido.</p>
            }
          </div>

          <div class="form__row">
            <label for="phone">Teléfono</label>
            <input
              id="phone"
              type="tel"
              formControlName="phone"
              class="input"
              maxlength="30"
              autocomplete="tel"
              placeholder="+54 9 11 ..."
            />
          </div>

          <div class="form__row">
            <label for="bio">Bio / cargo</label>
            <textarea
              id="bio"
              formControlName="bio"
              class="input input--textarea"
              maxlength="200"
              rows="2"
              placeholder="Project Manager, Dev Senior, etc."
            ></textarea>
          </div>

          <div class="form__actions">
            <button
              type="submit"
              class="btn btn--primary"
              [disabled]="profileSaving() || profileForm.pristine || profileForm.invalid"
            >
              @if (profileSaving()) {
                <app-spinner [size]="16"></app-spinner>
                <span>Guardando...</span>
              } @else {
                <span>Guardar datos</span>
              }
            </button>
          </div>
        </form>
      </section>

      <section class="card">
        <h2 class="card__title">Foto de perfil</h2>
        <p class="card__hint">
          Subí una imagen JPEG, PNG o WebP de hasta 2 MB. Se recortará a 256×256.
        </p>

        @if (preview()) {
          <div class="avatar-preview">
            <img [src]="preview()" alt="Vista previa" class="avatar-preview__img" />
            <div class="avatar-preview__actions">
              <button
                type="button"
                class="btn btn--primary"
                (click)="confirmUpload()"
                [disabled]="uploading()"
              >
                @if (uploading()) {
                  <app-spinner [size]="16"></app-spinner>
                  <span>Subiendo...</span>
                } @else {
                  <span>Confirmar</span>
                }
              </button>
              <button
                type="button"
                class="btn btn--ghost"
                (click)="cancelPreview()"
                [disabled]="uploading()"
              >
                Cancelar
              </button>
            </div>
          </div>
        } @else {
          <div class="avatar-actions">
            <button type="button" class="btn btn--primary" (click)="filePicker.click()">
              <mat-icon>photo_camera</mat-icon>
              <span>{{ user()?.avatarUrl ? 'Cambiar foto' : 'Subir foto' }}</span>
            </button>
            @if (user()?.avatarUrl) {
              <button type="button" class="btn btn--ghost btn--danger" (click)="confirmRemove()">
                Quitar foto
              </button>
            }
          </div>
        }

        <input
          #filePicker
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          (change)="onFileSelected($event)"
        />
      </section>

      <section class="card">
        <h2 class="card__title">Cambiar contraseña</h2>
        <form [formGroup]="form" (ngSubmit)="submit()" class="form">
          <div class="form__row">
            <label for="current">Contraseña actual</label>
            <input
              id="current"
              type="password"
              formControlName="currentPassword"
              autocomplete="current-password"
              class="input"
            />
            @if (form.controls.currentPassword.touched && form.controls.currentPassword.errors) {
              <p class="form__error">La contraseña actual es obligatoria (mínimo 6 caracteres).</p>
            }
          </div>

          <div class="form__row">
            <label for="new">Nueva contraseña</label>
            <input
              id="new"
              type="password"
              formControlName="newPassword"
              autocomplete="new-password"
              class="input"
            />
            @if (form.controls.newPassword.touched && form.controls.newPassword.errors) {
              <p class="form__error">La nueva contraseña debe tener al menos 6 caracteres.</p>
            }
          </div>

          <div class="form__row">
            <label for="confirm">Confirmar nueva contraseña</label>
            <input
              id="confirm"
              type="password"
              formControlName="confirmPassword"
              autocomplete="new-password"
              class="input"
            />
            @if (form.controls.confirmPassword.touched && form.errors?.['mismatch']) {
              <p class="form__error">Las contraseñas no coinciden.</p>
            }
          </div>

          <div class="form__actions">
            <button
              type="submit"
              class="btn btn--primary"
              [disabled]="loading()"
            >
              @if (loading()) {
                <app-spinner [size]="16"></app-spinner>
                <span>Guardando...</span>
              } @else {
                <span>Guardar cambios</span>
              }
            </button>
          </div>
        </form>
      </section>
    </div>
  `,
  styles: [`
    .account {
      display: grid;
      gap: 1.5rem;
      max-width: 720px;
    }

    .card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      padding: 1.75rem;

      &__title {
        font-size: 1rem;
        font-weight: 600;
        color: var(--text);
        margin: 0 0 1.25rem;
        letter-spacing: -0.01em;
      }
      &__hint {
        font-size: 0.85rem;
        color: var(--text-muted);
        margin: -0.6rem 0 1rem;
      }
    }

    .profile {
      display: flex;
      align-items: center;
      gap: 1.25rem;

      &__avatar { flex-shrink: 0; }
      &__data {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
      }
      &__name {
        font-size: 1.1rem;
        font-weight: 600;
        color: var(--text);
        margin: 0;
      }
      &__handle {
        color: var(--text-muted);
        font-size: 0.85rem;
        margin: 0;
      }
      &__role {
        color: var(--text-muted);
        font-size: 0.92rem;
        margin: 0;
      }
    }

    .avatar-actions {
      display: flex;
      gap: 0.6rem;
      flex-wrap: wrap;
    }

    .avatar-preview {
      display: flex;
      align-items: center;
      gap: 1.5rem;
      flex-wrap: wrap;

      &__img {
        width: 96px;
        height: 96px;
        object-fit: cover;
        border-radius: 50%;
        border: 2px solid var(--accent);
      }
      &__actions {
        display: flex;
        gap: 0.6rem;
      }
    }

    .form {
      display: flex;
      flex-direction: column;
      gap: 1rem;

      &__grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;

        @media (max-width: 640px) {
          grid-template-columns: 1fr;
        }
      }

      &__row {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;

        label {
          font-size: 0.85rem;
          font-weight: 500;
          color: var(--text-muted);
        }
      }
      &__error {
        color: var(--danger);
        font-size: 0.82rem;
        margin: 0.1rem 0 0;
      }
      &__actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.6rem;
        margin-top: 0.5rem;
      }
    }

    .input {
      width: 100%;
      padding: 0.75rem 0.95rem;
      background: var(--bg-base);
      border: 1px solid var(--border-strong);
      border-radius: var(--radius-md);
      color: var(--text);
      font-size: 0.95rem;
      font-family: inherit;

      &:focus {
        outline: none;
        border-color: var(--accent);
        box-shadow: 0 0 0 3px var(--accent-soft);
      }

      &--textarea { resize: vertical; min-height: 60px; }
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.7rem 1.2rem;
      border-radius: var(--radius-md);
      font-weight: 600;
      font-size: 0.92rem;
      cursor: pointer;
      transition: background 0.2s var(--ease);
      border: 1px solid transparent;

      &--primary {
        background: var(--accent);
        color: white;
        border-color: rgba(255,255,255,0.06);
        box-shadow: var(--btn-primary-shadow);

        &:hover:not(:disabled) {
          background: var(--accent-hover);
          box-shadow: var(--btn-primary-shadow-hover);
        }
        &:disabled { opacity: 0.55; cursor: not-allowed; }
      }
      &--ghost {
        background: transparent;
        color: var(--text);
        border-color: var(--border-strong);
        &:hover:not(:disabled) { background: var(--bg-base); }
        &:disabled { opacity: 0.55; cursor: not-allowed; }
      }
      &--danger {
        color: var(--danger);
        border-color: var(--border-strong);
        &:hover:not(:disabled) {
          color: white;
          background: var(--danger);
          border-color: var(--danger);
        }
      }
    }
  `],
})
export class AccountComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly avatars = inject(AvatarService);
  private readonly notify = inject(NotificationService);
  private readonly dialog = inject(MatDialog);

  @ViewChild('filePicker') filePickerRef?: ElementRef<HTMLInputElement>;

  readonly user = this.auth.user;
  readonly loading = signal(false);
  readonly uploading = signal(false);
  readonly preview = signal<string | null>(null);
  readonly profileSaving = signal(false);
  private pendingFile: File | null = null;

  readonly form = this.fb.group(
    {
      currentPassword: ['', [Validators.required, Validators.minLength(6)]],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required, Validators.minLength(6)]],
    },
    {
      validators: (group) => {
        const n = group.get('newPassword')?.value;
        const c = group.get('confirmPassword')?.value;
        return n && c && n !== c ? { mismatch: true } : null;
      },
    },
  );

  readonly profileForm = this.fb.group({
    firstName: [''],
    lastName: [''],
    email: ['', [Validators.email]],
    phone: [''],
    bio: [''],
  });

  constructor() {
    // Cuando carga (o cambia) el user actual del signal, prellenar el form.
    effect(() => {
      const u = this.user();
      if (!u) return;
      this.profileForm.reset(
        {
          firstName: u.firstName ?? '',
          lastName: u.lastName ?? '',
          email: u.email ?? '',
          phone: u.phone ?? '',
          bio: u.bio ?? '',
        },
        { emitEvent: false },
      );
    });
  }

  roleLabel(): string {
    const role = this.auth.role();
    if (role === 'admin') return 'Administrador';
    if (role === 'manager') return 'Manager';
    return 'Usuario';
  }

  /** Nombre completo si tiene firstName+lastName, sino username. */
  displayName(): string {
    const u = this.user();
    if (!u) return '';
    const fn = (u.firstName ?? '').trim();
    const ln = (u.lastName ?? '').trim();
    const full = `${fn} ${ln}`.trim();
    return full || u.username;
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    const raw = this.profileForm.getRawValue();
    // Convertir strings vacíos a null para que el backend los limpie correctamente.
    const payload = {
      firstName: raw.firstName?.trim() || null,
      lastName: raw.lastName?.trim() || null,
      email: raw.email?.trim() || null,
      phone: raw.phone?.trim() || null,
      bio: raw.bio?.trim() || null,
    };
    this.profileSaving.set(true);
    this.auth.updateProfile(payload).subscribe({
      next: () => {
        this.profileSaving.set(false);
        this.profileForm.markAsPristine();
        this.notify.success('Datos actualizados.');
      },
      error: () => {
        this.profileSaving.set(false);
        // El error interceptor ya muestra toast detallado.
      },
    });
  }

  // ============ Avatar ============

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!ACCEPTED_MIME.includes(file.type)) {
      this.notify.error('Formato no soportado. Subí JPEG, PNG o WebP.');
      input.value = '';
      return;
    }
    if (file.size > MAX_BYTES) {
      this.notify.error('La imagen supera los 2 MB.');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      this.preview.set(reader.result as string);
      this.pendingFile = file;
    };
    reader.readAsDataURL(file);

    // limpiamos el value para que volver a elegir el mismo archivo dispare el change
    input.value = '';
  }

  confirmUpload(): void {
    const file = this.pendingFile;
    if (!file) return;
    this.uploading.set(true);
    this.avatars.upload(file).subscribe({
      next: () => {
        this.uploading.set(false);
        this.cancelPreview();
        this.notify.success('Foto de perfil actualizada.');
      },
      error: () => {
        this.uploading.set(false);
        // El interceptor de errores ya muestra toast detallado
      },
    });
  }

  cancelPreview(): void {
    this.preview.set(null);
    this.pendingFile = null;
  }

  confirmRemove(): void {
    const data: ConfirmDialogData = {
      title: '¿Quitar foto de perfil?',
      message: 'Tu foto será reemplazada por las iniciales coloreadas.',
      confirmLabel: 'Quitar',
      destructive: true,
    };
    this.dialog
      .open(ConfirmDialogComponent, { data })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) this.removeAvatar();
      });
  }

  private removeAvatar(): void {
    this.avatars.remove().subscribe({
      next: () => this.notify.success('Foto de perfil eliminada.'),
      error: () => {},
    });
  }

  // ============ Password ============

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const { currentPassword, newPassword } = this.form.getRawValue();
    if (!currentPassword || !newPassword) return;

    this.loading.set(true);
    this.auth.changePassword({ currentPassword, newPassword }).subscribe({
      next: () => {
        this.loading.set(false);
        this.notify.success('Contraseña actualizada correctamente.');
        this.form.reset();
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }
}
