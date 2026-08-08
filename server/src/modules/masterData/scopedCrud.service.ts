import { Types, type FilterQuery } from 'mongoose';
import { ApiError } from '../../utils/apiError.js';
import {
  assertMasterAccess,
  buildMasterAccessFilter,
  contextFromRecord,
  type MasterContext,
  type TenantLevel,
} from './masterData.access.js';
import type {
  MasterListQuery,
  MasterListResult,
  ScopeFieldMap,
  ScopedMasterModel,
  ScopedMasterRecord,
} from './masterData.types.js';
import { requireAcademicYear } from './reference.service.js';

export interface ScopedCrudConfig {
  model: ScopedMasterModel;
  resource: string;
  viewPermission: string;
  managePermission: string;
  searchFields: string[];
  filterFields?: string[];
  scopeFields?: ScopeFieldMap;
  tenantLevel?: TenantLevel;
  selfContextField?: keyof MasterContext;
  prepareCreate: (
    input: Record<string, unknown>,
    actorId: string,
  ) => Promise<Record<string, unknown>>;
  prepareUpdate: (
    input: Record<string, unknown>,
    actorId: string,
    existing: ScopedMasterRecord,
  ) => Promise<Record<string, unknown>>;
  assertMutable?: (
    existing: ScopedMasterRecord,
  ) => void | Promise<void>;
}

const queryContext = (query: MasterListQuery): MasterContext => ({
  ...(query.organisationId ? { organisationId: query.organisationId } : {}),
  ...(query.schoolId ? { schoolId: query.schoolId } : {}),
  ...(query.branchId ? { branchId: query.branchId } : {}),
  ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
  ...(query.standardId ? { standardId: query.standardId } : {}),
  ...(query.classId ? { classId: query.classId } : {}),
  ...(query.divisionId ? { divisionId: query.divisionId } : {}),
});

const itemContext = (
  config: ScopedCrudConfig,
  item: ScopedMasterRecord,
): MasterContext => {
  const context = contextFromRecord(item);
  if (config.selfContextField) {
    context[config.selfContextField] = item._id.toString();
  }
  return context;
};

const buildQueryFilter = (
  query: MasterListQuery,
  fields: string[],
): FilterQuery<ScopedMasterRecord> => {
  const filter: FilterQuery<ScopedMasterRecord> = { isDeleted: false };
  const source = query as unknown as Record<string, unknown>;

  for (const field of fields) {
    if (source[field] !== undefined) filter[field] = source[field];
  }

  if (query.fromDate || query.toDate) {
    const dateRange: Record<string, Date> = {};
    if (query.fromDate) dateRange.$gte = new Date(query.fromDate);
    if (query.toDate) dateRange.$lte = new Date(query.toDate);
    filter.startDate = dateRange;
  }

  return filter;
};

const assertAcademicYearIsWritable = async (
  item: ScopedMasterRecord,
): Promise<void> => {
  if (
    !item.academicYearId ||
    !item.organisationId ||
    !item.schoolId ||
    !item.branchId
  ) {
    return;
  }

  await requireAcademicYear(
    item.academicYearId.toString(),
    item.organisationId.toString(),
    item.schoolId.toString(),
    item.branchId.toString(),
  );
};

export const createScopedCrudService = (config: ScopedCrudConfig) => ({
  list: async (
    userId: string,
    query: MasterListQuery,
  ): Promise<MasterListResult> => {
    const accessFilter = await buildMasterAccessFilter(
      userId,
      config.viewPermission,
      queryContext(query),
      config.scopeFields ?? {},
      config.tenantLevel ?? 'branch',
    );

    const attributeFilter = buildQueryFilter(
      query,
      config.filterFields ?? [
        'status',
        'organisationId',
        'schoolId',
        'branchId',
        'academicYearId',
        'standardId',
        'classId',
        'divisionId',
        'shiftId',
        'subjectType',
        'holidayType',
      ],
    );

    const parts: FilterQuery<ScopedMasterRecord>[] = [
      accessFilter,
      attributeFilter,
    ];

    if (query.search && config.searchFields.length) {
      parts.push({
        $or: config.searchFields.map((field) => ({
          [field]: { $regex: query.search, $options: 'i' },
        })),
      });
    }

    const filter: FilterQuery<ScopedMasterRecord> = { $and: parts };
    const [items, total] = await Promise.all([
      config.model
        .find(filter)
        .sort({ order: 1, startDate: -1, createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit),
      config.model.countDocuments(filter),
    ]);

    return { items, total };
  },

  getById: async (
    userId: string,
    id: string,
  ): Promise<ScopedMasterRecord> => {
    const item = await config.model.findOne({ _id: id, isDeleted: false });
    if (!item) throw new ApiError(404, `${config.resource} was not found`);

    await assertMasterAccess(
      userId,
      config.viewPermission,
      itemContext(config, item),
    );
    return item;
  },

  create: async (
    userId: string,
    input: Record<string, unknown>,
    actorId: string,
  ): Promise<ScopedMasterRecord> => {
    const payload = await config.prepareCreate(input, actorId);
    const draft = new config.model({
      ...payload,
      createdBy: new Types.ObjectId(actorId),
      isDeleted: false,
    });

    await assertMasterAccess(
      userId,
      config.managePermission,
      itemContext(config, draft),
    );
    return draft.save();
  },

  update: async (
    userId: string,
    id: string,
    input: Record<string, unknown>,
    actorId: string,
  ): Promise<ScopedMasterRecord> => {
    const item = await config.model.findOne({ _id: id, isDeleted: false });
    if (!item) throw new ApiError(404, `${config.resource} was not found`);

    await assertMasterAccess(
      userId,
      config.managePermission,
      itemContext(config, item),
    );
    await assertAcademicYearIsWritable(item);
    await config.assertMutable?.(item);

    const changes = await config.prepareUpdate(input, actorId, item);
    item.set({ ...changes, updatedBy: new Types.ObjectId(actorId) });
    return item.save();
  },

  archive: async (
    userId: string,
    id: string,
    actorId: string,
  ): Promise<ScopedMasterRecord> => {
    const item = await config.model.findOne({ _id: id, isDeleted: false });
    if (!item) throw new ApiError(404, `${config.resource} was not found`);

    await assertMasterAccess(
      userId,
      config.managePermission,
      itemContext(config, item),
    );
    await assertAcademicYearIsWritable(item);
    await config.assertMutable?.(item);

    item.set({
      isDeleted: true,
      deletedAt: new Date(),
      deletedBy: new Types.ObjectId(actorId),
      updatedBy: new Types.ObjectId(actorId),
    });
    return item.save();
  },
});
