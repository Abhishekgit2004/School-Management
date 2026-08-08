import type { LucideIcon } from 'lucide-react';

interface FoundationCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  complete?: boolean;
}

export const FoundationCard = ({
  title,
  description,
  icon: Icon,
  complete = true,
}: FoundationCardProps) => (
  <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex items-start justify-between gap-4">
      <div className="rounded-xl bg-sky-50 p-3 text-sky-700">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <span
        className={[
          'rounded-full px-2.5 py-1 text-xs font-semibold',
          complete ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700',
        ].join(' ')}
      >
        {complete ? 'Ready' : 'Pending'}
      </span>
    </div>
    <h2 className="mt-5 font-semibold text-slate-900">{title}</h2>
    <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
  </article>
);
