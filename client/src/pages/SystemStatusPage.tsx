import { Boxes, Database, GitCommitHorizontal, RefreshCcw, Server, Timer, Workflow } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ServiceStatusCard } from '@/features/dashboard/components/ServiceStatusCard';
import { useGetHealthQuery, useGetOperationalReadinessQuery, useGetReleaseInformationQuery } from '@/services/health.api';

const formatUptime = (seconds: number): string => {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days > 0 ? `${days}d ${hours}h ${minutes}m` : `${hours}h ${minutes}m`;
};

const shortSha = (sha: string): string => sha === 'local' ? sha : sha.slice(0, 12);

export const SystemStatusPage = () => {
  const { t } = useTranslation();
  const healthQuery = useGetHealthQuery(undefined, { pollingInterval: 30_000 });
  const readinessQuery = useGetOperationalReadinessQuery(undefined, { pollingInterval: 15_000 });
  const releaseQuery = useGetReleaseInformationQuery();
  const health = healthQuery.data?.data;
  const readiness = readinessQuery.data?.data;
  const release = releaseQuery.data?.data ?? readiness?.release;
  const isFetching = healthQuery.isFetching || readinessQuery.isFetching || releaseQuery.isFetching;
  const isError = healthQuery.isError || readinessQuery.isError || releaseQuery.isError;

  const refresh = (): void => {
    void healthQuery.refetch();
    void readinessQuery.refetch();
    void releaseQuery.refetch();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">{t('system.title')}</h1>
          <p className="mt-2 text-slate-500">{t('system.subtitle')}</p>
        </div>
        <button type="button" onClick={refresh} disabled={isFetching} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          <RefreshCcw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          {t('system.retry')}
        </button>
      </div>

      {isError && <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{t('system.unavailable')}</div>}

      {health && (
        <div className="grid gap-4 md:grid-cols-3">
          <ServiceStatusCard label={t('system.api')} state={health.services.api} icon={Server} />
          <ServiceStatusCard label={t('system.mongodb')} state={health.services.mongodb} icon={Database} />
          <ServiceStatusCard label={t('system.redis')} state={health.services.redis} icon={Workflow} />
        </div>
      )}

      {readiness && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('system.readiness')}</p>
              <p className="mt-2 text-xl font-bold capitalize text-slate-900">{readiness.status.replace('_', ' ')}</p>
            </div>
            <span className={`rounded-full px-3 py-1.5 text-sm font-semibold ${readiness.status === 'ready' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
              {readiness.lifecycle.state}
            </span>
          </div>
        </section>
      )}

      {health && release && (
        <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 xl:grid-cols-4">
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('system.version')}</p><p className="mt-2 font-semibold text-slate-900">{release.version}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('system.environment')}</p><p className="mt-2 font-semibold capitalize text-slate-900">{release.environment} · {release.channel}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('system.commit')}</p><p className="mt-2 flex items-center gap-2 font-mono text-sm font-semibold text-slate-900"><GitCommitHorizontal className="h-4 w-4" />{shortSha(release.commitSha)}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('system.runtime')}</p><p className="mt-2 flex items-center gap-2 font-semibold text-slate-900"><Boxes className="h-4 w-4" />{release.nodeVersion}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('system.uptime')}</p><p className="mt-2 flex items-center gap-2 font-semibold text-slate-900"><Timer className="h-4 w-4" />{formatUptime(health.uptimeSeconds)}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('system.buildTime')}</p><p className="mt-2 font-semibold text-slate-900">{release.buildTime === 'local' ? 'local' : new Date(release.buildTime).toLocaleString()}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('system.lastChecked')}</p><p className="mt-2 font-semibold text-slate-900">{new Date(health.timestamp).toLocaleString()}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('system.lifecycleChanged')}</p><p className="mt-2 font-semibold text-slate-900">{readiness ? new Date(readiness.lifecycle.changedAt).toLocaleString() : '—'}</p></div>
        </section>
      )}
    </div>
  );
};
