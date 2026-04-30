import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { API_BASE } from './api-base';
import { AuthService } from './auth.service';

export interface AvatarUploadResponse {
  avatarUrl: string;
}

@Injectable({ providedIn: 'root' })
export class AvatarService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  upload(file: File): Observable<AvatarUploadResponse> {
    const form = new FormData();
    form.append('file', file);
    return this.http
      .post<AvatarUploadResponse>(`${API_BASE}/auth/me/avatar`, form)
      .pipe(
        tap((res) => this.auth.patchUser({ avatarUrl: res.avatarUrl })),
      );
  }

  remove(): Observable<void> {
    return this.http
      .delete<void>(`${API_BASE}/auth/me/avatar`)
      .pipe(tap(() => this.auth.patchUser({ avatarUrl: null })));
  }
}
