import { Construction } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

export const PlaceholderPage = () => {
  const { t } = useTranslation();
  const { module = 'module' } = useParams();

  return (
    <div className="grid min-h-[55vh] place-items-center">
      <div className="max-w-lg rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-amber-700">
          <Construction className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-2xl font-bold capitalize text-slate-900">{module.replace('-', ' ')}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">{t('common.comingSoon')}</p>
      </div>
    </div>
  );
};
