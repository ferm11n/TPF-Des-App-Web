import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../modules/users/entities/user.entity';

@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.get<UserRole[]>('roles', context.getHandler());
    
    // Si no hay roles requeridos, permitir acceso
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const { user } = request;

    // Validar que exista un usuario autenticado
    if (!user || !user.id) {
      this.logger.warn(`Access attempt without authenticated user to ${request.path}`);
      throw new ForbiddenException('User not authenticated');
    }

    // Validar que el usuario tenga un rol definido
    if (!user.role) {
      this.logger.error(`User ${user.id} has no role assigned`);
      throw new ForbiddenException('User role not defined');
    }

    // Verificar si el rol del usuario está en la lista de roles requeridos
    const hasRequiredRole = requiredRoles.includes(user.role);

    if (!hasRequiredRole) {
      this.logger.warn(
        `Access denied for user ${user.id} with role ${user.role} to ${request.method} ${request.path}. Required roles: ${requiredRoles.join(', ')}`,
      );
      throw new ForbiddenException(
        `User with role "${user.role}" does not have permission to access this resource. Required roles: ${requiredRoles.join(', ')}`,
      );
    }

    this.logger.debug(`User ${user.id} with role ${user.role} granted access to ${request.method} ${request.path}`);
    return true;
  }
}
