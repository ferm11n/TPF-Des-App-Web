# Infraestructura local — Postgres + NestJS (PM2) + Nginx

Stack completo del sistema corriendo con `docker compose`. Cumple con las tecnologías exigidas por la consigna del TPF: **NestJS, TypeORM, PostgreSQL, Nginx, PM2 y Angular**.

## Arquitectura

```
┌──────────────────────────────────────────────────────────────┐
│  Browser → http://localhost:8080                             │
└──────────────────────────────┬───────────────────────────────┘
                               │
                               ▼
                  ┌──────────────────────────┐
                  │   nginx:alpine (puerto   │
                  │   80)                    │
                  │                          │
                  │   • Sirve dist Angular   │
                  │   • Proxy /api → backend │
                  └──────────┬───────────────┘
                             │  /api/*
                             ▼
                  ┌──────────────────────────┐
                  │   atlas-backend          │
                  │   node:22-alpine + PM2   │
                  │   cluster (max workers)  │
                  │   :3000                  │
                  └──────────┬───────────────┘
                             │  TCP
                             ▼
                  ┌──────────────────────────┐
                  │   postgres:15-alpine     │
                  │   :5432 internal         │
                  │   :5433 host             │
                  └──────────────────────────┘
```

## Cómo levantarlo

Desde el **usuario del repo**:

```bash
docker compose -f infra/docker-compose.yml up --build
```

si tiene una version mas antigua:
```
docker-compose -f infra/docker-compose.yml up --build 
```

Primer arranque tarda ~5 min (build de imágenes). Luego `up` sin `--build` arranca en ~10 segundos.

Una vez levantado:

| URL | Qué |
|---|---|
| http://localhost:8080 | Frontend Angular |
| http://localhost:8080/api/health | Backend health (vía nginx proxy) |
| http://localhost:8080/api/auth/login | API login (POST) |
| `localhost:5433` | Postgres (Usuario: `atlas_admin` / Pass: `atlas_pass`) |

## Detener

```bash
docker compose -f infra/docker-compose.yml down
```
```bash
docker-compose -f infra/docker-compose.yml down -v
```

Para borrar también los datos de Postgres (volumen):

```bash
docker compose -f infra/docker-compose.yml down -v
```

```bash
docker-compose -f infra/docker-compose.yml down -v
```

## Crear los usuarios iniciales

Con el stack arriba, desde otra terminal en el root del repo:

```bash
# admin / password123 (rol admin)
./infra/seed-admin.sh

# manager_demo / manager123 (rol manager)
./infra/seed-admin.sh manager_demo manager123 manager

# user_demo / user123 (rol user)
./infra/seed-admin.sh user_demo user123 user
```

El script genera el hash bcrypt usando el `bcrypt` del container backend y hace upsert en la DB. Es idempotente: si el username ya existe actualiza el password y el rol.

Luego entrás a http://localhost:8080 con cualquiera de esos pares para ver el RBAC en acción (admin ve "Usuarios", manager y user no).

## Servicios y puertos

| Servicio | Container | Imagen | Puerto host | Puerto interno |
|---|---|---|---|---|
| Postgres | `atlas-postgres` | `postgres:15-alpine` | 5433 | 5432 |
| Backend | `atlas-backend` | build local (`Dockerfile.backend`) | — (interno) | 3000 |
| Nginx | `atlas-nginx` | build local (`Dockerfile.frontend`) | 8080 | 80 |

El backend NO expone puerto al host: solo nginx lo hace, y proxy a `/api`. Eso reduce superficie.

## Variables de entorno opcionales

El `docker-compose.yml` lee variables del entorno de la shell para los secretos. Crear un `.env` en el root del repo (ya está gitignored) si querés que el stack apunte a R2 real:

```
JWT_SECRET=otra-cosa-mas-larga-que-default
STORAGE_DRIVER=r2
R2_ENDPOINT=https://<accountId>.r2.cloudflarestorage.com
R2_BUCKET=atlas-avatars
R2_PUBLIC_URL=https://pub-xxxxxxxx.r2.dev
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
```

Sin esos, `STORAGE_DRIVER=local` por default — los avatares se guardan en `uploads/` dentro del container backend.

## Cómo se relaciona con el deploy en producción

| | Stack docker-compose (este) | Producción (Render + CF Pages) |
|---|---|---|
| Frontend | nginx alpine sirve dist | Cloudflare Pages CDN |
| Backend | container Node + PM2 cluster | Render Web Service (Node) |
| DB | Postgres en container | Supabase Postgres (Session Pooler) |
| Storage | local filesystem (default) | Cloudflare R2 |
| Reverse proxy | nginx propio | proxy implícito de los proveedores |

Los dos setups corren el mismo código del repo. La diferencia es solo donde se hostea cada capa.
