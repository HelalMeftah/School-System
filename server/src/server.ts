import 'dotenv/config'
import { existsSync } from 'node:fs'
import path from 'node:path'
import cors from 'cors'
import express, { type ErrorRequestHandler } from 'express'
import helmet from 'helmet'
import { authRouter } from './routes/auth.js'
import { healthRouter } from './routes/health.js'
import { resourcesRouter } from './routes/resources.js'

const app=express()
const port=Number(process.env.PORT??4000)
const allowedOrigins=(process.env.CLIENT_ORIGIN??'http://localhost:5173').split(',').map(s=>s.trim()).filter(Boolean)
app.disable('x-powered-by')
app.use(helmet({contentSecurityPolicy:false}))
app.use(cors({origin:(origin,cb)=>{if(!origin||allowedOrigins.includes(origin))cb(null,true);else cb(new Error('CORS'))},credentials:true}))
app.use(express.json({limit:'1mb'}))
app.get('/api',(_req,res)=>{res.json({name:'Madar API',version:'2.0.0'})})
app.use('/api/health',healthRouter)
app.use('/api/auth',authRouter)
app.use('/api',resourcesRouter)
app.use('/api',(_req,res)=>{res.status(404).json({error:'المسار غير موجود.'})})

const staticDir=process.env.STATIC_DIR??path.resolve(process.cwd(),'public')
if(existsSync(path.join(staticDir,'index.html'))){
  app.use(express.static(staticDir,{index:false,maxAge:'1h'}))
  app.get(/^(?!\/api\/).*/,(_req,res)=>{res.sendFile(path.join(staticDir,'index.html'))})
}
const errorHandler:ErrorRequestHandler=(error,_req,res,next)=>{void next;
  const code=(error as {code?:string})?.code
  if(code==='ER_DUP_ENTRY'){res.status(409).json({error:'يوجد سجل بنفس القيمة الفريدة (مثل البريد أو الرقم).'});return}
  if(code==='ER_NO_REFERENCED_ROW_2'||code==='ER_ROW_IS_REFERENCED_2'){res.status(409).json({error:'العملية مرتبطة بسجلات أخرى ولا يمكن إتمامها الآن.'});return}
  if(code&&(code.startsWith('ER_')||['ECONNREFUSED','ENOTFOUND','ETIMEDOUT','PROTOCOL_CONNECTION_LOST'].includes(code))){res.status(503).json({error:'تعذر الاتصال بقاعدة البيانات. تحقق من تشغيل MySQL وإعدادات الخادم.'});return}
  console.error(error)
  res.status(500).json({error:'حدث خطأ داخلي في الخادم.'})
}
app.use(errorHandler)
app.listen(port,'0.0.0.0',()=>{console.log(`Madar listening on http://localhost:${port}`)})
