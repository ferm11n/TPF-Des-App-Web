import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { API_BASE } from './api-base';

/**
 * Descarga un archivo CSV desde un endpoint del backend.
 *
 * Hace `GET` con `responseType: 'blob'`, crea una URL temporal con
 * `URL.createObjectURL` y dispara la descarga en un `<a>` programático.
 */
@Injectable({ providedIn: 'root' })
export class ExportService {
  private readonly http = inject(HttpClient);

  /**
   * @param resource — `clients`, `projects`, `tasks`
   * @param filename — nombre sugerido cuando el browser guarda el archivo
   */
  downloadCsv(resource: string, filename: string): Observable<Blob> {
    return this.http
      .get(`${API_BASE}/${resource}/export`, { responseType: 'blob' })
      .pipe(
        tap((blob) => this.triggerDownload(blob, filename)),
      );
  }

  private triggerDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Liberar memoria — el browser ya descargó el archivo
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
