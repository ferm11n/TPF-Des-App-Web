import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CreateProjectRequest,
  Project,
  ProjectStatus,
  UpdateProjectRequest,
} from '../../shared/models';
import { API_BASE } from '../../core/services/api-base';

@Injectable({ providedIn: 'root' })
export class ProjectsService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE}/projects`;

  list(): Observable<Project[]> {
    return this.http.get<Project[]>(this.endpoint);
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
