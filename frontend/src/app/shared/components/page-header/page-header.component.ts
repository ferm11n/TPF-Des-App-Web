import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [],
  template: `
    <header class="page-header">
      <div class="page-header__main">
        @if (eyebrow) { <p class="page-header__eyebrow">{{ eyebrow }}</p> }
        <h1 class="page-header__title">{{ title }}</h1>
        @if (subtitle) { <p class="page-header__subtitle">{{ subtitle }}</p> }
      </div>
      <div class="page-header__actions">
        <ng-content></ng-content>
      </div>
    </header>
  `,
  styles: [`
    .page-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1.5rem;
      flex-wrap: wrap;
      padding-bottom: 1.5rem;
      margin-bottom: 1.5rem;
      border-bottom: 1px solid var(--border);

      &__main { min-width: 0; }
      &__eyebrow {
        display: inline-block;
        font-size: 0.78rem;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--accent-hover);
        margin: 0 0 0.5rem;
      }
      &__title {
        font-size: 1.6rem;
        font-weight: 700;
        letter-spacing: -0.015em;
        color: var(--text);
        margin: 0;
      }
      &__subtitle {
        margin: 0.4rem 0 0;
        color: var(--text-muted);
        font-size: 0.95rem;
        max-width: 720px;
      }
      &__actions {
        display: inline-flex;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
    }
  `],
})
export class PageHeaderComponent {
  @Input({ required: true }) title!: string;
  @Input() subtitle?: string;
  @Input() eyebrow?: string;
}
