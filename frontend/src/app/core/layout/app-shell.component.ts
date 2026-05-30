import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../services/auth.service';
import { UserRole } from '../../shared/models';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';

interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles?: UserRole[];
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatIconModule,
    MatMenuModule,
    MatButtonModule,
    AvatarComponent,
  ],
  templateUrl: './app-shell.component.html',
  styleUrls: ['./app-shell.component.scss'],
})
export class AppShellComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly user = this.auth.user;
  readonly sidebarOpen = signal<boolean>(false);

  private readonly allItems: NavItem[] = [
    { label: 'Dashboard', path: '/app/dashboard', icon: 'dashboard' },
    { label: 'Clientes', path: '/app/clientes', icon: 'groups' },
    { label: 'Proyectos', path: '/app/proyectos', icon: 'folder_open' },
    {
      label: 'Usuarios',
      path: '/app/usuarios',
      icon: 'shield_person',
      roles: [UserRole.ADMIN],
    },
  ];

  readonly navItems = computed<NavItem[]>(() =>
    this.allItems.filter((item) =>
      !item.roles || item.roles.some((role) => this.auth.hasRole(role)),
    ),
  );

  readonly roleLabel = computed(() => {
    const role = this.auth.role();
    if (role === UserRole.ADMIN) return 'Administrador';
    if (role === UserRole.MANAGER) return 'Manager';
    return 'Usuario';
  });

  /** Nombre completo si tiene firstName+lastName, sino username. */
  readonly displayName = computed(() => {
    const u = this.user();
    if (!u) return '';
    const fn = (u.firstName ?? '').trim();
    const ln = (u.lastName ?? '').trim();
    const full = `${fn} ${ln}`.trim();
    return full || u.username;
  });

  toggleSidebar(): void {
    this.sidebarOpen.update((v) => !v);
  }

  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  goToAccount(): void {
    this.router.navigate(['/app/cuenta']);
  }

  logout(): void {
    this.auth.logout();
  }
}
