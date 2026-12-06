import { Injectable, inject } from '@angular/core';
import type { AuthTokensDto } from '@qonaqet/api-client';
import { AUTH_CONFIG } from './config';

/**
 * Sessiya token-lərinin saxlanması. Token-lər heç vaxt loglanmır.
 * Qeyd: veb-də refresh token localStorage-dadır; HttpOnly cookie backend dəyişikliyi tələb edir (E20 təhlükəsizlik baxışı).
 */
@Injectable({ providedIn: 'root' })
export class TokenStore {
  private readonly key = inject(AUTH_CONFIG).storageKey;

  read(): AuthTokensDto | null {
    try {
      const raw = globalThis.localStorage?.getItem(this.key);
      if (!raw) return null;
      const value = JSON.parse(raw) as Partial<AuthTokensDto>;
      return typeof value.accessToken === 'string' && typeof value.refreshToken === 'string' ? (value as AuthTokensDto) : null;
    } catch {
      return null;
    }
  }

  write(tokens: AuthTokensDto): void {
    globalThis.localStorage?.setItem(this.key, JSON.stringify(tokens));
  }

  clear(): void {
    globalThis.localStorage?.removeItem(this.key);
  }
}
