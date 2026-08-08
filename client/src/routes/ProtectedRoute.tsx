import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/hooks/useAppSelector';
export const ProtectedRoute=()=>{
 const location=useLocation(); const {bootstrapComplete,accessToken,user}=useAppSelector((state)=>state.auth);
 if(!bootstrapComplete)return <div className="grid min-h-screen place-items-center bg-slate-50"><div className="rounded-2xl bg-white px-6 py-5 shadow-sm">Restoring secure session…</div></div>;
 if(!accessToken||!user)return <Navigate to="/login" replace state={{from:location.pathname}}/>;
 if(user.mustChangePassword&&location.pathname!=='/change-password')return <Navigate to="/change-password" replace/>;
 return <Outlet/>;
};
