import { Building2, CalendarRange, MapPin, School } from 'lucide-react';
import { useEffect } from 'react';
import {
  academicYearSelected,
  branchSelected,
  organisationSelected,
  schoolSelected,
} from '@/features/schoolContext/schoolContext.slice';
import { useGetMasterRecordsQuery } from '@/features/masterData/masterData.api';
import { useAppDispatch } from '@/hooks/useAppDispatch';
import { useAppSelector } from '@/hooks/useAppSelector';

interface SchoolContextSwitcherProps {
  variant?: 'header' | 'drawer';
}

export const SchoolContextSwitcher = ({
  variant = 'header',
}: SchoolContextSwitcherProps) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const context = useAppSelector((state) => state.schoolContext);
  const isSuperAdmin = user?.accountType === 'super_admin';
  const isParent = user?.accountType === 'parent';

  const organisations = useGetMasterRecordsQuery(
    { resource: 'organisations', page: 1, limit: 100 },
    { skip: !isSuperAdmin || isParent },
  );

  const schools = useGetMasterRecordsQuery(
    {
      resource: 'schools',
      page: 1,
      limit: 100,
      ...(context.organisationId
        ? { organisationId: context.organisationId }
        : {}),
    },
    {
      skip:
        isParent ||
        !context.organisationId ||
        Boolean(user?.schoolId),
    },
  );

  const branches = useGetMasterRecordsQuery(
    {
      resource: 'branches',
      page: 1,
      limit: 100,
      ...(context.organisationId
        ? { organisationId: context.organisationId }
        : {}),
      ...(context.schoolId ? { schoolId: context.schoolId } : {}),
    },
    {
      skip: isParent || !context.schoolId || Boolean(user?.branchId),
    },
  );

  const academicYears = useGetMasterRecordsQuery(
    {
      resource: 'academic-years',
      page: 1,
      limit: 100,
      ...(context.organisationId
        ? { organisationId: context.organisationId }
        : {}),
      ...(context.schoolId ? { schoolId: context.schoolId } : {}),
      ...(context.branchId ? { branchId: context.branchId } : {}),
    },
    { skip: isParent || !context.branchId },
  );

  useEffect(() => {
    if (!context.academicYearId) {
      const active =
        academicYears.data?.data.find((item) => item.status === 'active') ??
        academicYears.data?.data[0];
      if (active) dispatch(academicYearSelected(active._id));
    }
  }, [academicYears.data, context.academicYearId, dispatch]);

  if (isParent) return null;

  const isDrawer = variant === 'drawer';
  const containerClass = isDrawer
    ? 'flex flex-col gap-3 border-b border-slate-800 p-4'
    : 'hidden items-center gap-2 xl:flex';
  const labelClass = isDrawer
    ? 'flex w-full items-center gap-2 text-slate-300'
    : 'flex items-center gap-1';
  const selectClass = isDrawer
    ? 'min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white'
    : 'max-w-40 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs';

  return (
    <div className={containerClass}>
      {isSuperAdmin && (
        <label className={labelClass}>
          <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
          <select
            aria-label="Organisation"
            className={selectClass}
            value={context.organisationId ?? ''}
            onChange={(event) =>
              dispatch(organisationSelected(event.target.value || null))
            }
          >
            <option value="">Organisation</option>
            {organisations.data?.data.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {!user?.schoolId && context.organisationId && (
        <label className={labelClass}>
          <School className="h-4 w-4 shrink-0 text-slate-400" />
          <select
            aria-label="School"
            className={selectClass}
            value={context.schoolId ?? ''}
            onChange={(event) =>
              dispatch(schoolSelected(event.target.value || null))
            }
          >
            <option value="">School</option>
            {schools.data?.data.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {!user?.branchId && context.schoolId && (
        <label className={labelClass}>
          <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
          <select
            aria-label="Branch"
            className={selectClass}
            value={context.branchId ?? ''}
            onChange={(event) =>
              dispatch(branchSelected(event.target.value || null))
            }
          >
            <option value="">Branch</option>
            {branches.data?.data.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {context.branchId && (
        <label className={labelClass}>
          <CalendarRange className="h-4 w-4 shrink-0 text-slate-400" />
          <select
            aria-label="Academic year"
            className={selectClass}
            value={context.academicYearId ?? ''}
            onChange={(event) =>
              dispatch(academicYearSelected(event.target.value || null))
            }
          >
            <option value="">Academic year</option>
            {academicYears.data?.data.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name} {item.status === 'active' ? '(Active)' : ''}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
};
