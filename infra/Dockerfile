# Build stage para el frontend
FROM node:18-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build:prod

# Build stage para el backend
FROM node:18-alpine AS backend-build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm install
COPY backend/ ./
RUN npm run build

# Production stage
FROM node:18-alpine
WORKDIR /app

# Instalar Nginx
RUN apk add --no-cache nginx supervisor

# Copiar aplicación compilada del backend
COPY --from=backend-build /app/backend/dist ./backend/dist
COPY --from=backend-build /app/backend/node_modules ./backend/node_modules
COPY --from=backend-build /app/backend/package*.json ./backend/

# Copiar archivos estáticos del frontend
COPY --from=frontend-build /app/frontend/dist/frontend ./frontend/dist

# Copiar configuración de Nginx
COPY infra/nginx.conf /etc/nginx/conf.d/default.conf

# Copiar configuración de supervisor
COPY infra/supervisord.conf /etc/supervisor/conf.d/supervisord.conf

# Crear directorios necesarios
RUN mkdir -p /var/log/supervisor

EXPOSE 80

CMD ["/usr/bin/supervisord", "-c", "/etc/supervisor/conf.d/supervisord.conf"]
