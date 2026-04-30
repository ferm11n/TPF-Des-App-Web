import { R2StorageService } from './r2-storage.service';
import {
  PutObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';

const sendMock = jest.fn();

jest.mock('@aws-sdk/client-s3', () => {
  const actual = jest.requireActual('@aws-sdk/client-s3');
  return {
    ...actual,
    S3Client: jest.fn().mockImplementation(() => ({ send: sendMock })),
  };
});

describe('R2StorageService', () => {
  const config = {
    endpoint: 'https://account.r2.cloudflarestorage.com',
    bucket: 'atlas-avatars',
    publicUrl: 'https://pub-abc.r2.dev',
    accessKeyId: 'ak',
    secretAccessKey: 'sk',
  };

  let service: R2StorageService;

  beforeEach(() => {
    sendMock.mockReset();
    sendMock.mockResolvedValue(undefined);
    service = new R2StorageService(config);
  });

  it('put envía PutObjectCommand con Bucket/Key/Body/ContentType y default CacheControl', async () => {
    const body = Buffer.from('img-bytes');
    await service.put({
      key: 'avatars/u1/x.webp',
      body,
      contentType: 'image/webp',
    });

    expect(sendMock).toHaveBeenCalledTimes(1);
    const cmd = sendMock.mock.calls[0][0] as PutObjectCommand;
    expect(cmd).toBeInstanceOf(PutObjectCommand);
    expect(cmd.input).toEqual({
      Bucket: 'atlas-avatars',
      Key: 'avatars/u1/x.webp',
      Body: body,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    });
  });

  it('put respeta CacheControl explícito si viene en el input', async () => {
    await service.put({
      key: 'k',
      body: Buffer.alloc(0),
      contentType: 'image/png',
      cacheControl: 'no-cache',
    });
    const cmd = sendMock.mock.calls[0][0] as PutObjectCommand;
    expect(cmd.input.CacheControl).toBe('no-cache');
  });

  it('put devuelve publicUrl construida con R2_PUBLIC_URL/key', async () => {
    const result = await service.put({
      key: 'avatars/u/x.webp',
      body: Buffer.alloc(0),
      contentType: 'image/webp',
    });
    expect(result).toEqual({
      key: 'avatars/u/x.webp',
      publicUrl: 'https://pub-abc.r2.dev/avatars/u/x.webp',
    });
  });

  it('remove envía DeleteObjectCommand con Bucket/Key', async () => {
    await service.remove('avatars/u/old.webp');
    const cmd = sendMock.mock.calls[0][0] as DeleteObjectCommand;
    expect(cmd).toBeInstanceOf(DeleteObjectCommand);
    expect(cmd.input).toEqual({
      Bucket: 'atlas-avatars',
      Key: 'avatars/u/old.webp',
    });
  });

  it('keyFromUrl parsea correctamente y devuelve null si la URL no matchea el prefijo', () => {
    expect(
      service.keyFromUrl('https://pub-abc.r2.dev/avatars/u/x.webp'),
    ).toBe('avatars/u/x.webp');
    expect(service.keyFromUrl('https://otro.example/avatars/x')).toBeNull();
    expect(service.keyFromUrl('https://pub-abc.r2.dev/')).toBeNull();
  });
});
