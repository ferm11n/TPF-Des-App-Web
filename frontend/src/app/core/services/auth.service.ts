import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Router } from '@angular/router';
import {
  AuthResponse,
  AuthUser,
  ChangePasswordRequest,
  JwtPayload,
  LoginRequest,
  RoleAllowed,
  UpdateProfileRequest,
  UserRole,
} from '../../shared/models';
import { API_BASE } from './api-base';
import { JwtDecoderService } from './jwt-decoder.service';

const STORAGE_TOKEN = 'atlas.token';
const STORAGE_USER = 'atlas.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly jwt = inject(JwtDecoderService);

  // Estado reactivo con signals (Angular 17+)
  private readonly _token = signal<string | null>(this.readToken());
  private readonly _user = signal<AuthUser | null>(this.readUser());

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => {
    const t = this._token();
    return !!t && !this.jwt.isExpired(t);
  });
  readonly role = computed<UserRole | null>(() => this._user()?.role ?? null);

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${API_BASE}/auth/login`, credentials)
      .pipe(
        tap((response) => {
          this.setSession(response.access_token, response.user);
        }),
      );
  }

  changePassword(payload: ChangePasswordRequest): Observable<{ success: boolean }> {
    return this.http.post<{ success: boolean }>(
      `${API_BASE}/auth/change-password`,
      payload,
    );
  }

  /**
   * Self-service: actualiza datos personales del usuario logueado.
   * En éxito patchea el signal user para que toda la UI reaccione sin re-login.
   */
  updateProfile(payload: UpdateProfileRequest): Observable<AuthUser> {
    return this.http
      .put<AuthUser>(`${API_BASE}/auth/me/profile`, payload)
      .pipe(
        tap((updatedUser) => {
          this.patchUser(updatedUser);
        }),
      );
  }

  logout(redirect = true): void {
    localStorage.removeItem(STORAGE_TOKEN);
    localStorage.removeItem(STORAGE_USER);
    this._token.set(null);
    this._user.set(null);
    if (redirect) {
      this.router.navigate(['/auth/login']);
    }
  }

  hasRole(allowed: RoleAllowed): boolean {
    const role = this.role();
    if (!role) return false;
    return Array.isArray(allowed) ? allowed.includes(role) : role === allowed;
  }

  /**
   * Aplica un parche al usuario en memoria + localStorage.
   * Útil para que cambios self-service (ej. avatarUrl tras subir foto)
   * propaguen a toda la UI sin re-login.
   */
  patchUser(patch: Partial<AuthUser>): void {
    const current = this._user();
    if (!current) return;
    const next: AuthUser = { ...current, ...patch };
    localStorage.setItem(STORAGE_USER, JSON.stringify(next));
    this._user.set(next);
  }

  /**
   * Sincroniza usuario y token en memoria + storage.
   * Si el response.user no trae role, lo extraemos del JWT.
   */
  private setSession(token: string, user: AuthUser): void {
    const enrichedUser: AuthUser = {
      ...user,
      role: user.role ?? this.extractRoleFromToken(token),
    };
    localStorage.setItem(STORAGE_TOKEN, token);
    localStorage.setItem(STORAGE_USER, JSON.stringify(enrichedUser));
    this._token.set(token);
    this._user.set(enrichedUser);
  }

  private extractRoleFromToken(token: string): UserRole {
    const payload = this.jwt.decode<JwtPayload>(token);
    return payload?.role ?? UserRole.USER;
  }

  private readToken(): string | null {
    const token = localStorage.getItem(STORAGE_TOKEN);
    if (!token) return null;
    if (this.jwt.isExpired(token)) {
      localStorage.removeItem(STORAGE_TOKEN);
      localStorage.removeItem(STORAGE_USER);
      return null;
    }
    return token;
  }

  private readUser(): AuthUser | null {
    const raw = localStorage.getItem(STORAGE_USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }
}
