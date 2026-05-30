import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CreateTaskRequest,
  Task,
  UpdateTaskRequest,
} from '../../shared/models';
import { API_BASE } from '../../core/services/api-base';

@Injectable({ providedIn: 'root' })
export class TasksService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE}/tasks`;

  /**
   * Lista tareas. Si se pasa projectId, filtra por proyecto.
   * El backend solo devuelve tareas en estado Pendiente.
   */
  list(projectId?: string): Observable<Task[]> {
    let params = new HttpParams();
    if (projectId) {
      params = params.set('projectId', projectId);
    }
    return this.http.get<Task[]>(this.endpoint, { params });
  }

  getById(id: string): Observable<Task> {
    return this.http.get<Task>(`${this.endpoint}/${id}`);
  }

  create(payload: CreateTaskRequest): Observable<Task> {
    return this.http.post<Task>(this.endpoint, payload);
  }

  update(id: string, payload: UpdateTaskRequest): Observable<Task> {
    return this.http.put<Task>(`${this.endpoint}/${id}`, payload);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }
}
