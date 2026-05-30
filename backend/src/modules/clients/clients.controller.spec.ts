import { Reflector } from '@nestjs/core';
import { ClientsController } from './clients.controller';
import { UserRole } from '../users/entities/user.entity';

/**
 * Verifica el contrato de autorización por metadata: dar de baja un cliente
 * (tanto vía PUT status=Baja como vía DELETE) debe exigir rol admin o manager.
 * Antes el PUT no tenía RolesGuard y cualquier user podía desactivar clientes.
 */
describe('ClientsController — autorización', () => {
  const reflector = new Reflector();

  it('remove (DELETE /clients/:id) exige rol admin o manager', () => {
    const roles = reflector.get<UserRole[]>(
      'roles',
      ClientsController.prototype.remove,
    );
    expect(roles).toEqual([UserRole.ADMIN, UserRole.MANAGER]);
  });

  it('update (PUT /clients/:id) exige rol admin o manager — misma protección que el delete', () => {
    const roles = reflector.get<UserRole[]>(
      'roles',
      ClientsController.prototype.update,
    );
    expect(roles).toEqual([UserRole.ADMIN, UserRole.MANAGER]);
  });
});
