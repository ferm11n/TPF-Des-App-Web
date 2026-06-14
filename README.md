# Sistema de Gestión de Proyectos

Aplicación web empresarial para la gestión de proyectos, clientes y tareas. Desarrollada con **NestJS** (Backend), **Angular** (Frontend), **PostgreSQL** (Base de datos), **Nginx** (Web server) y **PM2** (Gestor de procesos).

## Panorama General

```
┌─────────────────────────────────────────────────────────────┐
│                      SISTEMA COMPLETO                       │
├─────────────────────────────────────────────────────────────┤
│ Frontend (Angular)  │  Backend (NestJS)  │  BD (PostgreSQL) │
│  - SPA              │  - REST API        │  - Relacional    │
│  - Material Design  │  - JWT Auth        │  - Soft Deletes  │
│  - RxJS             │  - RBAC            │  - Índices       │
└─────────────────────────────────────────────────────────────┘
                           ↓
              Nginx (Reverse Proxy)
                           ↓
         PM2 (Process Manager - Producción)
```

## Características Principales

- **Autenticación JWT**: Seguridad basada en tokens
- **RBAC (Control de Acceso basado en Roles)**: Admin, Manager, User
- **Soft Deletes**: Eliminación lógica de datos
- **Gestión Integral**:
  - Proyectos con seguimiento temporal
  - Clientes con contactos estructurados
  - Tareas con estados
  - Usuarios del sistema
- **API RESTful Documentada**: Swagger/OpenAPI
- **Responsive Design**: Interfaz adaptable
- **Transacciones ACID**: Integridad de datos

## Estructura del Proyecto

```
.
├── backend/                    # API NestJS
│   ├── src/
│   │   ├── common/            # Decoradores, Guards, Interceptors
│   │   ├── config/            # Configuración de BD
│   │   ├── modules/           # Autenticación, Usuarios, Proyectos, etc.
│   │   └── main.ts            # Entry point
│   ├── tsconfig.json
│   └── package.json
├── frontend/                   # SPA Angular
│   ├── src/
│   │   ├── app/
│   │   │   ├── auth/          # Login
│   │   │   ├── core/          # Servicios, Guards, Interceptors
│   │   │   ├── features/      # Módulos funcionales
│   │   │   └── shared/        # Modelos, Componentes comunes
│   │   ├── main.ts
│   │   └── index.html
│   ├── angular.json
│   └── package.json
├── infra/                      # Configuración de infraestructura
│   ├── nginx.conf             # Configuración Nginx
│   ├── ecosystem.config.js    # PM2 config
│   ├── docker-compose.yml     # Orquestación de contenedores
│   ├── Dockerfile             # Imagen de producción
│   └── supervisord.conf       # Supervisor config
├── Lineamientos-Tecnicos.md   # Especificaciones técnicas
└── README.md                  # Este archivo
```

## Tecnologías

| Capa | Tecnología | Versión | Propósito |
|------|-----------|---------|----------|
| Backend | NestJS | 11+ | Framework web |
| Backend | TypeORM | 0.3+ | ORM |
| Backend | PostgreSQL | 12+ | Base de datos |
| Backend | JWT | Standard | Autenticación |
| Frontend | Angular | 17+ | Framework web |
| Frontend | RxJS | 7+ | Reactividad |
| Frontend | Material UI | Latest | Componentes UI |
| Infra | Nginx | Latest | Reverse proxy |
| Infra | PM2 | Latest | Gestor procesos |
| Infra | Docker | Latest | Containerización |

## Requisitos Previos

- Node.js 18+
- npm 9+ / yarn
- PostgreSQL 12+
- Git

## Instalación Local

### 1. Clonar y configurar

```bash
cd TPF-Des-App-Web
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 2. Inicializar la base de datos

```bash
# Crear BD (PostgreSQL)
createdb proyecto_gestestion

