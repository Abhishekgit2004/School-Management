import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { NotificationRealtime } from '@/features/phase7/NotificationRealtime';
import { AuthInitializer } from '@/features/auth/AuthInitializer';
import { router } from './router';
import { store } from './store';
interface AppProvidersProps { children?:ReactNode; }
export const AppProviders=(_props:AppProvidersProps)=><Provider store={store}><AuthInitializer/><NotificationRealtime/><RouterProvider router={router}/><Toaster position="top-right"/></Provider>;
