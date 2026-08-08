export type AccountType = 'staff' | 'parent' | 'super_admin';
export type PermissionScope = 'own' | 'assigned_students' | 'assigned_division' | 'assigned_classes' | 'assigned_standards' | 'complete_branch' | 'complete_school' | 'all_branches' | 'platform';

export interface AuthUser {
  id: string; firstName: string; lastName: string; displayName: string; email: string | null; mobileNumber: string | null;
  accountType: AccountType; preferredLanguage: 'en' | 'hi' | 'mr'; mustChangePassword: boolean;
  organisationId: string | null; schoolId: string | null; branchId: string | null;
}
export interface PermissionGrant { code: string; scopes: PermissionScope[]; }
export interface RoleAssignment { id: string; roleId: string; roleCode: string; roleName: string; scopeType: PermissionScope; organisationId: string|null; schoolId: string|null; branchId: string|null; academicYearId: string|null; standardIds:string[]; classIds:string[]; divisionIds:string[]; studentIds:string[]; permissions: PermissionGrant[]; }
export interface AuthData { accessToken: string; expiresInSeconds: number; user: AuthUser; permissions: PermissionGrant[]; roleAssignments: RoleAssignment[]; }
export interface SessionItem { id:string; deviceLabel:string; ipAddress:string; userAgent:string; lastUsedAt:string; createdAt:string; expiresAt:string; isCurrent:boolean; }
