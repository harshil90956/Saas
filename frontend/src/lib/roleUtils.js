// Role types and utilities for the Real Estate CRM

export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  ADMIN: "ADMIN",
  MANAGER: "MANAGER",
  AGENT: "AGENT",
};

export function normalizeRole(role) {
  if (!role) return null;
  const r = role.toUpperCase();
  if (Object.values(ROLES).includes(r)) {
    return r;
  }
  return null;
}

export function getRoleRedirectPath(role) {
  switch (role) {
    case ROLES.SUPER_ADMIN:
      return "/super-admin/dashboard";
    case ROLES.ADMIN:
    case ROLES.MANAGER:
    case ROLES.AGENT:
    default:
      return "/dashboard";
  }
}

export function hasAccess(userRole, allowedRoles) {
  if (!userRole || !allowedRoles || allowedRoles.length === 0) return false;
  return allowedRoles.includes(userRole);
}
