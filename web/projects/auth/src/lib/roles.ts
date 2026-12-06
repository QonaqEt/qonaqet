/** Backend-in rolları (CLAUDE.md → users.roles). */
export type Role = 'User' | 'BusinessStaff' | 'BusinessOwner' | 'CorporateUser' | 'BrandUser' | 'Admin';

export function hasAnyRole(userRoles: readonly string[], required: readonly Role[]): boolean {
  return required.some((role) => userRoles.includes(role));
}
