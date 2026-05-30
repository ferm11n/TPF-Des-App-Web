import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  async login(loginDto: LoginDto) {
    this.logger.debug(`Login attempt: ${loginDto.username}`);

    const user = await this.usersService.findByUsernameOrNull(loginDto.username);
    if (!user) {
      this.logger.warn(`Login failed (user not found): ${loginDto.username}`);
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const isMatch = await bcrypt.compare(loginDto.password, user.password);
    if (!isMatch) {
      this.logger.warn(`Login failed (bad password): ${loginDto.username}`);
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const payload = {
      sub: user.id,
      username: user.username,
      role: user.role,
    };

    this.logger.log(`Login OK: ${user.username}`);

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        username: user.username,
        status: user.status,
        role: user.role,
        avatarUrl: user.avatarUrl ?? null,
        firstName: user.firstName ?? null,
        lastName: user.lastName ?? null,
        email: user.email ?? null,
        phone: user.phone ?? null,
        bio: user.bio ?? null,
      },
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    await this.usersService.changeUserPassword(
      userId,
      dto.currentPassword,
      dto.newPassword,
    );
    return { success: true };
  }
}
