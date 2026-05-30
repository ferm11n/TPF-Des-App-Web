import { Readable, Writable } from 'stream';
import { Response } from 'express';
import { CsvExportService } from './csv-export.service';

function fakeStreamBuilder(rows: Record<string, unknown>[]) {
  return {
    stream: jest.fn().mockResolvedValue(
      Readable.from(rows, { objectMode: true }),
    ),
  };
}

/**
 * Mock de Express.Response como Writable real para que `pipeline()` finalice.
 */
function fakeResponse() {
  const chunks: Buffer[] = [];
  const headers: Record<string, string> = {};

  const writable = new Writable({
    write(chunk: any, _enc, cb) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      cb();
    },
  });

  const res = writable as unknown as Response & {
    _chunks: () => string;
    _ended: () => boolean;
    _headers: () => Record<string, string>;
  };

  (res as any).setHeader = (name: string, value: string) => {
    headers[name] = value;
  };
  (res as any).headersSent = false;
  (res as any).flushHeaders = () => {};

  (res as any)._chunks = () =>
    Buffer.concat(chunks).toString('utf8');
  (res as any)._ended = () => writable.writableEnded;
  (res as any)._headers = () => headers;

  return res;
}

describe('CsvExportService', () => {
  let service: CsvExportService;

  beforeEach(() => {
    service = new CsvExportService();
  });

  it('escribe la fila de header y los datos en orden', async () => {
    const builder = fakeStreamBuilder([
      { id: '1', name: 'Acme' },
      { id: '2', name: 'Globex' },
    ]);
    const res = fakeResponse();

    await service.streamCsv({
      response: res,
      filename: 'clientes.csv',
      columns: [
        { key: 'id', header: 'ID' },
        { key: 'name', header: 'Nombre' },
      ],
      queryBuilder: builder as any,
    });

    const body = (res as any)._chunks();
    // El primer chunk es el BOM UTF-8 (para que Excel detecte el encoding)
    expect(body.startsWith('﻿')).toBe(true);
    // Después del BOM, viene la fila de headers
    expect(body.replace('﻿', '').split('\n')[0]).toBe('ID,Nombre');
    expect(body).toContain('1,Acme');
    expect(body).toContain('2,Globex');
  });

  it('aplica los headers HTTP correctos', async () => {
    const builder = fakeStreamBuilder([{ id: '1', name: 'X' }]);
    const res = fakeResponse();

    await service.streamCsv({
      response: res,
      filename: 'export.csv',
      columns: [
        { key: 'id', header: 'ID' },
        { key: 'name', header: 'Nombre' },
      ],
      queryBuilder: builder as any,
    });

    const headers = (res as any)._headers();
    expect(headers['Content-Type']).toContain('text/csv');
    expect(headers['Content-Type']).toContain('charset=utf-8');
    expect(headers['Content-Disposition']).toContain('attachment');
    expect(headers['Content-Disposition']).toContain('export.csv');
  });

  it('aplica un transformer si se provee (ej. flatten de relaciones)', async () => {
    const builder = fakeStreamBuilder([
      { id: '1', client: { name: 'Acme' } },
      { id: '2', client: null },
    ]);
    const res = fakeResponse();

    await service.streamCsv({
      response: res,
      filename: 'projects.csv',
      columns: [
        { key: 'id', header: 'ID' },
        { key: 'clientName', header: 'Cliente' },
      ],
      queryBuilder: builder as any,
      transform: (row: any) => ({
        id: row.id,
        clientName: row.client?.name ?? '',
      }),
    });

    const body = (res as any)._chunks();
    expect(body).toContain('1,Acme');
    expect(body).toContain('2,');
  });

  it('cierra el response al terminar el stream', async () => {
    const builder = fakeStreamBuilder([{ id: '1', name: 'X' }]);
    const res = fakeResponse();

    await service.streamCsv({
      response: res,
      filename: 'x.csv',
      columns: [
        { key: 'id', header: 'ID' },
        { key: 'name', header: 'Nombre' },
      ],
      queryBuilder: builder as any,
    });

    expect((res as any)._ended()).toBe(true);
  });

  it('escapa correctamente comillas, comas y saltos de línea', async () => {
    const builder = fakeStreamBuilder([
      { id: '1', name: 'Empresa, S.A.' },
      { id: '2', name: 'Con "comillas"' },
      { id: '3', name: 'Con\nsalto' },
    ]);
    const res = fakeResponse();

    await service.streamCsv({
      response: res,
      filename: 'x.csv',
      columns: [
        { key: 'id', header: 'ID' },
        { key: 'name', header: 'Nombre' },
      ],
      queryBuilder: builder as any,
    });

    const body = (res as any)._chunks();
    // Comas → entrecomillado
    expect(body).toContain('"Empresa, S.A."');
    // Comillas → escapadas con doble comilla
    expect(body).toContain('"Con ""comillas"""');
    // Salto de línea → entrecomillado
    expect(body).toContain('"Con\nsalto"');
  });
});
