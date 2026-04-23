import { Injectable, BadRequestException, NotFoundException, Logger, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserStatus, UserRole } from './entities/user.entity';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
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
   * Cambia la contraseña de un usuario con validación de contraseña actual
   */
  async changeUserPassword(userId: string, oldPassword: string, newPassword: string): Promise<void> {
    this.logger.debug(`Password change requested for user: ${userId}`);

    const user = await this.findById(userId);

    const isOldPasswordValid = await bcrypt.compare(oldPassword, user.password);
    if (!isOldPasswordValid) {
      this.logger.warn(`Invalid old password for user: ${userId}`);
      throw new BadRequestException('Current password is incorrect');
    }

    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedNewPassword;

    await this.usersRepository.save(user);
    this.logger.log(`Password changed successfully for user: ${userId}`);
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

  async create(createUserDto: CreateUserDto): Promise<User> {
    return this.registerNewUser(
      createUserDto.username,
      createUserDto.password,
      createUserDto.role,
    );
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

  async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
    const user = await this.findById(id);

    if (updateUserDto.password) {
      await this.changeUserPassword(id, updateUserDto.password, updateUserDto.password);
    }

    if (updateUserDto.role) {
      await this.assignUserRole(id, updateUserDto.role);
    }

    if (updateUserDto.status) {
      user.status = updateUserDto.status;
    }

    if (updateUserDto.username) {
      user.username = updateUserDto.username;
    }

    return this.usersRepository.save(user);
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
}
