import type { FilterQuery, Types, UpdateQuery } from 'mongoose';
import type { AccountType } from '../../enums/auth.enums.js';
import { UserModel } from './user.model.js';
import type { UserRecord } from './user.types.js';

export const userRepository = {
  findForPasswordLogin(identifier: string, accountType: AccountType) {
    return UserModel.findOne({
      accountType,
      isDeleted: false,
      $or: [{ normalizedEmail: identifier }, { normalizedMobileNumber: identifier }],
    }).select('+passwordHash +failedLoginAttempts +lockedUntil +tokenVersion +normalizedEmail +normalizedMobileNumber');
  },
  findParentByMobile(normalizedMobileNumber: string) {
    return UserModel.findOne({ accountType: 'parent', normalizedMobileNumber, isDeleted: false })
      .select('+tokenVersion +normalizedMobileNumber');
  },
  findAuthUserById(userId: Types.ObjectId | string) {
    return UserModel.findOne({ _id: userId, isDeleted: false }).select('+tokenVersion');
  },
  findById(userId: Types.ObjectId | string) {
    return UserModel.findOne({ _id: userId, isDeleted: false });
  },
  findByIdWithPassword(userId: Types.ObjectId | string) {
    return UserModel.findOne({ _id: userId, isDeleted: false }).select('+passwordHash +tokenVersion');
  },
  updateById(userId: Types.ObjectId | string, update: UpdateQuery<UserRecord>) {
    return UserModel.findByIdAndUpdate(userId, update, { new: true, runValidators: true });
  },
  create(data: Partial<UserRecord>) {
    return UserModel.create(data);
  },
  async findMany(filter: FilterQuery<UserRecord>, page: number, limit: number) {
    const [items, total] = await Promise.all([
      UserModel.find({ ...filter, isDeleted: false }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      UserModel.countDocuments({ ...filter, isDeleted: false }),
    ]);
    return { items, total };
  },
};
