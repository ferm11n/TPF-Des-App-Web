import { Module, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import * as path from 'path';
import { STORAGE_SERVICE } from './storage.types';
import { LocalStorageService } from './local-storage.service';
import { R2StorageService } from './r2-storage.service';

const logger = new Logger('StorageModule');

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: STORAGE_SERVICE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const driver = (config.get<string>('STORAGE_DRIVER') ?? 'r2').toLowerCase();
        if (driver === 'local') {
          const appUrl = config.get<string>('APP_PUBLIC_URL') ?? 'http://localhost:3000';
          logger.log(`Storage driver: local (root=uploads/, base=${appUrl}/uploads)`);
          return new LocalStorageService({
            rootDir: path.resolve(process.cwd(), 'uploads'),
            publicBaseUrl: `${appUrl}/uploads`,
          });
        }
        if (driver === 'r2') {
          const endpoint = config.get<string>('R2_ENDPOINT');
          const bucket = config.get<string>('R2_BUCKET');
          const publicUrl = config.get<string>('R2_PUBLIC_URL');
          const accessKeyId = config.get<string>('R2_ACCESS_KEY_ID');
          const secretAccessKey = config.get<string>('R2_SECRET_ACCESS_KEY');
          if (!endpoint || !bucket || !publicUrl || !accessKeyId || !secretAccessKey) {
            throw new Error(
              'STORAGE_DRIVER=r2 requires R2_ENDPOINT, R2_BUCKET, R2_PUBLIC_URL, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY',
            );
          }
          logger.log(`Storage driver: r2 (bucket=${bucket})`);
          return new R2StorageService({
            endpoint,
            bucket,
            publicUrl,
            accessKeyId,
            secretAccessKey,
          });
        }
        throw new Error(`Unknown STORAGE_DRIVER: ${driver}`);
      },
    },
  ],
  exports: [STORAGE_SERVICE],
})
export class StorageModule {}
