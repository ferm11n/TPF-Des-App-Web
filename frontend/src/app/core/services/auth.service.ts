import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap, map } from 'rxjs/operators';
import { User, AuthResponse, LoginRequest } from '@/app/shared/models';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private currentUserSubject: BehaviorSubject<User | null>;
  public currentUser$: Observable<User | null>;

  private tokenSubject: BehaviorSubject<string | null>;
  public token$: Observable<string | null>;

  constructor(private apiService: ApiService) {
    this.currentUserSubject = new BehaviorSubject<User | null>(
      this.getUserFromLocalStorage(),
    );
    this.currentUser$ = this.currentUserSubject.asObservable();

    this.tokenSubject = new BehaviorSubject<string | null>(
      this.getTokenFromLocalStorage(),
    );
    this.token$ = this.tokenSubject.asObservable();
  }

  get currentUserValue(): User | null {
    return this.currentUserSubject.value;
  }

  get token(): string | null {
    return this.tokenSubject.value;
  }

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.apiService.login(credentials).pipe(
      tap((response) => {
        this.setUser(response.user);
        this.setToken(response.access_token);
      }),
    );
  }

  logout(): void {
    this.setUser(null);
    this.setToken(null);
  }

  setUser(user: User | null): void {
    if (user) {
      localStorage.setItem('user', JSON.stringify(user));
      this.currentUserSubject.next(user);
    } else {
      localStorage.removeItem('user');
      this.currentUserSubject.next(null);
    }
  }

  setToken(token: string | null): void {
    if (token) {
      localStorage.setItem('token', token);
      this.tokenSubject.next(token);
    } else {
      localStorage.removeItem('token');
      this.tokenSubject.next(null);
    }
  }

  isAuthenticated(): Observable<boolean> {
    return this.currentUser$.pipe(map((user) => user !== null));
  }

  private getUserFromLocalStorage(): User | null {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  }

  private getTokenFromLocalStorage(): string | null {
    return localStorage.getItem('token');
  }

  hasRole(role: string | string[]): boolean {
    const user = this.currentUserValue;
    if (!user) return false;

    if (Array.isArray(role)) {
      return role.includes(user.role);
    }
    return user.role === role;
  }
}
