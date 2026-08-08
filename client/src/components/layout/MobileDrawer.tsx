import { School, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { useAppSelector } from '@/hooks/useAppSelector';
import { navigationItems } from './navigation';
import { SchoolContextSwitcher } from './SchoolContextSwitcher';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const MobileDrawer = ({ open, onClose }: Props) => {
  const { t } = useTranslation();
  const permissions = useAppSelector((state) => state.auth.permissions);

  if (!open) return null;

  const visible = navigationItems.filter(
    (item) =>
      !item.permission ||
      permissions.some((grant) => grant.code === item.permission),
  );

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
      <button
        aria-label="Close navigation"
        className="absolute inset-0 bg-slate-950/60"
        onClick={onClose}
      />
      <aside className="relative flex h-full w-[min(90vw,22rem)] flex-col bg-slate-950 text-slate-100 shadow-2xl">
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-slate-800 px-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-sky-500 p-2 text-slate-950">
              <School className="h-5 w-5" />
            </div>
            <span className="font-semibold">{t('appName')}</span>
          </div>
          <button onClick={onClose} className="rounded-lg p-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <SchoolContextSwitcher variant="drawer" />

        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {visible.map(({ key, path, icon: Icon }) => (
            <NavLink
              key={key}
              to={path}
              end={path === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                [
                  'flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium',
                  isActive
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-900',
                ].join(' ')
              }
            >
              <Icon className="h-5 w-5" />
              {t(`navigation.${key}`)}
            </NavLink>
          ))}
        </nav>
      </aside>
    </div>
  );
};
