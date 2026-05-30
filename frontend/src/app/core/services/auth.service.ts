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
  UserStatus,
} from '../../shared/models';
import { API_BASE } from './api-base';
import { JwtDecoderService } from './jwt-decoder.service';

/**
 * El JWT vive SOLO en sessionStorage (no localStorage). Eso lo limita al
 * tab actual y se borra al cerrar el navegador. NO guardamos info del user
 * en storage (ni siquiera id/role) — todo lo que necesitamos lo decodeamos
 * del JWT al boot, y para campos extra (firstName, avatar, email) se
 * dispara un GET /auth/me que pobla el signal en memoria.
 */
const STORAGE_TOKEN = 'atlas.token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly jwt = inject(JwtDecoderService);

  private readonly _token = signal<string | null>(this.readToken());
  private readonly _user = signal<AuthUser | null>(
    this.bootstrapUserFromToken(this._token()),
  );

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => {
    const t = this._token();
    return !!t && !this.jwt.isExpired(t);
  });
  readonly role = computed<UserRole | null>(() => this._user()?.role ?? null);

  constructor() {
    // Si arrancamos con un token válido, hidratar el resto del user desde
    // GET /auth/me — los campos extra (firstName, avatar, email, etc.)
    // no viajan en el JWT.
    if (this._token() && this._user()) {
      this.refreshMe().subscribe({ error: () => this.logout() });
    }
  }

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
   * En éxito patchea el signal user (en memoria) para que toda la UI
   * reaccione sin re-login. NUNCA toca el storage.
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

  /** Refetch del user actual desde el backend. Pobla el signal en memoria. */
  refreshMe(): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${API_BASE}/auth/me`).pipe(
      tap((u) => this._user.set(u)),
    );
  }

  logout(redirect = true): void {
    sessionStorage.removeItem(STORAGE_TOKEN);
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
   * Aplica un parche al usuario en memoria. Solo signal — no storage.
   * Útil para que cambios self-service (avatar, profile) propaguen sin
   * re-login.
   */
  patchUser(patch: Partial<AuthUser>): void {
    const current = this._user();
    if (!current) return;
    const next: AuthUser = { ...current, ...patch };
    this._user.set(next);
  }

  /**
   * Setea el token (sessionStorage) y el user inicial en memoria.
   * El user del response es el de login — la memoria queda con todo,
   * el storage solo con el token.
   */
  private setSession(token: string, user: AuthUser): void {
    sessionStorage.setItem(STORAGE_TOKEN, token);
    this._token.set(token);
    this._user.set({
      ...user,
      role: user.role ?? this.extractRoleFromToken(token),
    });
  }

  private extractRoleFromToken(token: string): UserRole {
    const payload = this.jwt.decode<JwtPayload>(token);
    return payload?.role ?? UserRole.USER;
  }

  /**
   * Si hay un JWT válido en sessionStorage, decodea el mínimo para
   * armar un `AuthUser` placeholder (id/username/role). El resto de
   * campos los carga el constructor con GET /auth/me.
   */
  private bootstrapUserFromToken(token: string | null): AuthUser | null {
    if (!token) return null;
    const payload = this.jwt.decode<JwtPayload>(token);
    if (!payload) return null;
    return {
      id: payload.sub,
      username: payload.username,
      role: payload.role ?? UserRole.USER,
      // Estos quedan como placeholder hasta que el GET /auth/me responda.
      status: UserStatus.ACTIVE,
    };
  }

  private readToken(): string | null {
    const token = sessionStorage.getItem(STORAGE_TOKEN);
    if (!token) return null;
    if (this.jwt.isExpired(token)) {
      sessionStorage.removeItem(STORAGE_TOKEN);
      return null;
    }
    return token;
  }
}
