import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, Building2, Eye, EyeOff, GraduationCap, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { api } from '../../services/api'
import { useAuthStore } from '../../stores/auth-store'

export function LoginScreen(){
  const setUser=useAuthStore(s=>s.setUser)
  const [mode,setMode]=useState<'loading'|'setup'|'login'|'error'>('loading')
  const [schoolName,setSchoolName]=useState('')
  const [fullName,setFullName]=useState('')
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [confirm,setConfirm]=useState('')
  const [showPassword,setShowPassword]=useState(false)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const checkSetup=useCallback(async()=>{setMode('loading');setError('');try{const result=await api.setupStatus();setMode(result.needsSetup?'setup':'login')}catch(e){setMode('error');setError(e instanceof Error?e.message:'تعذر الاتصال بالخادم.')}},[])
  useEffect(()=>{let cancelled=false;api.setupStatus().then(result=>{if(!cancelled)setMode(result.needsSetup?'setup':'login')}).catch((e:unknown)=>{if(!cancelled){setMode('error');setError(e instanceof Error?e.message:'تعذر الاتصال بالخادم.')}});return()=>{cancelled=true}},[])
  const submit=async(event:FormEvent)=>{
    event.preventDefault();if(busy)return;setError('')
    if(mode==='setup'&&password!==confirm){setError('كلمتا المرور غير متطابقتين.');return}
    setBusy(true)
    try{const user=mode==='setup'?await api.setup({schoolName,fullName,email,password}):await api.login(email,password);setUser(user)}
    catch(e){setError(e instanceof Error?e.message:'تعذر تسجيل الدخول.')}finally{setBusy(false)}
  }
  const isSetup=mode==='setup'
  return <main className="login-page" dir="rtl">
    <section className="login-showcase"><div className="login-brand"><span className="login-brand-mark"><GraduationCap size={25}/></span><span><strong>مَدار</strong><small>نظام الإدارة المدرسية</small></span></div>
      <div className="login-message"><span className="login-kicker">نظام محلي للمؤسسة</span><h1>كل تفاصيل مدرستك،<br/><em>في مكان واحد.</em></h1><p>بيانات المؤسسة محفوظة محليًا على هذا الجهاز، والدخول بحساب حقيقي وصلاحيات يفرضها النظام.</p>
      <div className="login-benefits"><span><ShieldCheck size={17}/> صلاحيات منظمة لكل مستخدم</span><span><LockKeyhole size={17}/> كلمات مرور مجزأة وجلسات آمنة</span></div></div>
      <div className="login-showcase-footer">مَدار · نحو تجربة تعليمية أفضل</div></section>
    <section className="login-form-side"><form className="login-card" onSubmit={submit} aria-busy={busy}>
      <div className="login-mobile-brand"><span className="login-brand-mark"><GraduationCap size={22}/></span><strong>مَدار</strong></div>
      <span className="login-eyebrow">{isSetup?'الإعداد الأول':'مرحباً بعودتك'}</span>
      <h2>{mode==='loading'?'جارٍ التحقق…':isSetup?'إنشاء حساب المدير':'تسجيل الدخول'}</h2>
      <p className="login-intro">{isSetup?'لا توجد حسابات بعد. أنشئ حساب مدير المؤسسة؛ سيُحفظ في قاعدة البيانات ولن يظهر هذا الإعداد مجددًا.':'أدخل بريدك وكلمة المرور كما أنشأهما المدير.'}</p>
      {mode==='loading'&&<p role="status">جارٍ الاتصال بالخادم المحلي…</p>}
      {mode!=='loading'&&mode!=='error'&&<>
      {isSetup&&<><label className="login-label" htmlFor="school-name">اسم المؤسسة / المدرسة</label><div className="login-input-wrap"><Building2 size={17}/><input id="school-name" value={schoolName} disabled={busy} onChange={e=>setSchoolName(e.target.value)} required maxLength={160}/></div>
      <label className="login-label" htmlFor="full-name">اسم المدير</label><div className="login-input-wrap"><UserRound size={17}/><input id="full-name" autoComplete="name" value={fullName} disabled={busy} onChange={e=>setFullName(e.target.value)} required maxLength={160}/></div></>}
      <label className="login-label" htmlFor="login-email">البريد الإلكتروني</label>
      <div className="login-input-wrap"><Mail size={17}/><input id="login-email" type="email" autoComplete="username" value={email} disabled={busy} onChange={e=>{setEmail(e.target.value);setError('')}} placeholder="admin@school.edu" required/></div>
      <label className="login-label" htmlFor="login-password">كلمة المرور</label>
      <div className="login-input-wrap"><LockKeyhole size={17}/><input id="login-password" type={showPassword?'text':'password'} autoComplete={isSetup?'new-password':'current-password'} value={password} disabled={busy} onChange={e=>{setPassword(e.target.value);setError('')}} minLength={isSetup?10:undefined} required/><button type="button" disabled={busy} aria-label={showPassword?'إخفاء كلمة المرور':'إظهار كلمة المرور'} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
      {isSetup&&<><label className="login-label" htmlFor="confirm-password">تأكيد كلمة المرور</label><div className="login-input-wrap"><LockKeyhole size={17}/><input id="confirm-password" type={showPassword?'text':'password'} autoComplete="new-password" value={confirm} disabled={busy} onChange={e=>setConfirm(e.target.value)} minLength={10} required/></div><small className="login-disclaimer">10 أحرف على الأقل. احفظها في مكان آمن؛ لا توجد كلمة مرور افتراضية.</small></>}
      </>}
      {error&&<p className="login-error" role="alert" aria-live="polite">{error}</p>}
      {mode==='error'&&<button className="login-submit" type="button" onClick={()=>void checkSetup()}>إعادة المحاولة</button>}
      {(mode==='login'||mode==='setup')&&<button className="login-submit" type="submit" disabled={busy}>{busy?'جارٍ التنفيذ…':isSetup?'إنشاء المدير والدخول':'الدخول إلى النظام'} <ArrowLeft size={17}/></button>}
    </form></section>
  </main>
}
