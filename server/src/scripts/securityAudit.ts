import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

type Finding={severity:'critical'|'high'|'medium'|'info';check:string;message:string};
const findings:Finding[]=[];
const add=(severity:Finding['severity'],check:string,message:string)=>findings.push({severity,check,message});

const weakMarkers=['development-access-secret','change-before-production','development-refresh','development-reset','development-otp'];
if(env.NODE_ENV!=='production')add('info','environment','Security audit is running outside production mode.');
for(const [name,value] of Object.entries({ACCESS_TOKEN_SECRET:env.ACCESS_TOKEN_SECRET,REFRESH_TOKEN_PEPPER:env.REFRESH_TOKEN_PEPPER,PASSWORD_RESET_PEPPER:env.PASSWORD_RESET_PEPPER,OTP_PEPPER:env.OTP_PEPPER})){
 if(weakMarkers.some(marker=>value.toLowerCase().includes(marker)))add('critical','secret-strength',`${name} contains a development marker.`);
 if(new Set(value).size<12)add('high','secret-entropy',`${name} appears to have low character diversity.`);
}
if(env.NODE_ENV==='production'&&!env.COOKIE_SECURE)add('critical','cookies','COOKIE_SECURE must be enabled in production.');
if(env.NODE_ENV==='production'&&env.COOKIE_SAME_SITE==='none'&&!env.COOKIE_DOMAIN)add('medium','cookies','Cross-site cookies should use an explicit cookie domain.');
if(env.NODE_ENV==='production'&&env.ENABLE_DEV_SEED)add('critical','seed','ENABLE_DEV_SEED must be false in production.');
if(env.NODE_ENV==='production'&&env.STORAGE_DRIVER!=='s3')add('critical','storage','Production private files must use S3-compatible storage.');
if(env.NODE_ENV==='production'&&env.MAIL_MODE!=='smtp')add('critical','mail','Production email delivery must use SMTP.');
if(env.NODE_ENV==='production'&&env.OTP_DELIVERY_MODE!=='webhook')add('critical','otp','Production OTP delivery must use the provider webhook.');
if(env.CORS_ALLOWED_ORIGINS.some(origin=>origin==='*'))add('critical','cors','Wildcard CORS origin is not allowed.');
if(env.TRUST_PROXY==='true')add('medium','proxy','Use an explicit trusted proxy hop count or subnet instead of true.');

const sourceRoot=path.resolve('src');
const sourceFiles:string[]=[];
const walk=async(directory:string):Promise<void>=>{for(const entry of await readdir(directory,{withFileTypes:true})){const file=path.join(directory,entry.name);if(entry.isDirectory())await walk(file);else if(/\.ts$/.test(entry.name))sourceFiles.push(file)}};
await walk(sourceRoot);
for(const file of sourceFiles){const content=await readFile(file,'utf8');if(/console\.log\s*\(/.test(content)&&!file.endsWith('securityAudit.ts'))add('medium','logging',`console.log found in ${path.relative(sourceRoot,file)}; use the structured logger.`);if(/passwordHash[^\n]{0,100}select:\s*true/i.test(content))add('critical','sensitive-fields',`Password hash may be selectable in ${path.relative(sourceRoot,file)}.`);}

const critical=findings.filter(item=>item.severity==='critical').length;
const high=findings.filter(item=>item.severity==='high').length;
console.log(JSON.stringify({generatedAt:new Date().toISOString(),environment:env.NODE_ENV,summary:{critical,high,medium:findings.filter(x=>x.severity==='medium').length,info:findings.filter(x=>x.severity==='info').length},findings},null,2));
if(critical||high)process.exitCode=1;
