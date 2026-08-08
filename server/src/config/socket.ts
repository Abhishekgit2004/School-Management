import type { Server as HttpServer } from 'node:http';
import { createAdapter } from '@socket.io/redis-adapter';
import { Server as SocketIOServer } from 'socket.io';
import { corsOptions } from './cors.js';
import { env } from './env.js';
import { logger } from './logger.js';
import { redisClient } from './redis.js';
import { verifyAccessToken } from '../modules/auth/token.service.js';
import { userRepository } from '../modules/users/user.repository.js';
import { sessionRepository } from '../modules/sessions/session.repository.js';

let io:SocketIOServer|null=null;
let socketPublisher:ReturnType<typeof redisClient.duplicate>|null=null;
let socketSubscriber:ReturnType<typeof redisClient.duplicate>|null=null;

export const initializeSocketServer=async(httpServer:HttpServer):Promise<SocketIOServer>=>{
 io=new SocketIOServer(httpServer,{path:env.SOCKET_PATH,cors:corsOptions,transports:['websocket','polling']});
 socketPublisher=redisClient.duplicate();socketSubscriber=redisClient.duplicate();
 socketPublisher.on('error',error=>logger.error({error},'Socket Redis publisher error'));socketSubscriber.on('error',error=>logger.error({error},'Socket Redis subscriber error'));
 await Promise.all([socketPublisher.connect(),socketSubscriber.connect()]);
 io.adapter(createAdapter(socketPublisher,socketSubscriber));

 io.use(async(socket,next)=>{try{const authToken=typeof socket.handshake.auth?.accessToken==='string'?socket.handshake.auth.accessToken:undefined;const authorization=socket.handshake.headers.authorization;const token=authToken??(authorization?.startsWith('Bearer ')?authorization.slice(7).trim():undefined);if(!token)throw new Error('Access token is missing');const payload=verifyAccessToken(token);const[user,session]=await Promise.all([userRepository.findAuthUserById(payload.sub),sessionRepository.findActiveById(payload.sid)]);if(!user||user.status!=='active'||user.tokenVersion!==payload.tokenVersion||!session||session.userId.toString()!==user._id.toString())throw new Error('Session is invalid');socket.data.userId=user._id.toString();socket.data.sessionId=session._id.toString();socket.data.accountType=user.accountType;next()}catch{next(new Error('Unauthorized socket connection'))}});
 io.on('connection',socket=>{const userId=socket.data.userId as string;void socket.join(`user:${userId}`);logger.debug({socketId:socket.id,userId},'Authenticated socket client connected');socket.emit('system:connected',{socketId:socket.id,timestamp:new Date().toISOString()});socket.on('disconnect',reason=>logger.debug({socketId:socket.id,userId,reason},'Socket client disconnected'))});
 return io;
};

export const closeSocketServer=async():Promise<void>=>{
 if(io)await new Promise<void>(resolve=>io!.close(()=>resolve()));
 await Promise.allSettled([socketPublisher?.isOpen?socketPublisher.quit():Promise.resolve(),socketSubscriber?.isOpen?socketSubscriber.quit():Promise.resolve()]);
 io=null;socketPublisher=null;socketSubscriber=null;
};

export const getSocketServer=():SocketIOServer=>{if(!io)throw new Error('Socket.IO server has not been initialized');return io};
