import { AppShell } from '@/components/layout/AppShell';
import { useAppSelector } from '@/hooks/useAppSelector';
export const AuthenticatedLayout=()=>{
 const user=useAppSelector((state)=>state.auth.user); const assignment=useAppSelector((state)=>state.auth.roleAssignments[0]);
 const name=user?.accountType==='parent'?'Parent Portal':user?.accountType==='super_admin'?'Super Admin':assignment?.roleName??'School Staff';
 return <AppShell layoutName={name}/>;
};
