import type { RequestHandler } from 'express';
import { env } from '../config/env.js';

export const requestTimeoutMiddleware:RequestHandler=(request,response,next)=>{
  response.setTimeout(env.REQUEST_TIMEOUT_MS,()=>{
    if(response.headersSent){response.end();return;}
    response.status(503).json({
      success:false,
      message:'Request processing timed out',
      errors:[],
      requestId:request.id,
    });
  });
  next();
};
