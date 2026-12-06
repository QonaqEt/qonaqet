import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthApi, MeApi, type AuthTokensDto, type MeDto, type OtpVerifiedDto } from '@qonaqet/api-client';
import { Observable, catchError, finalize, firstValueFrom, map, of, shareReplay, tap, throwError } from 'rxjs';
import { AUTH_CONFIG } from './config';
import { hasAnyRole, type Role } from './roles';
import { TokenStore } from './token-store';

/** Sessiya vəziyyəti (signals) və email + OTP girişi. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly authApi = inject(AuthApi);
  private readonly meApi = inject(MeApi);
  private readonly store = inject(TokenStore);
  private readonly router = inject(Router);
  private readonly config = inject(AUTH_CONFIG);

  private readonly tokens = signal<AuthTokensDto | null>(this.store.read());
  private readonly me = signal<MeDto | null>(null);
  private refreshing: Observable<AuthTokensDto> | null = null;

  readonly isAuthenticated = computed(() => this.tokens() !== null);
  readonly user = this.me.asReadonly();
  readonly roles = computed<readonly string[]>(() => this.me()?.roles ?? []);

  get accessToken(): string | null {
    return this.tokens()?.accessToken ?? null;
  }

  /** Access token bitib və ya bitmək üzrədir (refreshSkewMs). */
  accessTokenExpiring(now = Date.now()): boolean {
    const tokens = this.tokens();
    if (!tokens) return false;
    return new Date(tokens.accessTokenExpiresAt).getTime() - this.config.refreshSkewMs <= now;
  }

  hasAnyRole(required: readonly Role[]): boolean {
    return required.length === 0 || hasAnyRole(this.roles(), required);
  }

  sendOtp(email: string): Promise<void> {
    return firstValueFrom(this.authApi.sendOtp({ email: email.trim() }).pipe(map(() => undefined)));
  }

  async verifyOtp(email: string, code: string): Promise<OtpVerifiedDto> {
    const result = await firstValueFrom(this.authApi.verifyOtp({ email: email.trim(), code: code.trim() }));
    this.setTokens(result.tokens);
    await this.loadUser(true);
    return result;
  }

  /** Cari istifadəçi (`GET me`); bir dəfə yüklənir. */
  async loadUser(force = false): Promise<MeDto | null> {
    if (!this.isAuthenticated()) return null;
    if (this.me() && !force) return this.me();
    try {
      const me = await firstValueFrom(this.meApi.get());
      this.me.set(me);
      return me;
    } catch (error) {
      // 401 və ya uğursuz refresh: sessiya artıq bağlanıb (AuthService.endSession).
      if (!this.isAuthenticated() || (error instanceof HttpErrorResponse && error.status === 401)) return null;
      throw error;
    }
  }

  async updateFirstName(firstName: string): Promise<void> {
    await firstValueFrom(this.meApi.update({ firstName: firstName.trim() }));
    await this.loadUser(true);
  }

  /**
   * Refresh token rotasiyası. Eyni anda gələn sorğular tək refresh-i paylaşır.
   * Uğursuz olarsa sessiya bağlanır və login-ə yönləndirilir.
   */
  refresh(): Observable<AuthTokensDto> {
    const current = this.tokens();
    if (!current) return throwError(() => new Error('sessiya yoxdur'));
    this.refreshing ??= this.authApi.refresh({ refreshToken: current.refreshToken }).pipe(
      tap((tokens) => this.setTokens(tokens)),
      catchError((error: unknown) => {
        this.endSession(true);
        return throwError(() => error);
      }),
      finalize(() => (this.refreshing = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshing;
  }

  async logout(): Promise<void> {
    const current = this.tokens();
    if (current) {
      await firstValueFrom(this.authApi.logout({ refreshToken: current.refreshToken }).pipe(catchError(() => of(undefined))));
    }
    this.endSession(false);
  }

  /** Sessiyanı təmizləyir; `expired` olanda cari ünvan `returnUrl` kimi saxlanır. */
  endSession(expired: boolean): void {
    this.store.clear();
    this.tokens.set(null);
    this.me.set(null);
    // Naviqasiya gedirsə (guard daxilində) hədəf ünvan, yoxsa cari ünvan.
    const pending = this.router.currentNavigation()?.extractedUrl;
    const returnUrl = expired ? (pending ? this.router.serializeUrl(pending) : this.router.url) : undefined;
    void this.router.navigate([this.config.loginPath], {
      queryParams: returnUrl && returnUrl !== '/' && !returnUrl.startsWith(this.config.loginPath) ? { returnUrl } : {},
    });
  }

  private setTokens(tokens: AuthTokensDto): void {
    this.store.write(tokens);
    this.tokens.set(tokens);
  }
}
