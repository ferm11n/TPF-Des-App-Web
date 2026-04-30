import {
  ChangeDetectionStrategy,
  Component,
  computed,
  Input,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserRole } from '../../models';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

const ROLE_TONE: Record<UserRole, string> = {
  [UserRole.ADMIN]: 'admin',
  [UserRole.MANAGER]: 'manager',
  [UserRole.USER]: 'user',
};

@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (showImage()) {
      <img
        class="avatar avatar--img"
        [class]="sizeClass()"
        [src]="avatarUrl"
        [alt]="username || 'Avatar'"
        loading="lazy"
        (error)="onImgError()"
      />
    } @else {
      <span
        class="avatar avatar--initial"
        [class]="sizeClass()"
        [attr.data-tone]="tone()"
        [attr.aria-label]="username || 'Avatar'"
      >
        {{ initial() }}
      </span>
    }
  `,
  styles: [`
    .avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      flex-shrink: 0;
      font-weight: 700;
      letter-spacing: -0.01em;
      user-select: none;
      overflow: hidden;
    }
    .avatar--img {
      object-fit: cover;
      background: var(--bg-surface);
    }
    .avatar--initial {
      color: white;
      background: var(--accent);
    }
    .avatar--initial[data-tone='admin']   { background: #6366f1; }
    .avatar--initial[data-tone='manager'] { background: #0ea5e9; }
    .avatar--initial[data-tone='user']    { background: #10b981; }

    .avatar--sm { width: 24px; height: 24px; font-size: 0.7rem; }
    .avatar--md { width: 32px; height: 32px; font-size: 0.85rem; }
    .avatar--lg { width: 48px; height: 48px; font-size: 1.1rem; }
    .avatar--xl { width: 96px; height: 96px; font-size: 2rem; }
  `],
})
export class AvatarComponent {
  @Input() avatarUrl: string | null | undefined;
  @Input() username = '';
  @Input() role: UserRole | null | undefined = null;
  @Input() size: AvatarSize = 'md';

  readonly fallback = signal(false);

  readonly showImage = computed(() => !!this.avatarUrl && !this.fallback());

  ngOnChanges(): void {
    // si cambia avatarUrl, salir del estado de fallback
    this.fallback.set(false);
  }

  initial(): string {
    return (this.username || '?').charAt(0).toUpperCase();
  }

  tone(): string {
    return this.role ? ROLE_TONE[this.role] ?? 'user' : 'user';
  }

  sizeClass(): string {
    return `avatar--${this.size}`;
  }

  onImgError(): void {
    this.fallback.set(true);
  }
}
