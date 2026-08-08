export const PERMISSION_SCOPES = [
  'own',
  'assigned_students',
  'assigned_division',
  'assigned_classes',
  'assigned_standards',
  'complete_branch',
  'complete_school',
  'all_branches',
  'platform',
] as const;

export type PermissionScope = (typeof PERMISSION_SCOPES)[number];
