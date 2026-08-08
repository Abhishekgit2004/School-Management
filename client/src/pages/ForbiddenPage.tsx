import { ShieldX } from 'lucide-react';
import { Link } from 'react-router-dom';
export const ForbiddenPage=()=> <div className="grid min-h-[60vh] place-items-center"><div className="max-w-md text-center"><ShieldX className="mx-auto h-16 w-16 text-amber-500"/><h1 className="mt-5 text-3xl font-bold">Access restricted</h1><p className="mt-3 text-slate-500">Your account is authenticated, but its assigned role and scope do not allow this page.</p><Link to="/" className="mt-6 inline-block rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white">Return to dashboard</Link></div></div>;
