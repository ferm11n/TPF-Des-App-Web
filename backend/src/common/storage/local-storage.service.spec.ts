import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { LocalStorageService } from './local-storage.service';

describe('LocalStorageService', () => {
  let rootDir: string;
  let service: LocalStorageService;
  const publicBaseUrl = 'http://localhost:3000/uploads';

  beforeEach(async () => {
    rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'local-storage-'));
    service = new LocalStorageService({ rootDir, publicBaseUrl });
  });

  afterEach(async () => {
    await fs.rm(rootDir, { recursive: true, force: true });
  });

  it('put crea el archivo en rootDir y devuelve publicUrl correcta', async () => {
    const result = await service.put({
      key: 'avatars/u1/file.webp',
      body: Buffer.from('contenido'),
      contentType: 'image/webp',
    });

    expect(result).toEqual({
      key: 'avatars/u1/file.webp',
      publicUrl: `${publicBaseUrl}/avatars/u1/file.webp`,
    });
    const written = await fs.readFile(path.join(rootDir, 'avatars/u1/file.webp'));
    expect(written.toString()).toBe('contenido');
  });

  it('put crea recursivamente los directorios intermedios', async () => {
    await service.put({
      key: 'a/b/c/d.bin',
      body: Buffer.from([1, 2, 3]),
      contentType: 'application/octet-stream',
    });
    const stat = await fs.stat(path.join(rootDir, 'a/b/c/d.bin'));
    expect(stat.isFile()).toBe(true);
  });

  it('remove borra el archivo cuando existe', async () => {
    const target = path.join(rootDir, 'x.txt');
    await fs.writeFile(target, 'hi');
    await service.remove('x.txt');
    await expect(fs.access(target)).rejects.toBeDefined();
  });

  it('remove de un archivo inexistente no tira', async () => {
    await expect(service.remove('does-not-exist.bin')).resolves.toBeUndefined();
  });

  it('keyFromUrl extrae el key cuando la URL tiene el prefijo público y null si no', () => {
    expect(service.keyFromUrl(`${publicBaseUrl}/avatars/u/x.webp`)).toBe(
      'avatars/u/x.webp',
    );
    expect(service.keyFromUrl('https://otro.example/avatars/x')).toBeNull();
    expect(service.keyFromUrl(`${publicBaseUrl}/`)).toBeNull();
  });
});
