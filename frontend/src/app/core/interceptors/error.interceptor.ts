import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

/**
 * Mapea errores HTTP a notificaciones legibles y, donde corresponda,
 * dispara efectos secundarios (logout en 401).
 *
 * Los componentes pueden seguir suscribiéndose al error para reaccionar
 * (mostrar inline en formularios, etc.) — este interceptor sólo agrega
 * la notificación global, no traga el error.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const notify = inject(NotificationService);

  // Las requests de autenticación tienen su propio manejo en el componente
  const isLoginRequest = req.url.endsWith('/auth/login');

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const message = extractMessage(error);

      switch (error.status) {
        case 0:
          notify.error('No se pudo conectar con el servidor. Probá de nuevo en unos segundos.');
          break;
        case 401:
          if (!isLoginRequest) {
            notify.warning('Tu sesión expiró. Iniciá sesión de nuevo.');
            auth.logout();
          }
          break;
        case 403:
          notify.error(message ?? 'No tenés permisos para esta acción.');
          break;
        case 404:
          // Los listados pueden manejar 404 a su modo; sólo notificamos cuando hay mensaje del backend.
          if (message) notify.warning(message);
          break;
        case 409:
          notify.warning(message ?? 'La operación no se puede completar por una regla de negocio.');
          break;
        case 422:
        case 400:
          if (!isLoginRequest && message) notify.error(message);
          break;
        case 429:
          notify.warning('Demasiadas solicitudes. Esperá un momento e intentá de nuevo.');
          break;
        case 500:
        case 502:
        case 503:
        case 504:
          notify.error('Error del servidor. Si persiste, contactá al soporte.');
          break;
      }

      return throwError(() => error);
    }),
  );
};

function extractMessage(error: HttpErrorResponse): string | null {
  const body = error.error;
  if (!body) return null;

  if (typeof body === 'string') return body;

  if (typeof body.message === 'string') return body.message;
  if (Array.isArray(body.message) && body.message.length) return body.message[0];

  return null;
}
