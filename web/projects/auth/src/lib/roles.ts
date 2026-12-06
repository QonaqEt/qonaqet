import type { Role } from '@qonaqet/api-client';

/** Backend-in rolları (OpenAPI-dan generasiya olunan `Role`). */
export type { Role };

export function hasAnyRole(userRoles: readonly string[], required: readonly Role[]): boolean {
  return required.some((role) => userRoles.includes(role));
}
