import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CreateProjectRequest,
  PaginatedResponse,
  Project,
  ProjectStatus,
  UpdateProjectRequest,
} from '../../shared/models';
import { API_BASE } from '../../core/services/api-base';
import { ListQuery } from '../clients/clients.service';

@Injectable({ providedIn: 'root' })
export class ProjectsService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE}/projects`;

  list(query?: ListQuery): Observable<PaginatedResponse<Project>> {
    let params = new HttpParams();
    if (query?.page) params = params.set('page', String(query.page));
    if (query?.limit) params = params.set('limit', String(query.limit));
    if (query?.sort) params = params.set('sort', query.sort);
    if (query?.order) params = params.set('order', query.order);
    if (query?.q) params = params.set('q', query.q);
    return this.http.get<PaginatedResponse<Project>>(this.endpoint, { params });
  }

  getById(id: string): Observable<Project> {
    return this.http.get<Project>(`${this.endpoint}/${id}`);
  }

  create(payload: CreateProjectRequest): Observable<Project> {
    return this.http.post<Project>(this.endpoint, payload);
  }

  update(id: string, payload: UpdateProjectRequest): Observable<Project> {
    return this.http.put<Project>(`${this.endpoint}/${id}`, payload);
  }

  complete(id: string): Observable<Project> {
    return this.update(id, { status: ProjectStatus.COMPLETED });
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }
}
