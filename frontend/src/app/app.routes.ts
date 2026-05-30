import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { UserRole } from './shared/models';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/landing/landing.component').then((m) => m.LandingComponent),
    title: 'Atlas — Gestión de proyectos',
  },
  {
    path: 'auth/login',
    loadComponent: () =>
      import('./auth/login/login.component').then((m) => m.LoginComponent),
    title: 'Atlas — Iniciar sesión',
  },
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./core/layout/app-shell.component').then((m) => m.AppShellComponent),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
        title: 'Atlas — Dashboard',
      },
      {
        path: 'clientes',
        loadComponent: () =>
          import('./features/clients/client-list.component').then((m) => m.ClientListComponent),
        title: 'Atlas — Clientes',
      },
      {
        path: 'clientes/nuevo',
        loadComponent: () =>
          import('./features/clients/client-form.component').then((m) => m.ClientFormComponent),
        title: 'Atlas — Nuevo cliente',
      },
      {
        path: 'clientes/:id',
        loadComponent: () =>
          import('./features/clients/client-detail.component').then((m) => m.ClientDetailComponent),
        title: 'Atlas — Detalle de cliente',
      },
      {
        path: 'clientes/:id/editar',
        loadComponent: () =>
          import('./features/clients/client-form.component').then((m) => m.ClientFormComponent),
        title: 'Atlas — Editar cliente',
      },
      {
        path: 'proyectos',
        loadComponent: () =>
          import('./features/projects/project-list.component').then((m) => m.ProjectListComponent),
        title: 'Atlas — Proyectos',
      },
      {
        path: 'proyectos/nuevo',
        loadComponent: () =>
          import('./features/projects/project-form.component').then((m) => m.ProjectFormComponent),
        title: 'Atlas — Nuevo proyecto',
      },
      {
        path: 'proyectos/:id',
        loadComponent: () =>
          import('./features/projects/project-detail.component').then((m) => m.ProjectDetailComponent),
        title: 'Atlas — Detalle de proyecto',
      },
      {
        path: 'proyectos/:id/editar',
        loadComponent: () =>
          import('./features/projects/project-form.component').then((m) => m.ProjectFormComponent),
        title: 'Atlas — Editar proyecto',
      },
      {
        path: 'usuarios',
        canActivate: [roleGuard([UserRole.ADMIN])],
        loadComponent: () =>
          import('./features/users/user-list.component').then((m) => m.UserListComponent),
        title: 'Atlas — Usuarios',
      },
      {
        path: 'usuarios/nuevo',
        canActivate: [roleGuard([UserRole.ADMIN])],
        loadComponent: () =>
          import('./features/users/user-form.component').then((m) => m.UserFormComponent),
        title: 'Atlas — Nuevo usuario',
      },
      {
        path: 'usuarios/:id/editar',
        canActivate: [roleGuard([UserRole.ADMIN])],
        loadComponent: () =>
          import('./features/users/user-form.component').then((m) => m.UserFormComponent),
        title: 'Atlas — Editar usuario',
      },
      {
        path: 'cuenta',
        loadComponent: () =>
          import('./features/account/account.component').then((m) => m.AccountComponent),
        title: 'Atlas — Mi cuenta',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
