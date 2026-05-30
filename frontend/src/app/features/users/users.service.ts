import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CreateUserRequest,
  UpdateUserRequest,
  User,
  UserStatus,
} from '../../shared/models';
import { API_BASE } from '../../core/services/api-base';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE}/users`;

  list(): Observable<User[]> {
    return this.http.get<User[]>(this.endpoint);
  }

  getById(id: string): Observable<User> {
    return this.http.get<User>(`${this.endpoint}/${id}`);
  }

  create(payload: CreateUserRequest): Observable<User> {
    return this.http.post<User>(this.endpoint, payload);
  }

  update(id: string, payload: UpdateUserRequest): Observable<User> {
    return this.http.put<User>(`${this.endpoint}/${id}`, payload);
  }

  /**
   * El backend no expone DELETE para usuarios. La baja se hace cambiando status.
   */
  deactivate(id: string): Observable<User> {
    return this.update(id, { status: UserStatus.INACTIVE });
  }
}
