import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';
import { UserRole } from '../../shared/models';

/**
 * Guard parametrizable: usar como
 *   { canActivate: [roleGuard([UserRole.ADMIN])] }
 * o
 *   { canActivate: [roleGuard([UserRole.ADMIN, UserRole.MANAGER])] }
 */
export const roleGuard =
  (allowedRoles: UserRole[]): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const notify = inject(NotificationService);

    if (auth.hasRole(allowedRoles)) {
      return true;
    }

    notify.error('No tenés permisos para acceder a esta sección');
    router.navigate(['/app/dashboard']);
    return false;
  };
