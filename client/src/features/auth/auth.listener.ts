import { createListenerMiddleware } from '@reduxjs/toolkit';
import { disconnectSocket, updateSocketAccessToken } from '@/services/socket';
import { contextCleared, contextInitialised } from '@/features/schoolContext/schoolContext.slice';
import { authCleared, credentialsReceived } from './auth.slice';
import { clearStoredAccountType, storeAccountType } from './auth.storage';

export const authListenerMiddleware = createListenerMiddleware();
authListenerMiddleware.startListening({actionCreator:credentialsReceived,effect:async(action,listenerApi)=>{storeAccountType(action.payload.user.accountType);updateSocketAccessToken(action.payload.accessToken);const assignment=action.payload.roleAssignments[0];listenerApi.dispatch(contextInitialised({organisationId:action.payload.user.organisationId??assignment?.organisationId??null,schoolId:action.payload.user.schoolId??assignment?.schoolId??null,branchId:action.payload.user.branchId??assignment?.branchId??null,academicYearId:assignment?.academicYearId??null}));}});
authListenerMiddleware.startListening({actionCreator:authCleared,effect:async(_action,listenerApi)=>{clearStoredAccountType();disconnectSocket();listenerApi.dispatch(contextCleared());}});
