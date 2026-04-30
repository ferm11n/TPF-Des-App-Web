export interface PutObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
  cacheControl?: string;
}

export interface PutObjectResult {
  key: string;
  publicUrl: string;
}

export interface StorageService {
  put(input: PutObjectInput): Promise<PutObjectResult>;
  remove(key: string): Promise<void>;
  keyFromUrl(url: string): string | null;
}

export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');
