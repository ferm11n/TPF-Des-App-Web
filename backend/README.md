# Backend - Sistema de Gestión de Proyectos

## Descripción

Backend REST API desarrollado con **NestJS** para el Sistema de Gestión de Proyectos. Implementa todas las funcionalidades de negocio con arquitectura escalable, seguridad basada en JWT y control de roles (RBAC).

## Requisitos

- Node.js 18+
- npm 9+
- PostgreSQL 12+

## Instalación

1. Copiar `.env.example` a `.env` y configurar variables:
   ```bash
   cp .env.example .env
   ```

2. Instalar dependencias:
   ```bash
   npm install
   ```

3. Configurar base de datos (crear schema):
   ```sql
   CREATE DATABASE proyecto_gestestion;
   ```

## Scripts Disponibles

- `npm run dev` - Desarrollo con auto-reload (nodemon)
- `npm run build` - Compilar TypeScript a JavaScript
- `npm run start` - Iniciar server en producción
- `npm run start:dev` - Ejecutar con ts-node
- `npm run typeorm` - CLI de TypeORM para migraciones

## Estructura del Proyecto

```
backend/
├── src/
│   ├── common/                 # Elementos compartidos
│   │   ├── decorators/        # @Roles, @CurrentUser
│   │   ├── guards/            # JWT, RBAC Guards
│   │   ├── filters/           # Exception filters
│   │   └── interceptors/      # HTTP interceptors
│   ├── config/                # Configuración (BD, etc.)
│   ├── database/              # Datos iniciales, seeds
│   └── modules/               # Módulos funcionales
│       ├── auth/              # Autenticación JWT
│       ├── users/             # Gestión de usuarios
│       ├── projects/          # Gestión de proyectos
│       ├── clients/           # Gestión de clientes
│       └── tasks/             # Gestión de tareas
├── dist/                      # Compilado (generado)
├── .env                       # Variables de entorno
├── .env.example               # Plantilla variables
└── package.json
```

## Endpoints Principales

### Autenticación
- `POST /auth/login` - Login

### Usuarios
- `GET /users` - Listar usuarios
- `POST /users` - Crear usuario (admin)
- `GET /users/:id` - Obtener usuario
- `PUT /users/:id` - Actualizar usuario

### Clientes
- `GET /clients` - Listar clientes activos
- `POST /clients` - Crear cliente
- `GET /clients/:id` - Obtener cliente
- `PUT /clients/:id` - Actualizar cliente
- `DELETE /clients/:id` - Eliminar cliente

### Proyectos
- `GET /projects` - Listar proyectos
- `POST /projects` - Crear proyecto
- `GET /projects/:id` - Obtener proyecto
- `PUT /projects/:id` - Actualizar proyecto
- `DELETE /projects/:id` - Soft delete proyecto

### Tareas
- `GET /tasks` - Listar tareas
- `POST /tasks` - Crear tarea
- `GET /tasks/:id` - Obtener tarea
- `PUT /tasks/:id` - Actualizar tarea
- `DELETE /tasks/:id` - Soft delete tarea

## Documentación API

Una vez que el servidor esté corriendo, acceder a: `http://localhost:3000/api/docs`

## Patrones y Buenas Prácticas

- **MVC + SOLID**: Controladores, Servicios, Repositorios
- **DTOs con Validación**: class-validator para entrada
- **Autenticación JWT**: Token bearer en headers
- **Autorización RBAC**: Roles (admin, manager, user)
- **Soft Deletes**: @DeleteDateColumn de TypeORM
- **Relaciones Contextuales**: Integridad referencial en BD
- **Transacciones**: Operaciones ACID con TypeORM
- **Patrón de Streams**: Exportación de CSV mediante pipelines para optimizar el consumo de memoria RAM (soporte para grandes volúmenes de datos).
- **Documentación Swagger**: Todos los endpoints documentados (deshabilitado automáticamente en entorno de producción por seguridad).

## Información de Seguridad

- Las contraseñas se hashean con **bcrypt** (10 rounds)
- Tokens JWT con expiración configurable
- CORS habilitado solo para origen autorizado
- Validación estricta de tipos con TypeScript
