import { Link } from 'react-router-dom';

export const NotFoundPage = () => (
  <main className="grid min-h-screen place-items-center bg-slate-950 p-6 text-center text-white">
    <div>
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-sky-400">404</p>
      <h1 className="mt-4 text-4xl font-bold">Page not found</h1>
      <p className="mt-3 text-slate-400">The requested page does not exist.</p>
      <Link
        to="/"
        className="mt-6 inline-flex rounded-xl bg-sky-500 px-5 py-3 font-semibold text-slate-950"
      >
        Return to dashboard
      </Link>
    </div>
  </main>
);
