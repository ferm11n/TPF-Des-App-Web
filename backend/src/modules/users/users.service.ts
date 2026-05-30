import { Injectable, BadRequestException, NotFoundException, Logger, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserStatus, UserRole } from './entities/user.entity';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';
import * as bcrypt from 'bcrypt';
import { AuditService } from '../audit/audit.service';
import {
  AuditAction,
  AuditEntityType,
} from '../audit/entities/audit-log.entity';
import { AuditActor } from '../clients/clients.service';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    private readonly auditService: AuditService,
  ) {}

  /**
   * USE CASE: registerNewUser
   * Registra un nuevo usuario validando que el username sea único
   */
  private async registerNewUser(username: string, password: string, role?: UserRole): Promise<User> {
    this.logger.debug(`Registering new user: ${username}`);

    const existingUser = await this.usersRepository.findOne({
      where: { username },
    });

    if (existingUser) {
      this.logger.warn(`Registration attempt with existing username: ${username}`);
      throw new ConflictException('Username already exists');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = this.usersRepository.create({
      username,
      password: hashedPassword,
      role: role || UserRole.USER,
      status: UserStatus.ACTIVE,
    });

    const savedUser = await this.usersRepository.save(user);
    this.logger.log(`User registered successfully: ${username}`);

    return savedUser;
  }

  /**
   * USE CASE: changeUserPassword
   * Cambia la contraseña validando la actual. Self-service desde /auth/change-password.
   */
  async changeUserPassword(userId: string, oldPassword: string, newPassword: string): Promise<void> {
    this.logger.debug(`Password change requested for user: ${userId}`);

    const user = await this.findById(userId);

    const isOldPasswordValid = await bcrypt.compare(oldPassword, user.password);
    if (!isOldPasswordValid) {
      this.logger.warn(`Invalid old password for user: ${userId}`);
      throw new BadRequestException('La contraseña actual es incorrecta');
    }

    if (oldPassword === newPassword) {
      throw new BadRequestException('La contraseña nueva debe ser distinta de la actual');
    }

    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedNewPassword;

    await this.usersRepository.save(user);
    this.logger.log(`Password changed successfully for user: ${userId}`);
  }

  /**
   * USE CASE: setUserPassword
   * Setea la contraseña sin validar la actual. Reservado para operaciones administrativas.
   */
  async setUserPassword(userId: string, newPassword: string): Promise<void> {
    this.logger.debug(`Admin password set for user: ${userId}`);

    const user = await this.findById(userId);
    user.password = await bcrypt.hash(newPassword, 10);

    await this.usersRepository.save(user);
    this.logger.log(`Password set by admin for user: ${userId}`);
  }

  /**
   * USE CASE: assignUserRole
   * Asigna un nuevo rol a un usuario (operación administrativa)
   */
  async assignUserRole(userId: string, newRole: UserRole): Promise<User> {
    this.logger.debug(`Assigning role ${newRole} to user: ${userId}`);

    const user = await this.findById(userId);

    if (user.role === newRole) {
      throw new BadRequestException(`User already has role: ${newRole}`);
    }

    user.role = newRole;
    const updatedUser = await this.usersRepository.save(user);

    this.logger.log(`Role assigned to user ${userId}: ${newRole}`);
    return updatedUser;
  }

  /**
   * USE CASE: deactivateUser
   * Desactiva un usuario (soft delete lógico)
   */
  async deactivateUser(userId: string): Promise<User> {
    this.logger.debug(`Deactivating user: ${userId}`);

    const user = await this.findById(userId);

    if (user.status === UserStatus.INACTIVE) {
      throw new BadRequestException('User is already inactive');
    }

    user.status = UserStatus.INACTIVE;
    const deactivatedUser = await this.usersRepository.save(user);

    this.logger.log(`User deactivated: ${userId}`);
    return deactivatedUser;
  }

  // ============ Standard Repository Methods ============

  async create(createUserDto: CreateUserDto, actor?: AuditActor): Promise<User> {
    const created = await this.registerNewUser(
      createUserDto.username,
      createUserDto.password,
      createUserDto.role,
    );
    if (actor) {
      await this.auditService.recordSafe({
        entityType: AuditEntityType.USER,
        entityId: created.id,
        action: AuditAction.CREATED,
        userId: actor.id,
        username: actor.username,
      });
    }
    return created;
  }

  async findById(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findByUsername(username: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { username },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  /**
   * Devuelve el usuario o null si no existe. Útil para flujos donde
   * "no existe" no es un error excepcional (login).
   */
  async findByUsernameOrNull(username: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { username } });
  }

  async update(
    id: string,
    updateUserDto: UpdateUserDto,
    actor?: AuditActor,
  ): Promise<User> {
    const user = await this.findById(id);

    const before = {
      username: user.username,
      role: user.role,
      status: user.status,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
      email: user.email ?? null,
      phone: user.phone ?? null,
      bio: user.bio ?? null,
    };

    // Validar username único primero (evita guardar password si va a fallar)
    if (updateUserDto.username && updateUserDto.username !== user.username) {
      const existing = await this.usersRepository.findOne({
        where: { username: updateUserDto.username },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException('El nombre de usuario ya está en uso');
      }
      user.username = updateUserDto.username;
    }

    // Validar email único si viene y cambia
    if (updateUserDto.email !== undefined && updateUserDto.email !== user.email) {
      if (updateUserDto.email) {
        const existing = await this.usersRepository.findOne({
          where: { email: updateUserDto.email },
        });
        if (existing && existing.id !== id) {
          throw new ConflictException('El email ya está en uso');
        }
      }
      user.email = updateUserDto.email || null;
    }

    // Aplicar cambios sincrónicamente al objeto en memoria.
    // Hashear password localmente para que el save final no la sobreescriba.
    if (updateUserDto.password) {
      user.password = await bcrypt.hash(updateUserDto.password, 10);
      this.logger.log(`Password updated for user: ${id}`);
    }

    if (updateUserDto.role && user.role !== updateUserDto.role) {
      this.logger.debug(`Role change ${user.role} → ${updateUserDto.role} for ${id}`);
      user.role = updateUserDto.role;
    }

    if (updateUserDto.status) {
      user.status = updateUserDto.status;
    }

    if (updateUserDto.firstName !== undefined) user.firstName = updateUserDto.firstName;
    if (updateUserDto.lastName !== undefined) user.lastName = updateUserDto.lastName;
    if (updateUserDto.phone !== undefined) user.phone = updateUserDto.phone;
    if (updateUserDto.bio !== undefined) user.bio = updateUserDto.bio;

    const saved = await this.usersRepository.save(user);

    if (actor) {
      const after = {
        username: saved.username,
        role: saved.role,
        status: saved.status,
        firstName: saved.firstName ?? null,
        lastName: saved.lastName ?? null,
        email: saved.email ?? null,
        phone: saved.phone ?? null,
        bio: saved.bio ?? null,
      };
      const passwordChanged = !!updateUserDto.password;
      const changes = this.auditService.diff(before, after);
      if (passwordChanged) {
        changes['password'] = { from: '***', to: '***' };
      }
      if (Object.keys(changes).length > 0) {
        await this.auditService.recordSafe({
          entityType: AuditEntityType.USER,
          entityId: id,
          action: AuditAction.UPDATED,
          changes,
          userId: actor.id,
          username: actor.username,
        });
      }
    }

    return saved;
  }

  /**
   * Self-service de perfil. Solo los 5 campos personales — no permite
   * cambiar role/username/status/password (eso lo hace admin u otros flows).
   */
  async updateOwnProfile(
    id: string,
    dto: {
      firstName?: string | null;
      lastName?: string | null;
      email?: string | null;
      phone?: string | null;
      bio?: string | null;
    },
    actor?: AuditActor,
  ): Promise<User> {
    return this.update(id, dto as UpdateUserDto, actor);
  }

  async findAll(): Promise<User[]> {
    return this.usersRepository.find({
      where: { status: UserStatus.ACTIVE },
    });
  }

  /**
   * Valida una contraseña contra un hash (métodos auxiliares para autenticación)
   */
  async validatePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  async updateAvatarUrl(userId: string, avatarUrl: string | null): Promise<User> {
    const user = await this.findById(userId);
    user.avatarUrl = avatarUrl;
    return this.usersRepository.save(user);
  }
}
