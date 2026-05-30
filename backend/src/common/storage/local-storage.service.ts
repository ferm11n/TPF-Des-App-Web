import { Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as path from 'path';
import {
  PutObjectInput,
  PutObjectResult,
  StorageService,
} from './storage.types';

export interface LocalStorageConfig {
  rootDir: string;
  publicBaseUrl: string;
}

@Injectable()
export class LocalStorageService implements StorageService {
  private readonly logger = new Logger(LocalStorageService.name);

  constructor(private readonly config: LocalStorageConfig) {}

  async put(input: PutObjectInput): Promise<PutObjectResult> {
    const target = path.join(this.config.rootDir, input.key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, input.body);
    return {
      key: input.key,
      publicUrl: `${this.config.publicBaseUrl}/${input.key}`,
    };
  }

  async remove(key: string): Promise<void> {
    const target = path.join(this.config.rootDir, key);
    try {
      await fs.unlink(target);
    } catch (err: any) {
      if (err?.code === 'ENOENT') return;
      throw err;
    }
  }

  keyFromUrl(url: string): string | null {
    const prefix = `${this.config.publicBaseUrl}/`;
    if (!url.startsWith(prefix)) return null;
    return url.slice(prefix.length) || null;
  }
}
