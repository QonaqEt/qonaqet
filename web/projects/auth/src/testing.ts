import type { AuthTokensDto, MeDto } from '@qonaqet/api-client';

/** Testlər üçün köməkçilər (yalnız spec fayllarında istifadə olunur). */
export function tokens(overrides: Partial<AuthTokensDto> = {}, now = Date.now()): AuthTokensDto {
  return {
    accessToken: 'access-1',
    accessTokenExpiresAt: new Date(now + 15 * 60_000).toISOString(),
    refreshToken: 'refresh-1',
    refreshTokenExpiresAt: new Date(now + 30 * 86_400_000).toISOString(),
    ...overrides,
  };
}

export function me(roles: MeDto['roles'], overrides: Partial<MeDto> = {}): MeDto {
  return { id: 'u-1', email: 'leyla@example.az', firstName: 'Leyla', roles, profileCompleted: true, ...overrides };
}

export const STORAGE_KEY = 'qn.test.session';
