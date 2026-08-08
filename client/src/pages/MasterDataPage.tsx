import { zodResolver } from '@hookform/resolvers/zod';
import {
  Archive,
  Pencil,
  Plus,
  RefreshCw,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { z } from 'zod';
import {
  useActivateAcademicYearMutation,
  useArchiveMasterRecordMutation,
  useCloseAcademicYearMutation,
  useCreateMasterRecordMutation,
  useGetMasterRecordsQuery,
  useUpdateMasterRecordMutation,
} from '@/features/masterData/masterData.api';
import type {
  MasterRecord,
  MasterResource,
} from '@/features/masterData/masterData.types';
import { useAppSelector } from '@/hooks/useAppSelector';
import { usePermission } from '@/hooks/usePermission';
import { getApiErrorMessage } from '@/utils/apiError';

const schema = z.object({
  name: z.string().optional(),
  code: z.string().optional(),
  legalName: z.string().optional(),
  registrationNumber: z.string().optional(),
  timezone: z.string().optional(),
  contactEmail: z.string().optional(),
  contactPhone: z.string().optional(),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  numericLevel: z.string().optional(),
  order: z.string().optional(),
  capacity: z.string().optional(),
  roomLabel: z.string().optional(),
  standardId: z.string().optional(),
  classId: z.string().optional(),
  shiftId: z.string().optional(),
  classIds: z.string().optional(),
  subjectType: z.string().optional(),
  weeklyLectureTarget: z.string().optional(),
  shortName: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  workingDays: z.string().optional(),
  periodNumber: z.string().optional(),
  isBreak: z.string().optional(),
  termType: z.string().optional(),
  sequence: z.string().optional(),
  holidayType: z.string().optional(),
  titleEn: z.string().optional(),
  titleHi: z.string().optional(),
  titleMr: z.string().optional(),
  line1: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface Field {
  key: keyof FormValues;
  label: string;
  type?: 'text' | 'number' | 'date' | 'time' | 'select';
  options?: Array<{ value: string; label: string }>;
  required?: boolean;
}

interface Props {
  resource: MasterResource;
  title: string;
  description: string;
  viewPermission: string;
  managePermission: string;
  fields: Field[];
  requiresAcademicYear?: boolean;
}

const numberFields = new Set<keyof FormValues>([
  'numericLevel',
  'order',
  'capacity',
  'weeklyLectureTarget',
  'periodNumber',
  'sequence',
]);

const initialValues = (resource: MasterResource): FormValues => ({
  status: resource === 'academic-years' ? 'draft' : 'active',
  timezone: 'Asia/Kolkata',
  workingDays: '1,2,3,4,5,6',
});

const dateValue = (value?: string): string => value?.slice(0, 10) ?? '';

const toFormValues = (item: MasterRecord): FormValues => ({
  name: item.name ?? '',
  code: item.code ?? '',
  legalName: item.legalName ?? '',
  registrationNumber: item.registrationNumber ?? '',
  timezone: item.timezone ?? '',
  contactEmail: item.contactEmail ?? '',
  contactPhone: item.contactPhone ?? '',
  status: item.status ?? '',
  startDate: dateValue(item.startDate),
  endDate: dateValue(item.endDate),
  numericLevel: item.numericLevel?.toString() ?? '',
  order: item.order?.toString() ?? '',
  capacity: item.capacity?.toString() ?? '',
  roomLabel: item.roomLabel ?? '',
  standardId: item.standardId ?? '',
  classId: item.classId ?? '',
  shiftId: item.shiftId ?? '',
  classIds: item.classIds?.join(',') ?? '',
  subjectType: item.subjectType ?? '',
  weeklyLectureTarget: item.weeklyLectureTarget?.toString() ?? '',
  shortName: item.shortName ?? '',
  startTime: item.startTime ?? '',
  endTime: item.endTime ?? '',
  workingDays: item.workingDays?.join(',') ?? '',
  periodNumber: item.periodNumber?.toString() ?? '',
  isBreak: item.isBreak === undefined ? '' : String(item.isBreak),
  termType: item.termType ?? '',
  sequence: item.sequence?.toString() ?? '',
  holidayType: item.holidayType ?? '',
  titleEn: item.title?.en ?? '',
  titleHi: item.title?.hi ?? '',
  titleMr: item.title?.mr ?? '',
  line1: item.address?.line1 ?? '',
  city: item.address?.city ?? '',
  state: item.address?.state ?? '',
  postalCode: item.address?.postalCode ?? '',
});

export const MasterDataPage = ({
  resource,
  title,
  description,
  viewPermission,
  managePermission,
  fields,
  requiresAcademicYear = true,
}: Props) => {
  const context = useAppSelector((state) => state.schoolContext);
  const canView = usePermission(viewPermission);
  const canManage = usePermission(managePermission);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterRecord | null>(null);
  const [search, setSearch] = useState('');

  const needsOrganisation = resource !== 'organisations';
  const needsSchool = !['organisations', 'schools'].includes(resource);
  const needsBranch = !['organisations', 'schools', 'branches'].includes(
    resource,
  );

  const contextMissing =
    (needsOrganisation && !context.organisationId) ||
    (needsSchool && !context.schoolId) ||
    (needsBranch && !context.branchId) ||
    (requiresAcademicYear && !context.academicYearId);

  const query = useMemo(
    () => ({
      resource,
      page: 1,
      limit: 100,
      ...(search ? { search } : {}),
      ...(context.organisationId
        ? { organisationId: context.organisationId }
        : {}),
      ...(resource !== 'organisations' && context.schoolId
        ? { schoolId: context.schoolId }
        : {}),
      ...(needsBranch && context.branchId
        ? { branchId: context.branchId }
        : {}),
      ...(requiresAcademicYear && context.academicYearId
        ? { academicYearId: context.academicYearId }
        : {}),
    }),
    [
      context.academicYearId,
      context.branchId,
      context.organisationId,
      context.schoolId,
      needsBranch,
      requiresAcademicYear,
      resource,
      search,
    ],
  );

  const records = useGetMasterRecordsQuery(query, {
    skip: !canView || contextMissing,
  });
  const [create, createState] = useCreateMasterRecordMutation();
  const [update, updateState] = useUpdateMasterRecordMutation();
  const [archive] = useArchiveMasterRecordMutation();
  const [activate] = useActivateAcademicYearMutation();
  const [close] = useCloseAcademicYearMutation();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(resource),
  });

  const openCreate = () => {
    setEditingItem(null);
    form.reset(initialValues(resource));
    setModalOpen(true);
  };

  const openEdit = (item: MasterRecord) => {
    setEditingItem(item);
    form.reset(toFormValues(item));
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingItem(null);
    form.reset(initialValues(resource));
  };

  const buildBody = (values: FormValues): Record<string, unknown> => {
    const body: Record<string, unknown> = {};

    for (const field of fields) {
      const value = values[field.key];
      if (value === undefined || value === '') continue;

      if (numberFields.has(field.key)) {
        body[field.key] = Number(value);
      } else if (field.key === 'workingDays') {
        body.workingDays = value.split(',').map(Number);
      } else if (field.key === 'classIds') {
        body.classIds = value
          .split(',')
          .map((entry) => entry.trim())
          .filter(Boolean);
      } else if (field.key === 'isBreak') {
        body.isBreak = value === 'true';
      } else if (field.key === 'titleEn') {
        body.title = {
          en: value,
          ...(values.titleHi ? { hi: values.titleHi } : {}),
          ...(values.titleMr ? { mr: values.titleMr } : {}),
        };
      } else if (['titleHi', 'titleMr'].includes(field.key)) {
        continue;
      } else if (['line1', 'city', 'state', 'postalCode'].includes(field.key)) {
        continue;
      } else {
        body[field.key] = value;
      }
    }

    if (fields.some((field) => field.key === 'line1')) {
      body.address = {
        line1: values.line1,
        city: values.city,
        state: values.state,
        postalCode: values.postalCode,
        country: 'India',
      };
    }

    return body;
  };

  const addCreateContext = (body: Record<string, unknown>): boolean => {
    if (resource !== 'organisations') {
      if (!context.organisationId) {
        toast.error('Select an organisation');
        return false;
      }
      body.organisationId = context.organisationId;
    }

    if (needsSchool) {
      if (!context.schoolId) {
        toast.error('Select a school');
        return false;
      }
      body.schoolId = context.schoolId;
    }

    if (needsBranch) {
      if (!context.branchId) {
        toast.error('Select a branch');
        return false;
      }
      body.branchId = context.branchId;
    }

    if (requiresAcademicYear) {
      if (!context.academicYearId) {
        toast.error('Select an academic year');
        return false;
      }
      body.academicYearId = context.academicYearId;
    }

    return true;
  };

  const submit = async (values: FormValues) => {
    const body = buildBody(values);

    try {
      if (editingItem) {
        await update({ resource, id: editingItem._id, body }).unwrap();
        toast.success(`${title} updated`);
      } else {
        if (!addCreateContext(body)) return;
        await create({ resource, body }).unwrap();
        toast.success(`${title} created`);
      }
      closeModal();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  const archiveItem = async (item: MasterRecord) => {
    const label = item.name ?? item.title?.en ?? 'this record';
    if (!window.confirm(`Archive ${label}?`)) return;

    try {
      await archive({ resource, id: item._id }).unwrap();
      toast.success('Record archived');
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  const display = (item: MasterRecord) =>
    item.name ?? item.title?.en ?? item.code ?? item._id;
  const isSaving = createState.isLoading || updateState.isLoading;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        {canManage && (
          <button
            onClick={openCreate}
            disabled={contextMissing}
            className="flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            Add record
          </button>
        )}
      </div>

      <div className="flex gap-3">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={`Search ${title.toLowerCase()}`}
          className="w-full max-w-md rounded-xl border border-slate-300 bg-white px-4 py-3"
        />
        <button
          onClick={() => void records.refetch()}
          disabled={contextMissing}
          aria-label="Refresh records"
          className="rounded-xl border border-slate-300 bg-white p-3 disabled:opacity-40"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {contextMissing ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
          Select the required organisation, school, branch, and academic-year
          context before managing this module.
        </div>
      ) : records.isError ? (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
          <span className="flex items-center gap-2">
            <TriangleAlert className="h-5 w-5" />
            {getApiErrorMessage(records.error)}
          </span>
          <button
            onClick={() => void records.refetch()}
            className="rounded-lg border border-red-300 px-3 py-2 font-semibold"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-5 py-4">Name</th>
                <th>Code / Type</th>
                <th>Status</th>
                <th>Date / Time</th>
                <th className="pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.isLoading ? (
                <tr>
                  <td className="p-5" colSpan={5}>
                    Loading…
                  </td>
                </tr>
              ) : records.data?.data.length ? (
                records.data.data.map((item) => {
                  const academicYearLocked =
                    resource === 'academic-years' && item.status !== 'draft';

                  return (
                    <tr key={item._id} className="border-t border-slate-100">
                      <td className="px-5 py-4 font-semibold">
                        {display(item)}
                      </td>
                      <td>
                        {item.code ??
                          item.subjectType ??
                          item.termType ??
                          item.holidayType ??
                          '—'}
                      </td>
                      <td>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">
                          {item.status ?? 'active'}
                        </span>
                      </td>
                      <td className="text-xs text-slate-500">
                        {item.startDate?.slice(0, 10) ?? item.startTime ?? '—'}
                        {item.endDate
                          ? ` → ${item.endDate.slice(0, 10)}`
                          : item.endTime
                            ? ` → ${item.endTime}`
                            : ''}
                      </td>
                      <td className="pr-5 text-right">
                        <div className="flex justify-end gap-2">
                          {resource === 'academic-years' &&
                            item.status === 'draft' && (
                              <button
                                onClick={() =>
                                  void activate(item._id)
                                    .unwrap()
                                    .then(() =>
                                      toast.success('Academic year activated'),
                                    )
                                    .catch((error) =>
                                      toast.error(getApiErrorMessage(error)),
                                    )
                                }
                                className="text-xs font-semibold text-emerald-700"
                              >
                                Activate
                              </button>
                            )}
                          {resource === 'academic-years' &&
                            item.status === 'active' && (
                              <button
                                onClick={() =>
                                  void close(item._id)
                                    .unwrap()
                                    .then(() =>
                                      toast.success('Academic year closed'),
                                    )
                                    .catch((error) =>
                                      toast.error(getApiErrorMessage(error)),
                                    )
                                }
                                className="text-xs font-semibold text-amber-700"
                              >
                                Close
                              </button>
                            )}
                          {canManage && !academicYearLocked && (
                            <button
                              onClick={() => openEdit(item)}
                              aria-label={`Edit ${display(item)}`}
                              className="rounded-lg p-2 text-slate-400 hover:bg-sky-50 hover:text-sky-700"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          {canManage && !academicYearLocked && (
                            <button
                              onClick={() => void archiveItem(item)}
                              aria-label={`Archive ${display(item)}`}
                              className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td className="p-8 text-center text-slate-500" colSpan={5}>
                    No records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">
                {editingItem ? 'Edit' : 'Add'} {title}
              </h2>
              <button onClick={closeModal} aria-label="Close form">
                <X />
              </button>
            </div>

            <form
              onSubmit={form.handleSubmit(submit)}
              className="mt-6 grid gap-4 sm:grid-cols-2"
            >
              {fields.map((field) => (
                <label key={field.key} className="block">
                  <span className="text-sm font-medium">
                    {field.label}
                    {field.required ? ' *' : ''}
                  </span>
                  {field.type === 'select' ? (
                    <select
                      {...form.register(
                        field.key,
                        field.required ? { required: true } : undefined,
                      )}
                      className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3"
                    >
                      <option value="">Select</option>
                      {field.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={field.type ?? 'text'}
                      {...form.register(
                        field.key,
                        field.required ? { required: true } : undefined,
                      )}
                      className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3"
                    />
                  )}
                  {form.formState.errors[field.key] && (
                    <span className="mt-1 block text-xs text-red-600">
                      This field is required.
                    </span>
                  )}
                </label>
              ))}

              <button
                disabled={isSaving}
                className="rounded-xl bg-slate-950 px-4 py-3 font-semibold text-white disabled:opacity-50 sm:col-span-2"
              >
                {isSaving
                  ? 'Saving…'
                  : editingItem
                    ? 'Save changes'
                    : 'Create record'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
