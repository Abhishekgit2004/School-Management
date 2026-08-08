import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDatabase,disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';

await connectDatabase();
try{
 const database=mongoose.connection.db;if(!database)throw new Error('MongoDB connection is unavailable');
 const collections=await database.listCollections().toArray();
 const details=[];
 for(const collection of collections.sort((a,b)=>a.name.localeCompare(b.name))){
  const handle=database.collection(collection.name);
  const [documents,indexes]=await Promise.all([handle.estimatedDocumentCount(),handle.indexes()]);
  details.push({name:collection.name,documents,indexes:indexes.map(index=>({name:index.name,key:index.key,unique:Boolean(index.unique),expireAfterSeconds:index.expireAfterSeconds}))});
 }
 const manifest={createdAt:new Date().toISOString(),application:{name:env.APP_NAME,version:env.APP_VERSION},database:env.MONGODB_DATABASE_NAME,collections:details,totalCollections:details.length,totalDocuments:details.reduce((sum,item)=>sum+item.documents,0)};
 const target=path.resolve(process.env.BACKUP_MANIFEST_PATH??`backup-manifest-${new Date().toISOString().replaceAll(':','-')}.json`);
 await writeFile(target,JSON.stringify(manifest,null,2),'utf8');
 console.log(`Backup manifest written to ${target}`);
}finally{await disconnectDatabase()}
