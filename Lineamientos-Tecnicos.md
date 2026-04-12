# Lineamientos Técnicos y Normativas de Desarrollo: Sistema de Gestión de Proyectos

**Objetivo del Documento:** Definir las restricciones funcionales, reglas de negocio y estándares técnicos (buenas prácticas) para la implementación del nuevo Sistema de Gestión de Proyectos. El cumplimiento de estas normativas garantizará un código mantenible, una infraestructura robusta y una experiencia de usuario fluida, cumpliendo con los estándares de calidad de la consultora.

---

## 1. Restricciones Funcionales y Reglas de Negocio

El sistema debe modelarse respetando estrictamente las siguientes normativas de dominio:

* **Autenticación, Autorización (RBAC) y Visibilidad Global:** * El sistema requiere autenticación obligatoria y la implementación de una configuración de roles.
    * **Restricción de Roles:** Funcionalidades críticas, como la transición a estado "Baja" de proyectos o tareas, estarán limitadas exclusivamente a usuarios que posean un rol específico habilitado para tal fin.
    * **Restricción de Visibilidad:** A pesar del control de roles para acciones destructivas, a nivel de lectura todos los proyectos, clientes y tareas siguen siendo visibles para todos los usuarios de la instancia. No existen propietarios exclusivos de los registros.
* **Gestión de Estados (Soft Deletes):**
    * Las entidades (Usuarios, Proyectos, Clientes, Tareas) no se eliminan físicamente de la base de datos (Hard Delete). En su lugar, transicionan a un estado de "Baja".
    * **Restricción:** El backend debe filtrar automáticamente los registros en estado "Baja" en las consultas de listado habituales, a menos que se requiera un histórico explícito.
* **Integridad Relacional y Datos de Clientes:**
    * **Restricción Crítica:** Un cliente solo puede asignarse a un proyecto si su estado es "Activo". 
    * **Restricción Crítica:** Un cliente no puede transicionar a estado "Baja" si existe al menos un proyecto (activo o finalizado) vinculado a él. Esta validación debe ocurrir tanto a nivel de servicio como a nivel de base de datos.
    * **Registro de Contacto:** Al crear o modificar un cliente, es obligatorio registrar sus datos de contacto estructurados (teléfonos y correos electrónicos) para centralizar la comunicación.
* **Seguimiento Temporal de Proyectos:**
    * **Fecha Objetivo:** Todo proyecto debe contemplar la definición de una "fecha de finalización objetivo".
    * **Métricas de Tiempo:** El sistema debe calcular y visualizar el estado temporal del proyecto (ej. cuánto tiempo queda para el vencimiento o si el proyecto se encuentra retrasado respecto a la fecha objetivo).

---

## 2. Buenas Prácticas de Desarrollo por Capas

Para asegurar la calidad del entregable, el equipo adoptará las siguientes prácticas sobre el stack tecnológico definido:

### Backend (NestJS & TypeORM)
* **Validación de Entrada (DTOs):** Toda petición entrante debe ser validada usando Data Transfer Objects combinados con `class-validator`. Nunca se debe inyectar el payload directamente a la base de datos.
* **Manejo de Transacciones:** Para operaciones complejas se deben utilizar transacciones de TypeORM para asegurar las propiedades ACID de PostgreSQL. Si falla una inserción, se revierte toda la operación.
* **Hashing de Credenciales:** Las claves de los usuarios **jamás** deben almacenarse en texto plano. Se debe implementar un algoritmo de hashing fuerte (`bcrypt` o `Argon2`).
* **Uso de @DeleteDateColumn:** Aprovechar las características de TypeORM para manejar el estado de "Baja" de forma nativa a nivel de framework.
* **Exportación Eficiente de Datos (CSV):** Para cumplir con la opción de descargar información relevante en formato CSV, la generación del archivo debe realizarse de manera óptima. Se recomienda utilizar *Streams* en Node.js/NestJS para procesar y enviar los datos hacia el frontend sin sobrecargar la memoria RAM del servidor.

### Frontend (Angular)
* **Arquitectura Moderna:** Utilizar componentes Standalone para reducir el *boilerplate* de los NgModules y mejorar el *Tree Shaking*.
* **Lazy Loading:** Las rutas del aplicativo deben cargarse de forma perezosa (Lazy Load) para minimizar el tamaño del *bundle* inicial.
* **Gestión de Estado, Reactividad y Guards:** Utilizar RxJS para manejar el estado global (como la sesión del usuario y su rol). Además, implementar `Route Guards` (ej. `CanActivate`) y directivas estructurales para ocultar botones o bloquear vistas (como la eliminación de tareas o la descarga de CSVs) a los usuarios que no posean el rol adecuado.
* **Interceptors:** Implementar un `HttpInterceptor` para adjuntar automáticamente el token de sesión (JWT) en cada petición hacia NestJS.

