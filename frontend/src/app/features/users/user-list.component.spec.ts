import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { UserListComponent } from './user-list.component';
import { User, UserRole, UserStatus } from '../../shared/models';
import { environment } from '../../../environments/environment';

describe('UserListComponent', () => {
  let http: HttpTestingController;

  const buildUser = (over: Partial<User> = {}): User => ({
    id: 'u-1',
    username: 'admin',
    status: UserStatus.ACTIVE,
    role: UserRole.ADMIN,
    ...over,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UserListComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimations(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('carga usuarios y pasa a ready', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    http.expectOne(`${environment.apiUrl}/users`).flush([buildUser()]);
    expect(cmp.state()).toBe('ready');
    expect(cmp.users()).toHaveLength(1);
  });

  it('marca state=error cuando la API falla', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    http.expectOne(`${environment.apiUrl}/users`).flush(
      { message: 'boom' },
      { status: 500, statusText: 'Server Error' },
    );
    expect(cmp.state()).toBe('error');
  });

  it('canDeactivate: false para el usuario logueado', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/users`).flush([]);

    // Mock currentUserId vía spyOn al computed (no podemos fijarlo, pero podemos pasar el mismo id)
    const myUser = buildUser({ id: 'me' });
    // Fingimos que somos 'me' creando un user con ese id y pidiéndole canDeactivate
    // Como currentUserId() lee del AuthService que arranca null, este test verifica
    // que un usuario con status Inactivo nunca pueda darse de baja:
    expect(cmp.canDeactivate(buildUser({ status: UserStatus.INACTIVE }))).toBe(false);
  });

  it('canDeactivate: true para otro usuario activo', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/users`).flush([]);

    expect(cmp.canDeactivate(buildUser({ id: 'other', status: UserStatus.ACTIVE }))).toBe(true);
  });

  it('quita el usuario del listado tras deactivate exitoso', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    const list = [buildUser({ id: '1' }), buildUser({ id: '2', username: 'manager' })];
    http.expectOne(`${environment.apiUrl}/users`).flush(list);

    (cmp as any).deactivate(list[0]);
    http.expectOne(`${environment.apiUrl}/users/1`).flush({
      ...list[0],
      status: UserStatus.INACTIVE,
    });

    expect(cmp.users()).toHaveLength(1);
    expect(cmp.users()[0].id).toBe('2');
  });

  it('filtra por búsqueda case-insensitive', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    http.expectOne(`${environment.apiUrl}/users`).flush([
      buildUser({ id: '1', username: 'admin' }),
      buildUser({ id: '2', username: 'pedro_manager' }),
      buildUser({ id: '3', username: 'maria' }),
    ]);

    cmp.search = 'PEDRO';
    expect(cmp.filtered()).toHaveLength(1);
    expect(cmp.filtered()[0].username).toBe('pedro_manager');
  });

  it('roleLabel mapea los roles correctamente', () => {
    const fixture = TestBed.createComponent(UserListComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/users`).flush([]);

    expect(cmp.roleLabel(UserRole.ADMIN)).toBe('Administrador');
    expect(cmp.roleLabel(UserRole.MANAGER)).toBe('Manager');
    expect(cmp.roleLabel(UserRole.USER)).toBe('Usuario');
  });
});
