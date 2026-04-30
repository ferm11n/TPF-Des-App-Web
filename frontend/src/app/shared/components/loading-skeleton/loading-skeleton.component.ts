import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-loading-skeleton',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="skel" [class.skel--block]="block" [style.height.px]="height" [style.width]="width"></div>
  `,
  styles: [`
    .skel {
      display: inline-block;
      background: linear-gradient(90deg,
        rgba(148, 163, 184, 0.08) 0%,
        rgba(148, 163, 184, 0.16) 50%,
        rgba(148, 163, 184, 0.08) 100%);
      background-size: 200% 100%;
      animation: skel 1.4s ease-in-out infinite;
      border-radius: var(--radius-sm);
      height: 1em;
      width: 100%;
    }
    .skel--block { display: block; }

    @keyframes skel {
      0%   { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
  `],
})
export class LoadingSkeletonComponent {
  @Input() height = 16;
  @Input() width: string = '100%';
  @Input() block = true;
}
