import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ServiceState } from '@/types/health.types';

interface ServiceStatusCardProps {
  label: string;
  state: ServiceState;
  icon: LucideIcon;
}

export const ServiceStatusCard = ({ label, state, icon: Icon }: ServiceStatusCardProps) => {
  const { t } = useTranslation();
  const connected = state === 'connected';

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-slate-100 p-3 text-slate-700">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="font-semibold text-slate-900">{label}</p>
            <p className="text-sm text-slate-500">{t(`status.${state}`)}</p>
          </div>
        </div>
        <span
          className={[
            'h-3 w-3 rounded-full',
            connected ? 'bg-emerald-500' : 'bg-amber-500',
          ].join(' ')}
          aria-hidden="true"
        />
      </div>
    </article>
  );
};
