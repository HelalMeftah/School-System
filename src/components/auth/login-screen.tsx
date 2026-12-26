import { useState, type FormEvent } from 'react'
import {
  ArrowLeft, Eye, EyeOff, GraduationCap, LockKeyhole, Mail,
  ShieldCheck, Users, BookOpen, UserRound, UserRoundCheck,
} from 'lucide-react'
import { DEMO_ACCOUNTS, DEMO_PASSWORD, validateDemoCredentials } from '../../lib/demo-credentials'
import { roleLabels, useAuthStore, type UserRole } from '../../stores/auth-store'

const roleOptions: { role: UserRole; icon: typeof ShieldCheck; description: string }[] = [
  { role: 'school_admin', icon: ShieldCheck, description: 'إدارة المدرسة والعمليات اليومية' },
  { role: 'teacher', icon: BookOpen, description: 'الفصول والحضور والدرجات' },
  { role: 'student', icon: GraduationCap, description: 'متابعة الدرجات والتقدم الدراسي' },
  { role: 'parent', icon: Users, description: 'متابعة الأبناء والحضور' },
  { role: 'super_admin', icon: UserRoundCheck, description: 'إدارة النظام والمدارس' },
]

export function LoginScreen() {
  const signIn = useAuthStore((state) => state.signIn)
  const [role, setRole] = useState<UserRole>('school_admin')
  const [email, setEmail] = useState(DEMO_ACCOUNTS.school_admin.email)
  const [password, setPassword] = useState(DEMO_PASSWORD)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const chooseRole = (nextRole: UserRole) => {
    setRole(nextRole)
    setEmail(DEMO_ACCOUNTS[nextRole].email)
    setError('')
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const validationError = validateDemoCredentials(role, email, password)
    if (validationError) {
      setError(validationError)
      return
    }
    setError('')
    signIn(role, email.trim().toLowerCase())
  }

  return (
    <main className="login-page" dir="rtl">
      <section className="login-showcase">
        <div className="login-brand"><span className="login-brand-mark"><GraduationCap size={25} /></span><span><strong>مَدار</strong><small>نظام الإدارة المدرسية</small></span></div>
        <div className="login-message">
          <span className="login-kicker">منظومة تعليمية متكاملة</span>
          <h1>كل تفاصيل مدرستك،<br /><em>في مكان واحد.</em></h1>
          <p>منصة تساعدك على إدارة العملية التعليمية بوضوح وسهولة، وتجمع الإدارة والمعلمين والطلاب وأولياء الأمور.</p>
          <div className="login-benefits">
            <span><ShieldCheck size={17} /> صلاحيات منظمة لكل مستخدم</span>
            <span><Users size={17} /> تجربة متصلة لجميع أطراف المدرسة</span>
            <span><LockKeyhole size={17} /> جلسة تجريبية محفوظة على هذا الجهاز</span>
          </div>
        </div>
        <div className="login-showcase-footer">مَدار · نحو تجربة تعليمية أفضل</div>
      </section>
      <section className="login-form-side">
        <form className="login-card" onSubmit={handleSubmit}>
          <div className="login-mobile-brand"><span className="login-brand-mark"><GraduationCap size={22} /></span><strong>مَدار</strong></div>
          <span className="login-eyebrow">مرحباً بعودتك</span>
          <h2>تسجيل الدخول</h2>
          <p className="login-intro">اختر نوع الحساب، وستظهر بيانات الدخول التجريبية الخاصة به.</p>
          <label className="login-label">نوع الحساب</label>
          <div className="role-grid">
            {roleOptions.map(({ role: itemRole, icon: Icon, description }) => (
              <button type="button" key={itemRole} className={`role-option ${role === itemRole ? 'selected' : ''}`} onClick={() => chooseRole(itemRole)} aria-pressed={role === itemRole}>
                <Icon size={18} /><span><strong>{roleLabels[itemRole]}</strong><small>{description}</small></span><i />
              </button>
            ))}
          </div>
          <label className="login-label" htmlFor="login-email">البريد الإلكتروني</label>
          <div className="login-input-wrap"><Mail size={17} /><input id="login-email" type="email" autoComplete="username" value={email} onChange={(event) => { setEmail(event.target.value); setError('') }} placeholder="name@school.edu" aria-describedby="demo-account-hint" required /></div>
          <label className="login-label" htmlFor="login-password">كلمة المرور</label>
          <div className="login-input-wrap"><LockKeyhole size={17} /><input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => { setPassword(event.target.value); setError('') }} required /><button type="button" aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
          {error && <p className="login-error" role="alert" aria-live="polite">{error}</p>}
          <button className="login-submit" type="submit">الدخول إلى النظام <ArrowLeft size={17} /></button>
          <div className="demo-hint" id="demo-account-hint"><UserRound size={15} /><span>بيانات الحساب التجريبي: <bdi>{DEMO_ACCOUNTS[role].email}</bdi><br />كلمة المرور: <bdi>{DEMO_PASSWORD}</bdi></span></div>
          <small className="login-disclaimer">نسخة تجريبية ببيانات محلية، وليست نظام مصادقة إنتاجياً.</small>
        </form>
      </section>
    </main>
  )
}
