import { Component, Input } from '@angular/core';

/**
 * Spinner SVG inline con tamaño y color configurables.
 * Usado dentro de botones en estado "Guardando..." y en otras
 * cargas locales que no justifican un skeleton.
 */
@Component({
  selector: 'app-spinner',
  standalone: true,
  template: `
    <svg
      class="spin"
      [attr.width]="size"
      [attr.height]="size"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      [attr.aria-label]="label"
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        stroke-opacity="0.25"
        stroke-width="3"
      />
      <path
        d="M22 12a10 10 0 0 1-10 10"
        stroke="currentColor"
        stroke-width="3"
        stroke-linecap="round"
      />
    </svg>
  `,
  styles: [`
    .spin {
      display: inline-block;
      animation: spinner-rot 0.7s linear infinite;
    }
    @keyframes spinner-rot {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      .spin { animation-duration: 1.6s; }
    }
  `],
})
export class SpinnerComponent {
  @Input() size = 16;
  @Input() label = 'Cargando';
}
