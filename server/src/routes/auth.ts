import { Router } from 'express'
import { z } from 'zod'
import { getDatabase, type DbResult } from '../config/database.js'
import { audit } from '../lib/audit.js'
import { normalizedEmail } from '../lib/email.js'
import { hashPassword, verifyPassword } from '../lib/password.js'
import { clearSessionCookie, createSession, hashToken, parseCookies, requireAuth, SESSION_COOKIE } from '../middleware/auth.js'

export const authRouter=Router()
const passwordSchema=z.string().min(10,'كلمة المرور 10 أحرف على الأقل').max(128)
const setupSchema=z.object({schoolName:z.string().trim().min(2).max(160),fullName:z.string().trim().min(2).max(160),email:normalizedEmail,password:passwordSchema})
const loginSchema=z.object({email:normalizedEmail,password:z.string().min(1).max(128)})
interface UserRow{id:number;full_name:string;email:string;password_hash:string;role:string;is_active:number}
async function userCount(){const [r]=await getDatabase().execute<{total:number}[]>('SELECT COUNT(*) AS total FROM users');return Number(r[0]?.total??0)}
async function schoolName(){const [r]=await getDatabase().execute<{setting_value:string}[]>("SELECT setting_value FROM school_settings WHERE setting_key='school_name' LIMIT 1");return r[0]?.setting_value??'المؤسسة التعليمية'}
const pub=async(u:UserRow)=>({id:u.id,name:u.full_name,email:u.email,role:u.role,school:await schoolName()})

authRouter.get('/setup-status',async(_req,res,next)=>{try{res.json({needsSetup:(await userCount())===0})}catch(e){next(e)}})

authRouter.post('/setup',async(req,res,next)=>{
  const parsed=setupSchema.safeParse(req.body)
  if(!parsed.success){res.status(400).json({error:'تحقق من بيانات الإعداد وكلمة المرور (10 أحرف على الأقل).'});return}
  const conn=await getDatabase().getConnection()
  try{
    await conn.beginTransaction()
    const [count]=await conn.execute<{total:number}[]>('SELECT COUNT(*) AS total FROM users FOR UPDATE')
    if(Number(count[0]?.total??0)>0){await conn.rollback();res.status(409).json({error:'تم إعداد النظام مسبقًا. سجّل الدخول بحساب المدير.'});return}
    const hash=await hashPassword(parsed.data.password)
    const [result]=await conn.execute<DbResult>('INSERT INTO users (full_name,email,password_hash,role,is_active) VALUES (?,?,?,\'school_admin\',TRUE)',[parsed.data.fullName,parsed.data.email,hash])
    await conn.execute("INSERT INTO school_settings (setting_key,setting_value) VALUES ('school_name',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)",[parsed.data.schoolName])
    await conn.commit()
    await createSession(res,result.insertId)
    await audit(result.insertId,'setup.create_admin','users',result.insertId)
    res.status(201).json({data:{id:result.insertId,name:parsed.data.fullName,email:parsed.data.email,role:'school_admin',school:parsed.data.schoolName}})
  }catch(e){await conn.rollback().catch(()=>{});next(e)}finally{conn.release()}
})

const attempts=new Map<string,{count:number;resetAt:number}>()
const MAX_LOGIN_ATTEMPT_KEYS=10_000
const LOGIN_ATTEMPT_WINDOW_MS=15*60*1000
export function loginRateLimited(key:string,now=Date.now()):boolean{
  const a=attempts.get(key)
  if(!a)return false
  if(a.resetAt<=now){attempts.delete(key);return false}
  return a.count>=10
}
function recordFailure(key:string){
  const now=Date.now()
  const a=attempts.get(key)
  if(!a||a.resetAt<=now){
    if(attempts.size>=MAX_LOGIN_ATTEMPT_KEYS){
      for(const [storedKey,entry] of attempts){
        if(entry.resetAt<=now)attempts.delete(storedKey)
      }
      if(attempts.size>=MAX_LOGIN_ATTEMPT_KEYS){
        const oldestKey=attempts.keys().next().value
        if(oldestKey!==undefined)attempts.delete(oldestKey)
      }
    }
    attempts.set(key,{count:1,resetAt:now+LOGIN_ATTEMPT_WINDOW_MS})
  }else{
    a.count++
  }
}

authRouter.post('/login',async(req,res,next)=>{
  const parsed=loginSchema.safeParse(req.body)
  if(!parsed.success){res.status(400).json({error:'أدخل بريدًا إلكترونيًا وكلمة مرور صحيحين.'});return}
  const key=`${req.ip}:${parsed.data.email}`
  if(loginRateLimited(key)){res.status(429).json({error:'محاولات دخول كثيرة. انتظر 15 دقيقة ثم حاول مجددًا.'});return}
  try{
    const [rows]=await getDatabase().execute<UserRow[]>('SELECT * FROM users WHERE email=? LIMIT 1',[parsed.data.email])
    const user=rows[0]
    const ok=user?await verifyPassword(parsed.data.password,user.password_hash):false
    if(!user||!ok||!user.is_active){recordFailure(key);res.status(401).json({error:'البريد الإلكتروني أو كلمة المرور غير صحيحة، أو الحساب غير مفعّل.'});return}
    attempts.delete(key)
    await createSession(res,user.id)
    await audit(user.id,'auth.login','users',user.id)
    res.json({data:await pub(user)})
  }catch(e){next(e)}
})

authRouter.post('/logout',requireAuth,async(req,res,next)=>{
  try{
    const token=parseCookies(req.headers.cookie)[SESSION_COOKIE]
    if(token)await getDatabase().execute('DELETE FROM sessions WHERE token_hash=?',[hashToken(token)])
    clearSessionCookie(res)
    await audit(req.user!.id,'auth.logout','users',req.user!.id)
    res.json({data:{ok:true}})
  }catch(e){next(e)}
})
authRouter.get('/me',requireAuth,(req,res)=>{res.json({data:req.user})})

authRouter.post('/change-password',requireAuth,async(req,res,next)=>{
  const p=z.object({currentPassword:z.string().min(1).max(128),newPassword:passwordSchema}).safeParse(req.body)
  if(!p.success){res.status(400).json({error:'كلمة المرور الجديدة 10 أحرف على الأقل.'});return}
  try{
    const [rows]=await getDatabase().execute<UserRow[]>('SELECT * FROM users WHERE id=? LIMIT 1',[req.user!.id])
    const user=rows[0]
    if(!user||!(await verifyPassword(p.data.currentPassword,user.password_hash))){res.status(401).json({error:'كلمة المرور الحالية غير صحيحة.'});return}
    await getDatabase().execute('UPDATE users SET password_hash=? WHERE id=?',[await hashPassword(p.data.newPassword),req.user!.id])
    // A password change must end sessions on other devices; keep this one.
    if(req.sessionToken)await getDatabase().execute('DELETE FROM sessions WHERE user_id=? AND token_hash<>?',[req.user!.id,hashToken(req.sessionToken)])
    else await getDatabase().execute('DELETE FROM sessions WHERE user_id=?',[req.user!.id])
    await audit(req.user!.id,'auth.change_password','users',req.user!.id)
    res.json({data:{ok:true}})
  }catch(e){next(e)}
})
