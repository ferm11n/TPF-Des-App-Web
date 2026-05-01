import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CreateMilestoneRequest,
  Milestone,
  UpdateMilestoneRequest,
} from '../../shared/models';
import { API_BASE } from '../../core/services/api-base';

@Injectable({ providedIn: 'root' })
export class MilestonesService {
  private readonly http = inject(HttpClient);

  listByProject(projectId: string): Observable<Milestone[]> {
    return this.http.get<Milestone[]>(
      `${API_BASE}/projects/${projectId}/milestones`,
    );
  }

  create(
    projectId: string,
    payload: CreateMilestoneRequest,
  ): Observable<Milestone> {
    return this.http.post<Milestone>(
      `${API_BASE}/projects/${projectId}/milestones`,
      payload,
    );
  }

  update(
    id: string,
    payload: UpdateMilestoneRequest,
  ): Observable<Milestone> {
    return this.http.put<Milestone>(`${API_BASE}/milestones/${id}`, payload);
  }

  complete(id: string): Observable<Milestone> {
    return this.http.post<Milestone>(`${API_BASE}/milestones/${id}/complete`, {});
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/milestones/${id}`);
  }
}
