import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AvatarComponent } from './avatar.component';
import { UserRole } from '../../models';

describe('AvatarComponent', () => {
  let fixture: ComponentFixture<AvatarComponent>;
  let component: AvatarComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AvatarComponent] });
    fixture = TestBed.createComponent(AvatarComponent);
    component = fixture.componentInstance;
  });

  function setInputs(inputs: Partial<AvatarComponent>): void {
    Object.assign(component, inputs);
    component.ngOnChanges();
    fixture.detectChanges();
  }

  it('renderiza <img> cuando viene avatarUrl', () => {
    setInputs({
      avatarUrl: 'https://r2/u/x.webp',
      username: 'admin',
      role: UserRole.ADMIN,
    });
    const img = fixture.nativeElement.querySelector('img');
    expect(img).toBeTruthy();
    expect(img.getAttribute('src')).toBe('https://r2/u/x.webp');
    expect(img.getAttribute('alt')).toBe('admin');
    expect(img.getAttribute('loading')).toBe('lazy');
  });

  it('renderiza inicial coloreada por rol cuando NO hay avatarUrl', () => {
    setInputs({
      avatarUrl: null,
      username: 'manuel',
      role: UserRole.MANAGER,
    });
    const span: HTMLElement = fixture.nativeElement.querySelector('span.avatar--initial');
    expect(span).toBeTruthy();
    expect(span.textContent?.trim()).toBe('M');
    expect(span.getAttribute('data-tone')).toBe('manager');
  });

  it('switchea al fallback de inicial cuando dispara (error) en la <img>', () => {
    setInputs({
      avatarUrl: 'https://broken/x.webp',
      username: 'guille',
      role: UserRole.USER,
    });
    expect(fixture.nativeElement.querySelector('img')).toBeTruthy();

    const img: HTMLImageElement = fixture.nativeElement.querySelector('img');
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    const span: HTMLElement = fixture.nativeElement.querySelector('span.avatar--initial');
    expect(span.textContent?.trim()).toBe('G');
    expect(span.getAttribute('data-tone')).toBe('user');
  });

  it('aplica la clase de tamaño correspondiente al input size', () => {
    setInputs({ avatarUrl: null, username: 'a', size: 'xl' });
    const span: HTMLElement = fixture.nativeElement.querySelector('span.avatar');
    expect(span.classList.contains('avatar--xl')).toBe(true);
  });

  it('cuando no hay role usa tone "user" por defecto', () => {
    setInputs({ avatarUrl: null, username: 'cliente', role: null });
    const span: HTMLElement = fixture.nativeElement.querySelector('span.avatar--initial');
    expect(span.getAttribute('data-tone')).toBe('user');
  });

  it('al cambiar avatarUrl resetea el fallback (vuelve a intentar mostrar la imagen)', () => {
    setInputs({ avatarUrl: 'https://broken/x.webp', username: 'g' });
    fixture.nativeElement.querySelector('img').dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();

    // Cambia la URL — el componente debería volver a mostrar la <img>
    setInputs({ avatarUrl: 'https://otro/y.webp', username: 'g' });
    expect(fixture.nativeElement.querySelector('img')).toBeTruthy();
  });
});
