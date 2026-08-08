import type { AuthenticatedUserSummary } from '../../types/auth.types.js';
import type { UserRecord } from './user.types.js';

export const toUserSummary = (user: UserRecord): AuthenticatedUserSummary => ({
  id: user._id.toString(),
  firstName: user.firstName,
  lastName: user.lastName,
  displayName: user.displayName,
  email: user.email ?? null,
  mobileNumber: user.mobileNumber ?? null,
  accountType: user.accountType,
  preferredLanguage: user.preferredLanguage,
  mustChangePassword: user.mustChangePassword,
  organisationId: user.organisationId?.toString() ?? null,
  schoolId: user.schoolId?.toString() ?? null,
  branchId: user.branchId?.toString() ?? null,
});
