/// <reference types="multer" />
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { AvatarService } from './avatar.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private avatarService: AvatarService,
    private usersService: UsersService,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login con usuario y contraseña' })
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Datos del usuario autenticado (para hidratar UI sin guardar info en sessionStorage)',
  })
  async me(@CurrentUser() user: User) {
    // Re-fetch fresco del repo: el `user` del JWT puede ser stale
    // (campos que cambiaron tras la emisión del token).
    const fresh = await this.usersService.findById(user.id);
    return {
      id: fresh.id,
      username: fresh.username,
      status: fresh.status,
      role: fresh.role,
      avatarUrl: fresh.avatarUrl ?? null,
      firstName: fresh.firstName ?? null,
      lastName: fresh.lastName ?? null,
      email: fresh.email ?? null,
      phone: fresh.phone ?? null,
      bio: fresh.bio ?? null,
    };
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cambiar la contraseña del usuario autenticado' })
  async changePassword(
    @CurrentUser() user: User,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user.id, dto);
  }

  @Put('me/profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Actualizar datos personales del usuario autenticado (firstName, lastName, email, phone, bio)',
  })
  async updateProfile(
    @CurrentUser() user: User,
    @Body() dto: UpdateProfileDto,
  ) {
    const updated = await this.usersService.updateOwnProfile(user.id, dto, {
      id: user.id,
      username: user.username,
    });
    return {
      id: updated.id,
      username: updated.username,
      status: updated.status,
      role: updated.role,
      avatarUrl: updated.avatarUrl ?? null,
      firstName: updated.firstName ?? null,
      lastName: updated.lastName ?? null,
      email: updated.email ?? null,
      phone: updated.phone ?? null,
      bio: updated.bio ?? null,
    };
  }

  @Post('me/avatar')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Subir/reemplazar foto de perfil' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }),
  )
  async uploadAvatar(
    @CurrentUser() user: User,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.avatarService.processAndStore(user.id, file);
  }

  @Delete('me/avatar')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Quitar la foto de perfil' })
  async removeAvatar(@CurrentUser() user: User): Promise<void> {
    await this.avatarService.removeAvatar(user.id);
  }
}
