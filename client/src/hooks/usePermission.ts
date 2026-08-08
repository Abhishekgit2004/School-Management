import { useAppSelector } from './useAppSelector';
export const usePermission=(permission?:string):boolean=>useAppSelector((state)=>!permission||state.auth.permissions.some((item)=>item.code===permission));
