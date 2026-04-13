import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  async login(loginDto: LoginDto) {
    console.log('📝 Intento de login:', loginDto.username);
    
    const user = await this.usersService.findByUsername(loginDto.username);
    console.log('🔍 Usuario encontrado:', user?.username || 'NO ENCONTRADO');

    if (!user) {
        console.log('❌ Usuario no existe');
        throw new UnauthorizedException('Usuario no existe');
    }

    const isMatch = await bcrypt.compare(loginDto.password, user.password);
    console.log('🔐 Contraseña coincide:', isMatch);

    if (!isMatch) {
        console.log('❌ Contraseña incorrecta');
        throw new UnauthorizedException('Invalid credentials');
    }

    const payload = {
        sub: user.id,
        username: user.username,
        role: user.role,
    };

    console.log('✅ Login exitoso para:', user.username);
    
    return {
        access_token: this.jwtService.sign(payload),
        user: {
          id: user.id,
          username: user.username, 
          status: user.status,
        },
    };
  }
}