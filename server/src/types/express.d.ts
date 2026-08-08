import type { Logger } from 'pino';
import type { AuthContext, PermissionGrant } from './auth.types.js';

interface AccessContext {
  grants: PermissionGrant[];
  matchedPermission?: PermissionGrant;
}

declare global {
  namespace Express {
    interface Request {
      id: string;
      log: Logger;
      auth?: AuthContext;
      access?: AccessContext;
    }
  }
}

export {};
