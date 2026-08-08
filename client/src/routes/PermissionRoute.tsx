import { Navigate, Outlet } from 'react-router-dom';
import { usePermission } from '@/hooks/usePermission';
export const PermissionRoute=({permission}:{permission:string})=>usePermission(permission)?<Outlet/>:<Navigate to="/forbidden" replace/>;
