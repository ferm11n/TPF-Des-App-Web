import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE } from './api-base';
import {
  AuditEntityType,
  AuditLog,
  PaginatedResponse,
} from '../../shared/models';

export interface AuditQuery {
  entityType: AuditEntityType;
  entityId: string;
  page?: number;
  limit?: number;
}

@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly http = inject(HttpClient);

  list(query: AuditQuery): Observable<PaginatedResponse<AuditLog>> {
    let params = new HttpParams()
      .set('entityType', query.entityType)
      .set('entityId', query.entityId);
    if (query.page) params = params.set('page', String(query.page));
    if (query.limit) params = params.set('limit', String(query.limit));
    return this.http.get<PaginatedResponse<AuditLog>>(`${API_BASE}/audit`, {
      params,
    });
  }
}
