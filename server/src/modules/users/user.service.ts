import { Types, type FilterQuery } from 'mongoose';
import { hashPassword } from '../auth/password.service.js';
import { buildDisplayName, normalizeEmail, normalizeMobileNumber } from '../../utils/normalization.js';
import type { UserRecord } from './user.types.js';
import { userRepository } from './user.repository.js';
import { ApiError } from '../../utils/apiError.js';
import { sessionRepository } from '../sessions/session.repository.js';

export const createStaffUser = async (input: Record<string, string | undefined>, createdBy: string) => {
  const passwordHash = await hashPassword(input.temporaryPassword as string);
  return userRepository.create({
    firstName: input.firstName,
    lastName: input.lastName,
    displayName: buildDisplayName(input.firstName!, input.lastName!),
    email: input.email,
    normalizedEmail: normalizeEmail(input.email!),
    ...(input.mobileNumber ? { mobileNumber: input.mobileNumber, normalizedMobileNumber: normalizeMobileNumber(input.mobileNumber) } : {}),
    passwordHash,
    accountType: 'staff',
    status: 'active',
    preferredLanguage: input.preferredLanguage as UserRecord['preferredLanguage'],
    mustChangePassword: true,
    ...(input.organisationId ? { organisationId: new Types.ObjectId(input.organisationId) } : {}),
    ...(input.schoolId ? { schoolId: new Types.ObjectId(input.schoolId) } : {}),
    ...(input.branchId ? { branchId: new Types.ObjectId(input.branchId) } : {}),
    createdBy: new Types.ObjectId(createdBy),
    isDeleted: false,
  });
};

export const listUsers = (query: { page: number; limit: number; search?: string; status?: string }, accessFilter: FilterQuery<UserRecord>) => {
  const filter: FilterQuery<UserRecord> = { ...accessFilter };
  if (query.status) filter.status = query.status;
  if (query.search) filter.$or = [{ displayName: { $regex: query.search, $options: 'i' } }, { email: { $regex: query.search, $options: 'i' } }, { mobileNumber: { $regex: query.search, $options: 'i' } }];
  return userRepository.findMany(filter, query.page, query.limit);
};

export const changeUserStatus = async (userId: string, status: UserRecord['status'], updatedBy: string) => {
  const user = await userRepository.updateById(userId, { status, updatedBy: new Types.ObjectId(updatedBy) });
  if (!user) throw new ApiError(404, 'User was not found');
  if (status !== 'active') await sessionRepository.revokeAllForUser(userId, 'account_deactivated');
  return user;
};
