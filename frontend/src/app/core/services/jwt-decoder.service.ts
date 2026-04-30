import { Injectable } from '@angular/core';
import { JwtPayload } from '../../shared/models';

/**
 * Decodifica un JWT sin verificar firma. Solo lee el payload.
 * Útil para extraer claims (sub, role) en el cliente.
 *
 * IMPORTANTE: la verificación de firma sigue siendo responsabilidad del backend.
 * Este servicio existe únicamente para que la UI pueda reaccionar al rol y a la
 * expiración sin hacer un round-trip al servidor.
 */
@Injectable({ providedIn: 'root' })
export class JwtDecoderService {
  decode<T = JwtPayload>(token: string): T | null {
    try {
      const [, payload] = token.split('.');
      if (!payload) return null;

      const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
      const json = atob(padded);
      return JSON.parse(json) as T;
    } catch {
      return null;
    }
  }

  isExpired(token: string): boolean {
    const payload = this.decode<JwtPayload>(token);
    if (!payload?.exp) return true;
    return payload.exp * 1000 < Date.now();
  }
}
