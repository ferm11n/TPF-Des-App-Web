import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Client,
  CreateClientRequest,
  PaginatedResponse,
  UpdateClientRequest,
} from '../../shared/models';
import { API_BASE } from '../../core/services/api-base';

export interface ListQuery {
  page?: number;
  limit?: number;
  sort?: string;
  order?: 'ASC' | 'DESC';
  q?: string;
}

@Injectable({ providedIn: 'root' })
export class ClientsService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE}/clients`;

  list(query?: ListQuery): Observable<PaginatedResponse<Client>> {
    let params = new HttpParams();
    if (query?.page) params = params.set('page', String(query.page));
    if (query?.limit) params = params.set('limit', String(query.limit));
    if (query?.sort) params = params.set('sort', query.sort);
    if (query?.order) params = params.set('order', query.order);
    if (query?.q) params = params.set('q', query.q);
    return this.http.get<PaginatedResponse<Client>>(this.endpoint, { params });
  }

  getById(id: string): Observable<Client> {
    return this.http.get<Client>(`${this.endpoint}/${id}`);
  }

  create(payload: CreateClientRequest): Observable<Client> {
    return this.http.post<Client>(this.endpoint, payload);
  }

  update(id: string, payload: UpdateClientRequest): Observable<Client> {
    return this.http.put<Client>(`${this.endpoint}/${id}`, payload);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }
}
