import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
const scryptAsync=(password:string,salt:Buffer,keylen:number,opts:{N:number;r:number;p:number})=>new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,keylen,opts,(err,key)=>err?reject(err):resolve(key)))
const N=16384,r=8,p=1,KEYLEN=64
export async function hashPassword(password:string):Promise<string>{
  const salt=randomBytes(16)
  const key=await scryptAsync(password,salt,KEYLEN,{N,r,p})
  return ['scrypt',N,r,p,salt.toString('base64url'),key.toString('base64url')].join('$')
}
export async function verifyPassword(password:string,stored:string):Promise<boolean>{
  try{
    const [scheme,n,rr,pp,saltB64,keyB64]=stored.split('$')
    if(scheme!=='scrypt'||!n||!rr||!pp||!saltB64||!keyB64)return false
    const expected=Buffer.from(keyB64,'base64url')
    if(expected.length===0)return false
    const actual=await scryptAsync(password,Buffer.from(saltB64,'base64url'),expected.length,{N:Number(n),r:Number(rr),p:Number(pp)})
    return actual.length===expected.length && timingSafeEqual(actual,expected)
  }catch{return false}
}
