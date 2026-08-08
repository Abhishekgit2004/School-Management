import { useEffect, useRef } from 'react';
import { bootstrapFinished } from './auth.slice';
import { useRefreshMutation } from './auth.api';
import { useAppDispatch } from '@/hooks/useAppDispatch';
import { useAppSelector } from '@/hooks/useAppSelector';

export const AuthInitializer=()=>{
  const dispatch=useAppDispatch(); const accountType=useAppSelector((state)=>state.auth.accountType); const complete=useAppSelector((state)=>state.auth.bootstrapComplete); const [refresh]=useRefreshMutation(); const started=useRef(false);
  useEffect(()=>{ if(started.current||complete)return; started.current=true; if(!accountType){dispatch(bootstrapFinished());return;} void refresh(accountType).unwrap().catch(()=>undefined); },[accountType,complete,dispatch,refresh]);
  return null;
};
