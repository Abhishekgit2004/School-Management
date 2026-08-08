import type {
  NextFunction,
  Request,
  Response,
} from 'express';

import type { ZodType } from 'zod';

type ValidationSchemas = {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
};

export const validateRequest =
  (schemas: ValidationSchemas) =>
  (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): void => {
    try {
      /*
       * BODY
       */
      if (schemas.body) {
        const parsedBody =
          schemas.body.parse(req.body);

        req.body = parsedBody;
      }

      /*
       * PARAMS
       */
      if (schemas.params) {
        const parsedParams =
          schemas.params.parse(req.params);

        req.params = parsedParams as typeof req.params;
      }

      /*
       * QUERY
       *
       * Express 5 exposes req.query through a getter.
       * Direct assignment:
       *
       * req.query = parsedQuery
       *
       * throws:
       * "Cannot set property query ... which has only a getter"
       *
       * Define an own property instead.
       */
      if (schemas.query) {
        const parsedQuery =
          schemas.query.parse(req.query);

        Object.defineProperty(
          req,
          'query',
          {
            value: parsedQuery,
            writable: true,
            enumerable: true,
            configurable: true,
          },
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };