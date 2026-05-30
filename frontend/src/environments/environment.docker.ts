/**
 * Build target para el container nginx del docker-compose.
 * El nginx proxy hace `/api/*` → `backend:3000/*`, así que la app
 * usa rutas relativas y NO depende de un dominio específico.
 */
export const environment = {
  production: true,
  apiUrl: '/api',
};
