import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';
import { UsersService } from '../users/users.service';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let usersService: jest.Mocked<UsersService>;

  const buildUser = (overrides: Partial<User> = {}): User =>
    ({
      id: 'user-uuid-1',
      username: 'admin',
      password: '$2b$10$hashedpassword',
      status: UserStatus.ACTIVE,
      role: UserRole.ADMIN,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    } as User);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        {
          provide: UsersService,
          useValue: { findById: jest.fn() },
        },
      ],
    }).compile();

    strategy = module.get(JwtStrategy);
    usersService = module.get(UsersService);
  });

  it('devuelve el usuario cuando está Activo', async () => {
    const user = buildUser();
    usersService.findById.mockResolvedValue(user);

    const result = await strategy.validate({ sub: user.id });

    expect(usersService.findById).toHaveBeenCalledWith(user.id);
    expect(result).toBe(user);
  });

  it('lanza UnauthorizedException si el usuario está en estado Baja', async () => {
    usersService.findById.mockResolvedValue(
      buildUser({ status: UserStatus.INACTIVE }),
    );

    await expect(strategy.validate({ sub: 'user-uuid-1' })).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
