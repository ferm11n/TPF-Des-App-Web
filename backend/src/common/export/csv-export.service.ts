import { Injectable, Logger } from '@nestjs/common';
import { Response } from 'express';
import { stringify } from 'csv-stringify';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';

/**
 * Builder mínimo que necesitamos para hacer stream desde TypeORM.
 * Coincide con lo que devuelve `Repository.createQueryBuilder()`.
 */
export interface StreamableQueryBuilder {
  stream(): Promise<Readable>;
}

export interface CsvColumn<T = any> {
  /** Clave del objeto (después del transform si aplica). */
  key: keyof T & string;
  /** Cabecera visible en el CSV. */
  header: string;
}

export interface StreamCsvOptions<TIn = any, TOut = any> {
  response: Response;
  filename: string;
  columns: CsvColumn<TOut>[];
  queryBuilder: StreamableQueryBuilder;
  /** Aplana relaciones u otra normalización antes de pasar a CSV. */
  transform?: (row: TIn) => TOut;
}

/**
 * Streaming CSV: lee filas del cursor de Postgres vía TypeORM y las escribe
 * en el response a medida que llegan, sin acumular el dataset entero en RAM.
 */
@Injectable()
export class CsvExportService {
  private readonly logger = new Logger(CsvExportService.name);

  async streamCsv<TIn = any, TOut = any>(
    options: StreamCsvOptions<TIn, TOut>,
  ): Promise<void> {
    const { response, filename, columns, queryBuilder, transform } = options;

    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    // Indicar que la respuesta ya está siendo streameada — algunos middlewares
    // (compression) chequean este header para no buffer.
    response.setHeader('X-Accel-Buffering', 'no');

    const stringifier = stringify({
      header: true,
      columns: columns.map((c) => ({ key: c.key, header: c.header })),
      // BOM UTF-8 para que Excel detecte el encoding correctamente.
      bom: true,
      quoted_string: false,
    });

    const dbStream = await queryBuilder.stream();

    // Si el cliente cancela la descarga (cierra el browser), abortamos cursor.
    response.on('close', () => {
      dbStream.destroy();
    });

    let rowCount = 0;
    try {
      // Pipeline: db → (transform opcional) → csv stringify → response
      const { Transform } = require('stream') as typeof import('stream');
      const mapper = new Transform({
        objectMode: true,
        transform: (chunk: any, _enc: any, cb: any) => {
          try {
            rowCount++;
            const out = transform ? transform(chunk) : chunk;
            cb(null, out);
          } catch (err) {
            cb(err as Error);
          }
        },
      });
      await pipeline(dbStream, mapper, stringifier, response, { end: true });
      this.logger.log(`CSV export ${filename}: ${rowCount} filas`);
    } catch (err) {
      this.logger.error('CSV export pipeline failed', err as any);
      // Si los headers ya salieron, no podemos cambiar status, solo cerrar.
      if (!response.headersSent) {
        response.status(500);
      }
      response.end();
      throw err;
    }
  }
}
