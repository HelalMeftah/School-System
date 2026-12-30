import { createHash, randomBytes } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { getDatabase } from '../config/database.js'
import { isAdmin, type UserRole } from '../lib/permissions.js'
export interface AuthUser{id:number;name:string;email:string;role:UserRole;school:string}
declare global{
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express{interface Request{user?:AuthUser;sessionToken?:string}}}
export const SESSION_COOKIE='madar_session'
export const SESSION_TTL_MS=8*60*60*1000
export const hashToken=(token:string)=>createHash('sha256').update(token).digest('hex')
export function parseCookies(header:string|undefined):Record<string,string>{
  const out:Record<string,string>={}
  for(const part of (header??'').split(';')){
    const i=part.indexOf('=')
    if(i<=0)continue
    const name=part.slice(0,i).trim()
    const value=part.slice(i+1).trim()
    try{out[name]=decodeURIComponent(value)}catch{out[name]=value}
  }
  return out
}
export async function createSession(res:Response,userId:number){
  const token=randomBytes(32).toString('base64url')
  const expires=new Date(Date.now()+SESSION_TTL_MS)
  await getDatabase().execute('INSERT INTO sessions (user_id,token_hash,expires_at) VALUES (?,?,?)',[userId,hashToken(token),expires])
  const secure=process.env.COOKIE_SECURE==='true'
  res.cookie(SESSION_COOKIE,token,{httpOnly:true,sameSite:'lax',secure,path:'/',maxAge:SESSION_TTL_MS})
  return token
}
export function clearSessionCookie(res:Response){res.clearCookie(SESSION_COOKIE,{httpOnly:true,sameSite:'lax',secure:process.env.COOKIE_SECURE==='true',path:'/'})}
interface SessionRow{id:number;full_name:string;email:string;role:UserRole;is_active:number;school_name:string|null}
export async function requireAuth(req:Request,res:Response,next:NextFunction){
  try{
    const token=parseCookies(req.headers.cookie)[SESSION_COOKIE]
    if(!token){res.status(401).json({error:'يلزم تسجيل الدخول.'});return}
    const [rows]=await getDatabase().execute<SessionRow[]>(
      `SELECT u.id,u.full_name,u.email,u.role,u.is_active,
        (SELECT setting_value FROM school_settings WHERE setting_key='school_name') AS school_name
       FROM sessions s JOIN users u ON u.id=s.user_id
       WHERE s.token_hash=? AND s.expires_at>NOW() LIMIT 1`,[hashToken(token)])
    const row=rows[0]
    if(!row||!row.is_active){res.status(401).json({error:'انتهت الجلسة أو الحساب غير مفعّل. سجّل الدخول مجددًا.'});return}
    req.user={id:row.id,name:row.full_name,email:row.email,role:row.role,school:row.school_name??'المؤسسة التعليمية'}
    req.sessionToken=token
    next()
  }catch(e){next(e)}
}
export function requireAdmin(req:Request,res:Response,next:NextFunction){
  if(!req.user||!isAdmin(req.user.role)){res.status(403).json({error:'هذه العملية مخصصة للمدير فقط.'});return}
  next()
}
export function requireRoles(...roles:UserRole[]){
  return (req:Request,res:Response,next:NextFunction)=>{
    if(!req.user||!roles.includes(req.user.role)){res.status(403).json({error:'ليست لديك صلاحية لتنفيذ هذه العملية.'});return}
    next()
  }
}
