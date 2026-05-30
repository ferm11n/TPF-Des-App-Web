import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import {
  STORAGE_SERVICE,
  StorageService,
} from '../../common/storage/storage.types';
import { UsersService } from '../users/users.service';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 2 * 1024 * 1024;

@Injectable()
export class AvatarService {
  private readonly logger = new Logger(AvatarService.name);

  constructor(
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
    private readonly usersService: UsersService,
    private readonly config: ConfigService,
  ) {}

  async processAndStore(
    userId: string,
    file: { mimetype: string; size: number; buffer: Buffer } | undefined,
  ): Promise<{ avatarUrl: string }> {
    if (!file) {
      throw new BadRequestException('No se recibió archivo');
    }
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw new BadRequestException(
        'Formato no soportado. Usá JPEG, PNG o WebP.',
      );
    }
    if (file.size > MAX_BYTES) {
      throw new BadRequestException('El archivo supera los 2 MB.');
    }

    const processed = await sharp(file.buffer)
      .rotate()
      .resize(256, 256, { fit: 'cover' })
      .webp({ quality: 82 })
      .toBuffer();

    const key = `avatars/${userId}/${randomUUID()}.webp`;

    const previous = await this.usersService.findById(userId);
    const oldUrl = previous.avatarUrl ?? null;

    const result = await this.storage.put({
      key,
      body: processed,
      contentType: 'image/webp',
    });

    await this.usersService.updateAvatarUrl(userId, result.publicUrl);

    if (oldUrl) {
      this.bestEffortRemove(oldUrl);
    }

    return { avatarUrl: result.publicUrl };
  }

  async removeAvatar(userId: string): Promise<void> {
    const user = await this.usersService.findById(userId);
    const url = user.avatarUrl;
    if (!url) return;

    this.bestEffortRemove(url);
    await this.usersService.updateAvatarUrl(userId, null);
  }

  private bestEffortRemove(url: string): void {
    if (!this.isOwnedUrl(url)) {
      this.logger.warn(`Skip remove: URL externa al storage configurado (${url})`);
      return;
    }
    const key = this.storage.keyFromUrl(url);
    if (!key) {
      this.logger.warn(`Skip remove: no pude extraer key de ${url}`);
      return;
    }
    void this.storage
      .remove(key)
      .then(() => this.logger.log(`removed old key ${key}`))
      .catch((err) =>
        this.logger.warn(`Failed to remove old key ${key}: ${err?.message}`),
      );
  }

  private isOwnedUrl(url: string): boolean {
    const driver = (this.config.get<string>('STORAGE_DRIVER') ?? 'r2').toLowerCase();
    if (driver === 'r2') {
      const base = this.config.get<string>('R2_PUBLIC_URL');
      return !!base && url.startsWith(`${base}/`);
    }
    if (driver === 'local') {
      const base = this.config.get<string>('APP_PUBLIC_URL') ?? 'http://localhost:3000';
      return url.startsWith(`${base}/uploads/`);
    }
    return false;
  }
}