### Base de Datos (PostgreSQL)
* **Integridad Referencial:** Configurar correctamente las claves foráneas (Foreign Keys). El campo de `cliente_id` en la tabla de proyectos debe ser `NULLABLE` (ya que existen proyectos internos).
* **Índices y Cálculos:** Crear índices en las columnas de uso frecuente. Considerar también la indexación de la fecha de finalización del proyecto para agilizar las consultas del panel de métricas de retraso.

---

## 3. Infraestructura, Despliegue y Seguridad

El paso a producción refleja la madurez del equipo. Se deben aplicar las siguientes configuraciones:

* **Nginx como Reverse Proxy y Web Server:**
    * **Frontend:** Nginx debe servir los archivos estáticos generados por el build de Angular (`ng build`). Se debe configurar el enrutamiento para que el *fallback* siempre sea `index.html`.
    * **Backend:** Nginx actuará como proxy inverso hacia la aplicación NestJS, permitiendo configurar terminación SSL/TLS (HTTPS) en un solo punto.
    * **Seguridad:** Nginx debe configurarse para ocultar su versión (Server tokens off) y aplicar cabeceras de seguridad básicas.
* **PM2 para Gestión de Procesos (Node.js):**
    * La aplicación NestJS no debe ejecutarse con el comando básico de node en producción. PM2 garantizará que el proceso se reinicie automáticamente en caso de fallos (Crash Recovery).
    * **Estrategia:** Configurar un archivo `ecosystem.config.js` para gestionar las variables de entorno de producción separadas del código fuente.
* **CORS (Cross-Origin Resource Sharing):**
    * NestJS debe estar configurado para aceptar peticiones únicamente desde el dominio/puerto donde se encuentre alojado el frontend de Angular, bloqueando solicitudes de orígenes no autorizados.

# Plan de Ejecución: Proyecto en 3 Semanas


Para lograr el objetivo, se divide el trabajo del grupo en **3 Sprints de una semana**:

---

## Sprint 1: Cimientos, Base de Datos y Backend Core
**Objetivo:** Tener la API 100% funcional, segura y la base de datos modelada en su versión definitiva.

* **Día 1-2:** Setup del repositorio, configuración de PostgreSQL y estructuración del proyecto en NestJS. Definición de las entidades en TypeORM (Usuarios, Proyectos, Clientes, Tareas) con sus relaciones y el `@DeleteDateColumn` para los soft deletes.
* **Día 3-4:** Desarrollo de la Autenticación (JWT) y el sistema de Roles (Guards en NestJS). 
* **Día 5:** Creación de los ABM/CRUD completos con todas sus validaciones (DTOs). Asegurar que la restricción de clientes activos/en baja y la integridad referencial funcionen perfectamente a nivel lógica de negocio.

---

## Sprint 2: Frontend, Integración y Reglas de Negocio
**Objetivo:** Consolidar la interfaz de usuario final y asegurar la correcta integración con la API.

* **Día 1-2:** Setup de Angular (Standalone components, Lazy Loading). Creación de las vistas principales (Login, Dashboard de proyectos, ABM de clientes) aplicando un diseño limpio y profesional.
* **Día 3-4:** Conexión completa con el backend. Implementación de los Interceptors para el manejo del token y RxJS para gestionar el estado del usuario autenticado en toda la aplicación.
* **Día 5:** Implementar las restricciones visuales definitivas (Route Guards en Angular para ocultar el botón de "Baja" según el rol) y asegurar que el registro de contacto del cliente guarde correos y teléfonos correctamente.

---

## Sprint 3: Features Avanzados, Refinamiento y Despliegue
**Objetivo:** Implementar los requerimientos especiales, realizar QA y desplegar el sistema en producción.

* **Día 1:** Lógica de seguimiento temporal (cálculo algorítmico de días restantes y visualización del estado de retraso de los proyectos en el panel de Angular).
* **Día 2:** Exportación a CSV. Implementar el *Stream* de datos en NestJS para garantizar un bajo consumo de memoria y habilitar la descarga limpia del archivo desde Angular.
* **Día 3-4 (Infraestructura):** Despliegue en entorno de producción. Configurar Nginx como proxy inverso (Reverse Proxy) y web server estático, y establecer PM2 para ejecutar el backend de forma resiliente y segura.
* **Día 5:** Pruebas integrales (QA), revisión cruzada de código (Code Review), corrección de detalles estéticos y preparación de la presentación final.

---

## Evitar a toda costa

1. **Evitar superposición de tareas:** Se recomienda que un perfil se dedique 100% a levantar los endpoints (NestJS) y otro empiece a maquetar las pantallas (Angular) con datos falsos (mocks) hasta que la API esté lista.
2. **El famoso "Scope Creep":** No agregar funcionalidades que no están explícitamente en el enunciado.
3. **Priorizar diseño sobre funcionalidad:** Un sistema con una interfaz básica pero que cumple todas las reglas de negocio y no falla, aprueba.
