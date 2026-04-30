# Backlog

Pendientes funcionales y técnicos que quedan fuera del alcance actual pero deben tomarse en próximos ciclos.

## Funcionalidad

- [ ] **Exportación a CSV con streams** (lineamiento original)
  - Endpoint `GET /clients/export`, `GET /projects/export`, `GET /tasks/export`
  - Implementar con Node.js `Readable` + `csv-stringify` para no cargar todo en memoria
  - Frontend: botón "Exportar CSV" en listados, descarga con `Blob` + `URL.createObjectURL`
  - Restringir por rol (admin/manager)

- [ ] **Paginación de listados**
  - Backend: query params `?page=1&limit=20`, response con `{ data, total, page, limit }`
  - Frontend: `MatPaginator` en tablas
  - Aplicar a `/clients`, `/projects`, `/tasks`, `/users`

- [ ] **Búsqueda server-side**
  - Query param `?search=...` con `ILIKE` en PostgreSQL
  - Frontend: input con debounce (300ms)
  - Aplicar a entidades con muchos registros

- [ ] **Endpoint `/auth/me`**
  - Devuelve el usuario autenticado completo (refresca datos sin re-loguear)
  - Útil para sincronizar el estado del frontend cuando el rol cambia

- [ ] **Refresh tokens**
  - JWT actual expira en 24h sin renovación silenciosa
  - Implementar refresh token flow con cookie httpOnly

- [ ] **Audit log**
  - Tabla `audit_log` con `actor`, `entity`, `entity_id`, `action`, `before`, `after`, `timestamp`
  - Interceptor o subscriber de TypeORM que registre cambios en clientes/proyectos/tareas/usuarios

- [ ] **Histórico de bajas**
  - Endpoint `GET /clients?includeDeleted=true` (admin only) para ver registros dados de baja
  - Endpoint `POST /clients/:id/restore` para reactivar

- [ ] **Filtros avanzados**
  - Proyectos por rango de fecha, estado, cliente
  - Tareas por proyecto + estado

## Técnicos

- [ ] **`synchronize: false` en producción**
  - Generar y aplicar migraciones reales (`typeorm migration:generate`)
  - El `synchronize: true` actual sólo es seguro en desarrollo

- [ ] **Health checks**
  - `/health` que valide DB y servicios externos
  - Para que K8s/PM2 sepan cuando reiniciar

- [ ] **Logging estructurado**
  - Reemplazar `Logger` de Nest por `pino` con formato JSON
  - Correlation IDs por request

- [ ] **Rate limiting granular**
  - Hoy hay un global de 100 req/15min
  - Diferenciar `/auth/login` (5/min) del resto

- [ ] **CSP y headers de seguridad refinados**
  - Helmet con `contentSecurityPolicy` configurado para el front

- [ ] **Tests e2e completos**
  - Hoy quedan unit tests + un e2e mínimo
  - Cubrir todos los flujos críticos contra Postgres real

## UX/Frontend

- [ ] **Skeleton states uniformes**
  - Todos los listados deberían tener skeleton consistente

- [ ] **Internacionalización (i18n)**
  - Si en algún momento se necesita inglés u otro idioma
  - Hoy todo está en español neutro

- [ ] **Modo claro / dark toggle**
  - Hoy es solo dark

- [ ] **Atajos de teclado**
  - `g + c` → ir a clientes, etc. (estilo Linear)

- [ ] **Notificaciones in-app**
  - Centro de notificaciones (proyectos por vencer, etc.)
