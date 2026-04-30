import { Component, forwardRef, inject } from '@angular/core';
import {
  ControlValueAccessor,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  Validators,
  AbstractControl,
  ValidationErrors,
  Validator,
} from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { ClientContact, ContactType } from '../../../shared/models';

interface ContactRow {
  type: FormControl<ContactType>;
  value: FormControl<string>;
}

@Component({
  selector: 'app-contact-list-input',
  standalone: true,
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    <div class="contacts">
      <div class="contacts__header">
        <h4 class="contacts__title">Contactos</h4>
        <p class="contacts__hint">Sumá teléfonos y correos para mantener una comunicación centralizada.</p>
      </div>

      <div class="contacts__rows" [formGroup]="form">
        <div formArrayName="rows">
          @for (row of rows.controls; track row; let i = $index) {
            <div class="row" [formGroupName]="i">
              <select formControlName="type" class="row__type" aria-label="Tipo de contacto">
                <option [value]="'phone'">Teléfono</option>
                <option [value]="'email'">Email</option>
              </select>

              <input
                type="text"
                formControlName="value"
                class="row__value"
                [placeholder]="row.value.type === 'email' ? 'persona@empresa.com' : '+54 11 1234 5678'"
                [attr.aria-invalid]="row.invalid && row.touched ? 'true' : null"
              />

              <button
                type="button"
                class="row__remove"
                aria-label="Quitar contacto"
                (click)="remove(i)"
              >
                <mat-icon>close</mat-icon>
              </button>
            </div>

            @if (row.controls.value.touched && row.controls.value.errors) {
              <p class="row__error">
                @if (row.controls.value.errors['required']) { El valor es obligatorio. }
                @else if (row.controls.value.errors['email']) { El formato del email no es válido. }
                @else if (row.controls.value.errors['minlength']) { Mínimo 3 caracteres. }
              </p>
            }
          }
        </div>
      </div>

      <button type="button" class="contacts__add" (click)="add()">
        <mat-icon>add</mat-icon>
        Agregar contacto
      </button>
    </div>
  `,
  styles: [`
    .contacts {
      display: flex;
      flex-direction: column;
      gap: 0.85rem;

      &__header {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      &__title {
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--text);
        margin: 0;
      }
      &__hint {
        font-size: 0.85rem;
        color: var(--text-muted);
        margin: 0;
      }

      &__rows {
        display: flex;
        flex-direction: column;
      }

      &__add {
        align-self: flex-start;
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.55rem 0.95rem;
        background: transparent;
        border: 1px dashed var(--border-strong);
        border-radius: var(--radius-md);
        color: var(--accent-hover);
        font-weight: 600;
        font-size: 0.88rem;
        cursor: pointer;
        transition: all 0.2s var(--ease);

        &:hover {
          background: var(--accent-soft);
          border-color: var(--accent);
        }

        mat-icon {
          font-size: 18px;
          width: 18px;
          height: 18px;
        }
      }
    }

    .row {
      display: grid;
      grid-template-columns: 130px 1fr 40px;
      gap: 0.55rem;
      margin-bottom: 0.4rem;

      @media (max-width: 540px) {
        grid-template-columns: 1fr 1fr;
        grid-template-areas: 'type remove' 'value value';

        &__type { grid-area: type; }
        &__remove { grid-area: remove; }
        &__value { grid-area: value; }
      }

      &__type, &__value {
        padding: 0.65rem 0.85rem;
        background: var(--bg-base);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-md);
        color: var(--text);
        font-size: 0.92rem;
        font-family: inherit;
        min-width: 0;

        &:focus {
          outline: none;
          border-color: var(--accent);
          box-shadow: 0 0 0 3px var(--accent-soft);
        }

        &[aria-invalid='true'] {
          border-color: var(--danger);
        }
      }

      &__remove {
        background: transparent;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-md);
        color: var(--text-muted);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: all 0.15s var(--ease);

        &:hover {
          color: var(--danger);
          border-color: rgba(239, 68, 68, 0.4);
        }

        mat-icon {
          font-size: 18px;
          width: 18px;
          height: 18px;
        }
      }

      &__error {
        color: var(--danger);
        font-size: 0.82rem;
        margin: -0.15rem 0 0.35rem;
        grid-column: 1 / -1;
      }
    }
  `],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ContactListInputComponent),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => ContactListInputComponent),
      multi: true,
    },
  ],
})
export class ContactListInputComponent
  implements ControlValueAccessor, Validator
{
  private readonly fb = inject(FormBuilder);
  private readonly destroy$ = new Subject<void>();

  readonly form = this.fb.group({
    rows: this.fb.array<FormGroup<ContactRow>>([]),
  });

  get rows(): FormArray<FormGroup<ContactRow>> {
    return this.form.controls.rows;
  }

  private onChange: (value: ClientContact[]) => void = () => {};
  private onTouched: () => void = () => {};

  ngOnInit(): void {
    this.form.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.onChange(this.toContacts());
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ============ ControlValueAccessor ============

  writeValue(value: ClientContact[] | null): void {
    this.rows.clear({ emitEvent: false });
    (value ?? []).forEach((c) => this.appendRow(c.type, c.value, false));
  }

  registerOnChange(fn: (value: ClientContact[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    isDisabled ? this.form.disable() : this.form.enable();
  }

  // ============ Validator ============

  validate(_control: AbstractControl): ValidationErrors | null {
    if (this.rows.invalid) return { contactRows: true };
    return null;
  }

  // ============ Public API ============

  add(): void {
    this.appendRow(ContactType.EMAIL, '', true);
    this.onTouched();
  }

  remove(index: number): void {
    this.rows.removeAt(index);
    this.onTouched();
  }

  // ============ Internals ============

  private appendRow(
    type: ContactType,
    value: string,
    emitEvent: boolean,
  ): void {
    const group = this.fb.nonNullable.group<ContactRow>({
      type: this.fb.nonNullable.control(type, [Validators.required]),
      value: this.fb.nonNullable.control(value, [
        Validators.required,
        Validators.minLength(3),
      ]),
    });

    // validador dinámico: si el tipo es email, validar formato
    group.controls.type.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((newType) => {
        const valueControl = group.controls.value;
        if (newType === ContactType.EMAIL) {
          valueControl.setValidators([
            Validators.required,
            Validators.email,
          ]);
        } else {
          valueControl.setValidators([
            Validators.required,
            Validators.minLength(3),
          ]);
        }
        valueControl.updateValueAndValidity();
      });

    // aplicar el validador inicial si arranca como email
    if (type === ContactType.EMAIL) {
      group.controls.value.setValidators([
        Validators.required,
        Validators.email,
      ]);
      group.controls.value.updateValueAndValidity({ emitEvent: false });
    }

    this.rows.push(group, { emitEvent });
  }

  private toContacts(): ClientContact[] {
    return this.rows.controls.map((g) => ({
      type: g.controls.type.value,
      value: g.controls.value.value.trim(),
    }));
  }
}
