import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { UsersModule } from '../users/users.module';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    UsersModule,
    PassportModule,
    JwtModule.registerAsync({
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: async (ConfigService: ConfigService) => ({
            secret: ConfigService.get<string>('JWT_SECRET') || 'MI-CLAVE-SECRETA',
            signOptions: {
                //seguimos usando el casteo
                expiresIn: (ConfigService.get<string>('JWT_EXPIRATION') ?? '24h') as any,
            },
        }),
    }),
  ],
  providers: [AuthService, JwtStrategy],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
