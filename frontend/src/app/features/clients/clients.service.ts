import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Client,
  CreateClientRequest,
  UpdateClientRequest,
} from '../../shared/models';
import { API_BASE } from '../../core/services/api-base';

@Injectable({ providedIn: 'root' })
export class ClientsService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE}/clients`;

  list(): Observable<Client[]> {
    return this.http.get<Client[]>(this.endpoint);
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