# O usar Docker Compose
docker-compose -f infra/docker-compose.yml up postgres
```

### 3. Backend

```bash
cd backend
npm install
npm run dev
# API disponible en http://localhost:3000
# Docs en http://localhost:3000/api/docs (Deshabilitado en producción por seguridad)
```

### 4. Frontend (en otra terminal)

```bash
cd frontend
npm install
npm start
# Aplicación disponible en http://localhost:4200
```

## Credenciales de Prueba

Las credenciales se generan automáticamente mediante el script de seedeo para los 3 roles:

```bash
./infra/seed-admin.sh
./infra/seed-admin.sh manager_demo manager123 manager
./infra/seed-admin.sh user_demo user123 user
```

*(Usuarios creados: `admin` con clave `password123`, `manager_demo` con clave `manager123`, y `user_demo` con clave `user123`)*

## Documentación

- **Backend API**: [backend/README.md](backend/README.md)
- **Frontend App**: [frontend/README.md](frontend/README.md)
- **Especificaciones**: [Lineamientos-Tecnicos.md](Lineamientos-Tecnicos.md)

## Despliegue a Producción

### Opción 1: PM2 en el servidor

```bash
cd /var/www/proyecto-gestestion

# Build
npm run build

# Iniciar con PM2
pm2 startOrRestart infra/ecosystem.config.js --env production
pm2 save
```

### Opción 2: Docker Compose

```bash
docker-compose -f infra/docker-compose.yml build
docker-compose -f infra/docker-compose.yml up -d
```

> **Nota importante sobre puertos:** Al ejecutar con Docker Compose, todo el ecosistema (Frontend, Backend y BD) se unifica bajo el proxy de Nginx, el cual expone dos puertos de acceso:
> 1. **HTTP (Puerto 8080):** Accesible en **http://localhost:8080**
> 2. **HTTPS (Puerto 443):** Accesible en **https://localhost** *(Importante: utiliza un certificado de desarrollo, por lo que tu navegador advertirá que la conexión no es privada. Puedes darle a "Avanzado -> Proceder" con total seguridad).*
> 
> *La documentación de Swagger (`/api/docs`) se deshabilita automáticamente bajo este entorno de producción por políticas de seguridad.*

### Opción 3: Producción con HTTPS

```bash
# Usar Nginx con certificados SSL
# Configurar Nginx para HTTPS
# Ver: infra/nginx.conf

# Let's Encrypt (ejemplo)
certbot certonly --webroot -w /var/www/proyecto-gestestion/frontend/dist -d ejemplo.com
```

## Testing

```bash
# Backend
cd backend
npm run test

# Frontend
cd frontend
npm run test
```

## Monitoreo

Con PM2:

```bash
pm2 monit
pm2 logs proyecto-backend
pm2 status
```

## Seguridad

- HTTPS (en producción)
- Contraseñas hasheadas con bcrypt
- CORS configurado
- Rate limiting (considerado)
- Headers de seguridad en Nginx
- Variables de entorno protegidaselezzi

## Reportar Problemas

Encontraste un bug? Por favor, abre un issue con:

- Descripción del problema
- Pasos para reproducir
- Entorno (OS, Node version, etc)

## Notas de Desarrollo

- Usar TypeScript strict mode
- Seguir estilos de SOLID y MVC
- Documentar APIs con Swagger
- Validación en frontend Y backend
- Soft deletes por defecto
- Transacciones para operaciones complejas

## Timeline de Desarrollo

### Sprint 1: Backend (Semana 1)
- [x] Setup y BD
- [x] Autenticación JWT
- [x] RBAC
- [x] CRUD completos

### Sprint 2: Frontend (Semana 2)
- [ ] Setup Angular
- [ ] Componentes y rutas
- [ ] Integración API
- [ ] Guards y validaciones

### Sprint 3: Deploy (Semana 3)
- [ ] Features avanzados
- [ ] QA y testing
- [ ] Infraestructura
- [ ] Despliegue

## Soporte

Para soporte, contactar a: `Team-AI@consultora.com`

---

**Versión**: 1.0.0  
**Última actualización**: Abril 2026  
