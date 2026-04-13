# Frontend - Sistema de Gestión de Proyectos

## Descripción

Frontend SPA (Single Page Application) desarrollado con **Angular 17+** usando componentes standalone y control reactivo de estado con RxJS. Implementa autenticación JWT, gestión de roles y navegación lazy-loaded.

## Requisitos

- Node.js 18+
- npm 9+
- Angular CLI 17+

## Instalación

1. Instalar dependencias:
   ```bash
   npm install
   ```

2. (Opcional) Instalar Angular CLI globalmente:
   ```bash
   npm install -g @angular/cli
   ```

## Scripts Disponibles

- `npm start` - Iniciar servidor de desarrollo en `http://localhost:4200`
- `npm run start:dev` - Iniciar servidor y abrir en navegador
- `npm run build` - Compilar para producción
- `npm run build:prod` - Compilar optimizado para producción
- `npm run test` - Ejecutar pruebas unitarias
- `npm run lint` - Ejecutar linting

## Estructura del Proyecto

```
frontend/
├── src/
│   ├── app/
│   │   ├── auth/                # Módulo de autenticación
│   │   │   └── login/           # Componente de login
│   │   ├── core/                # Servicios e inyectables
│   │   │   ├── services/        # API, Auth, etc.
│   │   │   ├── guards/          # Auth, Role guards
│   │   │   └── interceptors/    # JWT interceptor
│   │   ├── features/            # Módulos funcionales
│   │   │   ├── dashboard/       # Dashboard principal
│   │   │   ├── projects/        # Gestión de proyectos
│   │   │   └── clients/         # Gestión de clientes
│   │   ├── shared/              # Elementos compartidos
│   │   │   ├── models/          # Interfaces y tipos
│   │   │   └── components/      # Componentes reutilizables
│   │   ├── app.component.ts     # Componente raíz
│   │   └── app.routes.ts        # Rutas de la aplicación
│   ├── main.ts                  # Entry point
│   ├── index.html               # HTML raíz
│   └── styles.scss              # Estilos globales
├── angular.json                 # Configuración Angular CLI
├── tsconfig.json                # Configuración TypeScript
└── package.json
```

## Patrones y Buenas Prácticas

- ✅ **Componentes Standalone**: Sin NgModules, más moderno y eficiente
- ✅ **Lazy Loading**: Carga perezosa de rutas
- ✅ **RxJS Reactivo**: Gestión de estado con observables
- ✅ **Guards de Ruta**: Protección de rutas autenticadas
- ✅ **Interceptors HTTP**: Inyección automática de JWT
- ✅ **Separación de Capas**: Core, Features, Shared
- ✅ **Tipado Fuerte**: TypeScript con tipos definidos
- ✅ **Responsive Design**: Mobile-first approach

## Autenticación y Autorización

- **JWT Token**: Almacenado en localStorage
- **Roles (RBAC)**: Admin, Manager, User
- **AuthGuard**: Protege rutas autenticadas
- **RoleGuard**: Valida roles por ruta (data-driven)
- **Interceptor JWT**: Injeta token en headers automáticamente

## Inicio Rápido

1. Asegúrate que el backend esté corriendo en `http://localhost:3000`

2. Inicia el servidor de desarrollo:
   ```bash
   npm start
   ```

3. Abre el navegador en `http://localhost:4200`

4. Usa credenciales de prueba:
   - Usuario: `admin`
   - Contraseña: `password123`

## Compilación para Producción

```bash
npm run build:prod
```

Los archivos compilados estarán en `dist/frontend/`

## Configuración de Entorno

Para cambiar la URL de la API, modifica `src/app/core/services/api.service.ts`:

```typescript
private apiUrl = 'http://localhost:3000';
```

## Notas Importantes

- Los tokens JWT se validan automáticamente en el interceptor
- Si el token expira (401), se limpia automáticamente
- El estado del usuario se mantiene en localStorage
- Logout limpia token y usuario de storage
