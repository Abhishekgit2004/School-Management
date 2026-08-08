import type { ReactNode } from 'react';
import { usePermission } from '@/hooks/usePermission';
export const Can=({permission,children,fallback=null}:{permission:string;children:ReactNode;fallback?:ReactNode})=>usePermission(permission)?children:fallback;
