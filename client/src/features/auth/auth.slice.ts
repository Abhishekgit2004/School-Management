import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AccountType, AuthData, AuthUser, PermissionGrant, RoleAssignment } from '@/types/auth.types';
import { readStoredAccountType } from './auth.storage';

interface AuthState {
  accessToken: string | null; accountType: AccountType | null; user: AuthUser | null; permissions: PermissionGrant[]; roleAssignments: RoleAssignment[];
  bootstrapComplete: boolean;
}
const initialState: AuthState = { accessToken:null, accountType:readStoredAccountType(), user:null, permissions:[], roleAssignments:[], bootstrapComplete:false };
const authSlice = createSlice({ name:'auth', initialState, reducers:{
  credentialsReceived(state, action: PayloadAction<AuthData>) { state.accessToken=action.payload.accessToken; state.accountType=action.payload.user.accountType; state.user=action.payload.user; state.permissions=action.payload.permissions; state.roleAssignments=action.payload.roleAssignments; state.bootstrapComplete=true; },
  bootstrapFinished(state) { state.bootstrapComplete=true; },
  authCleared(state) { state.accessToken=null; state.user=null; state.permissions=[]; state.roleAssignments=[]; state.accountType=null; state.bootstrapComplete=true; },
  userUpdated(state, action: PayloadAction<AuthUser>) { state.user=action.payload; },
}});
export const { credentialsReceived, bootstrapFinished, authCleared, userUpdated } = authSlice.actions;
export const authReducer = authSlice.reducer;
