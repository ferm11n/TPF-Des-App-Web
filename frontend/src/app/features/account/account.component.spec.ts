import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog } from '@angular/material/dialog';
import { AccountComponent } from './account.component';
import { AuthService } from '../../core/services/auth.service';
import { AvatarService } from '../../core/services/avatar.service';
import { NotificationService } from '../../core/services/notification.service';
import { AuthUser, UserRole, UserStatus } from '../../shared/models';

describe('AccountComponent — sección Foto de perfil', () => {
  let fixture: ComponentFixture<AccountComponent>;
  let component: AccountComponent;

  const userSignal = signal<AuthUser | null>({
    id: 'user-1',
    username: 'admin',
    role: UserRole.ADMIN,
    status: UserStatus.ACTIVE,
    avatarUrl: null,
  });

  const roleSignal = signal<UserRole | null>(UserRole.ADMIN);

  const auth = {
    user: userSignal,
    role: roleSignal,
    changePassword: jest.fn().mockReturnValue(of({ success: true })),
    updateProfile: jest.fn(),
  };

  const avatars = {
    upload: jest.fn(),
    remove: jest.fn(),
  };

  const notify = {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
  };

  const dialog = {
    open: jest.fn(),
  };

  function fakeFile(opts: {
    name?: string;
    type?: string;
    size?: number;
  } = {}): File {
    const file = new File([new Uint8Array(opts.size ?? 100)], opts.name ?? 'a.png', {
      type: opts.type ?? 'image/png',
    });
    // forzamos size si fue solicitado distinto
    if (opts.size != null) {
      Object.defineProperty(file, 'size', { value: opts.size });
    }
    return file;
  }

  function fireFileChange(file: File | null): HTMLInputElement {
    const input = document.createElement('input');
    input.type = 'file';
    Object.defineProperty(input, 'files', {
      value: file ? [file] : [],
      configurable: true,
    });
    component.onFileSelected({ target: input } as unknown as Event);
    return input;
  }

  // FileReader mock que ejecuta onload sincrónicamente con un dataURL fijo
  beforeAll(() => {
    class FakeFileReader {
      result: string | null = null;
      onload: (() => void) | null = null;
      readAsDataURL(_file: File) {
        this.result = 'data:image/png;base64,xxx';
        queueMicrotask(() => this.onload?.());
      }
    }
    (globalThis as any).FileReader = FakeFileReader;
  });

  beforeEach(async () => {
    avatars.upload.mockReset();
    avatars.remove.mockReset();
    notify.success.mockReset();
    notify.error.mockReset();
    dialog.open.mockReset();
    auth.updateProfile.mockReset();

    userSignal.set({
      id: 'user-1',
      username: 'admin',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      avatarUrl: null,
    });

    await TestBed.configureTestingModule({
      imports: [AccountComponent, NoopAnimationsModule],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: AvatarService, useValue: avatars },
        { provide: NotificationService, useValue: notify },
      ],
    })
      .overrideProvider(MatDialog, { useValue: dialog })
      .compileComponents();

    fixture = TestBed.createComponent(AccountComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('rechaza MIME no soportado y notifica error', () => {
    const input = fireFileChange(fakeFile({ type: 'image/gif' }));
    expect(notify.error).toHaveBeenCalledWith(
      expect.stringMatching(/Formato no soportado/i),
    );
    expect(component.preview()).toBeNull();
    expect(input.value).toBe('');
  });

  it('rechaza archivos > 2 MB y notifica error', () => {
    fireFileChange(fakeFile({ type: 'image/png', size: 2 * 1024 * 1024 + 1 }));
    expect(notify.error).toHaveBeenCalledWith(
      expect.stringMatching(/2 MB/i),
    );
    expect(component.preview()).toBeNull();
  });

  it('archivo válido genera preview con FileReader.readAsDataURL', async () => {
    fireFileChange(fakeFile({ type: 'image/png', size: 1000 }));
    // esperamos al microtask del FakeFileReader
    await Promise.resolve();
    expect(component.preview()).toBe('data:image/png;base64,xxx');
  });

  it('confirmUpload llama a AvatarService.upload con el archivo pendiente y muestra toast en éxito', async () => {
    const file = fakeFile({ type: 'image/png', size: 1000 });
    fireFileChange(file);
    await Promise.resolve();

    avatars.upload.mockReturnValue(of({ avatarUrl: 'https://r2/u/x.webp' }));
    component.confirmUpload();

    expect(avatars.upload).toHaveBeenCalledWith(file);
    expect(notify.success).toHaveBeenCalledWith(
      expect.stringMatching(/Foto de perfil actualizada/i),
    );
    expect(component.preview()).toBeNull();
    expect(component.uploading()).toBe(false);
  });

  it('confirmUpload con error baja el flag de uploading sin tocar el preview', async () => {
    const file = fakeFile({ type: 'image/png', size: 1000 });
    fireFileChange(file);
    await Promise.resolve();

    avatars.upload.mockReturnValue(throwError(() => new Error('boom')));
    component.confirmUpload();

    expect(component.uploading()).toBe(false);
    // El interceptor maneja el toast de error → no debería notificar success
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('confirmRemove abre el dialog y llama a AvatarService.remove cuando el usuario confirma', () => {
    userSignal.set({
      id: 'user-1',
      username: 'admin',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      avatarUrl: 'https://r2/u/x.webp',
    });
    const afterClosed = jest.fn().mockReturnValue(of(true));
    dialog.open.mockReturnValue({ afterClosed });
    avatars.remove.mockReturnValue(of(undefined));

    component.confirmRemove();

    expect(dialog.open).toHaveBeenCalled();
    expect(avatars.remove).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith(
      expect.stringMatching(/eliminada/i),
    );
  });

  it('confirmRemove no llama a remove si el usuario cancela el dialog', () => {
    dialog.open.mockReturnValue({ afterClosed: () => of(false) });
    component.confirmRemove();
    expect(avatars.remove).not.toHaveBeenCalled();
  });

  describe('Datos personales', () => {
    it('saveProfile llama a auth.updateProfile con el payload del form (vacíos como null)', () => {
      auth.updateProfile.mockReturnValue(
        of({
          id: 'user-1',
          username: 'admin',
          firstName: 'Andrea',
          lastName: 'Junes',
          email: 'a@x.com',
          phone: null,
          bio: null,
          status: UserStatus.ACTIVE,
          role: UserRole.ADMIN,
        }),
      );

      component.profileForm.patchValue({
        firstName: 'Andrea',
        lastName: 'Junes',
        email: 'a@x.com',
      });
      component.profileForm.markAsDirty();
      component.saveProfile();

      expect(auth.updateProfile).toHaveBeenCalledWith({
        firstName: 'Andrea',
        lastName: 'Junes',
        email: 'a@x.com',
        phone: null,
        bio: null,
      });
      expect(notify.success).toHaveBeenCalledWith(
        expect.stringMatching(/actualizad/i),
      );
    });

    it('saveProfile NO dispara nada si el form es invalido (email malformado)', () => {
      component.profileForm.patchValue({ email: 'no-es-email' });
      component.saveProfile();
      expect(auth.updateProfile).not.toHaveBeenCalled();
    });

    it('displayName devuelve "FirstName LastName" si están seteados', () => {
      userSignal.set({
        id: 'user-1',
        username: 'admin',
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        avatarUrl: null,
        firstName: 'Andrea',
        lastName: 'Junes',
      });
      // Force effect to re-run con el nuevo valor
      expect(component.displayName()).toBe('Andrea Junes');
    });

    it('displayName cae a username si no hay firstName/lastName', () => {
      userSignal.set({
        id: 'user-1',
        username: 'admin',
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        avatarUrl: null,
      });
      expect(component.displayName()).toBe('admin');
    });
  });
});
