import { useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { AppearanceControls } from './components/shared/appearance-controls'
import { LoginScreen } from './components/auth/login-screen'
import { ProtectedRoute } from './components/auth/protected-route'
import { canAccessSection, roleLabels, useAuthStore } from './stores/auth-store'
import { classesSeed, studentsSeed, teachersSeed, type Student } from './data/mock-data'
import { toCsv } from './lib/csv'
import { createStudent as createStudentRecord, getStudents } from './services/students-api'
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, CalendarCheck, ClipboardList,
  Settings, Search, Bell, ChevronDown, Plus, ArrowUpLeft, MoreHorizontal,
  TrendingUp, Clock3, CalendarDays, Download,
  Menu, X, CheckCircle2, AlertCircle, BookMarked, Building2,
  ChevronLeft, Sparkles
} from 'lucide-react'

type Section = 'dashboard' | 'students' | 'teachers' | 'classes' | 'attendance' | 'grades'

const initialStudents: Student[] = studentsSeed

const navItems = [
  { id:'dashboard', label:'لوحة التحكم', icon:LayoutDashboard },
  { id:'students', label:'إدارة الطلاب', icon:Users, count:true },
  { id:'teachers', label:'المعلمون', icon:GraduationCap },
  { id:'classes', label:'الفصول الدراسية', icon:BookOpen },
  { id:'attendance', label:'الحضور والغياب', icon:CalendarCheck },
  { id:'grades', label:'الدرجات والتقييم', icon:ClipboardList },
] as const

const pageTitles: Record<Section,string> = { dashboard:'لوحة التحكم', students:'إدارة الطلاب', teachers:'إدارة المعلمين', classes:'الفصول الدراسية', attendance:'الحضور والغياب', grades:'الدرجات والتقييم' }

function AuthenticatedApp() {
  const user = useAuthStore((state) => state.user)!
  const signOut = useAuthStore((state) => state.signOut)
  const [section,setSection] = useState<Section>('dashboard')
  const [students,setStudents] = useState(initialStudents)
  const [studentsLoading,setStudentsLoading] = useState(true)
  const [studentsSource,setStudentsSource] = useState<'api' | 'demo'>('demo')
  const [query,setQuery] = useState('')
  const [filter,setFilter] = useState('الكل')
  const [showAdd,setShowAdd] = useState(false)
  const [mobileOpen,setMobileOpen] = useState(false)
  const [newName,setNewName] = useState('')
  const [newGrade,setNewGrade] = useState('الصف الأول')
  const [notice,setNotice] = useState('')
  const [period,setPeriod] = useState('هذا الأسبوع')
  const [sortBy,setSortBy] = useState<'name'|'attendance'>('name')
  useEffect(() => {
    let active = true

    getStudents()
      .then((records) => {
        if (!active) return
        setStudents(records)
        setStudentsSource('api')
      })
      .catch(() => {
        if (!active) return
        setStudents(initialStudents)
        setStudentsSource('demo')
        setNotice('تعذر الاتصال بقاعدة البيانات؛ يتم عرض بيانات تجريبية غير محفوظة.')
      })
      .finally(() => {
        if (active) setStudentsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const dateLabel = new Intl.DateTimeFormat('ar-SA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())

  const filteredStudents = useMemo(() => students.filter(s => (s.name.includes(query.trim()) || s.id.toLowerCase().includes(query.trim().toLowerCase())) && (filter==='الكل' || s.status===filter)).sort((a,b)=> sortBy==='attendance' ? Number.parseFloat(a.attendance)-Number.parseFloat(b.attendance) : a.name.localeCompare(b.name,'ar')),[students,query,filter,sortBy])

  const addStudent = async () => {
    const cleanName = newName.trim().replace(/\s+/g,' ')
    if (cleanName.length < 3 || cleanName.length > 80) { setNotice('اسم الطالب يجب أن يكون بين 3 و80 حرفًا.'); return }
    if (students.some((student) => student.name.trim().toLowerCase() === cleanName.toLowerCase() && student.grade === newGrade)) { setNotice('يوجد طالب بنفس الاسم في هذا الصف؛ تحقق قبل الإضافة.'); return }
    try {
      if (studentsSource === 'api') {
        const created = await createStudentRecord({ name: cleanName, grade: newGrade })
        setStudents((previous) => [created, ...previous])
        setNotice('تم حفظ الطالب في قاعدة البيانات بنجاح.')
      } else {
        const initials = cleanName.split(' ').slice(0, 2).map((part) => part[0]).join('')
        setStudents((previous) => [{
          id: `LOCAL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          name: cleanName,
          grade: newGrade,
          className: '1 / أ',
          status: 'نشط',
          attendance: '100%',
          avatar: initials,
          color: 'mint',
          guardian: '—',
          phone: '',
        }, ...previous])
        setNotice('أضيف الطالب محلياً فقط؛ لن تُحفظ البيانات بعد إغلاق الصفحة.')
      }
      setNewName('')
      setShowAdd(false)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'تعذر حفظ الطالب.')
    }
  }

  const exportStudents = () => {
    const rows = [['رقم الطالب','اسم الطالب','الصف','الفصل','الحالة','الحضور'],...filteredStudents.map(s=>[s.id,s.name,s.grade,s.className,s.status,s.attendance])]
    const csv = toCsv(rows)
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}))
    const a = document.createElement('a'); a.href=url; a.download='school-students.csv'; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const pageNav = (id:Section) => { if (!canAccessSection(user.role, id)) return; setSection(id); setMobileOpen(false); setQuery(''); setFilter('الكل') }

  return <div className="app-shell">
    {mobileOpen && <button className="mobile-scrim" onClick={()=>setMobileOpen(false)} aria-label="إغلاق القائمة" />}
    <aside className={`sidebar ${mobileOpen?'sidebar-open':''}`}>
      <div className="brand"><div className="brand-mark"><GraduationCap size={23}/></div><div><strong>مَدار</strong><span>نظام الإدارة المدرسية</span></div><button className="close-sidebar" onClick={()=>setMobileOpen(false)}><X size={19}/></button></div>
      <div className="school-switch"><div className="school-avatar"><Building2 size={19}/></div><div><strong>مدارس الريادة الأهلية</strong><span>الفرع الرئيسي · الرياض</span></div><ChevronDown size={16}/></div>
      <div className="nav-caption">القائمة الرئيسية</div>
      <nav className="main-nav">{navItems.filter(item => canAccessSection(user.role, item.id)).map(item=>{const Icon=item.icon;return <button key={item.id} className={`nav-item ${section===item.id?'active':''}`} onClick={()=>pageNav(item.id)}><Icon size={19}/><span>{item.label}</span>{'count' in item && <small>{students.length}</small>}</button>})}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><Sparkles size={17}/></div><strong>هل تحتاج إلى مساعدة؟</strong><p>فريق الدعم جاهز لمساعدتك في إدارة مدرستك.</p><button onClick={()=>pageNav('attendance')}>مركز المساعدة <ArrowUpLeft size={14}/></button></div><button className="nav-item settings-item" onClick={()=>setNotice('يمكنك تغيير المظهر والاتجاه من أدوات الشريط العلوي')}><Settings size={19}/><span>الإعدادات</span></button><div className="profile"><div className="profile-avatar">{user.name.slice(0,1)}</div><div><strong>{user.name}</strong><span>{roleLabels[user.role]}</span></div><button className="logout-icon" onClick={signOut} aria-label="تسجيل الخروج" title="تسجيل الخروج"><ArrowUpLeft size={17}/></button></div></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="topbar-right"><button className="mobile-menu" onClick={()=>setMobileOpen(true)}><Menu size={21}/></button><div className="breadcrumb">الرئيسية <ChevronLeft size={14}/> <strong>{pageTitles[section]}</strong></div></div><div className="topbar-actions"><AppearanceControls/><div className="date-chip"><CalendarDays size={16}/> {dateLabel}</div><button className="icon-button notification" aria-label="الإشعارات" onClick={()=>setNotice('لديك تنبيهان يتطلبان المتابعة: غياب متكرر ودرجات غير مكتملة')}><Bell size={19}/><i/></button><button className="top-user logout-button" onClick={signOut} title="تسجيل الخروج"><div className="profile-avatar">{user.name.slice(0,1)}</div><span>{user.name}</span><ArrowUpLeft size={15}/></button></div></header>

      <div className="content">
        <div className="page-heading"><div><div className="eyebrow">{dateLabel} <span>•</span> الفصل الدراسي الأول</div><h1>{section==='dashboard'?`مرحباً بك، ${user.name} 👋`:pageTitles[section]}</h1><p>{section==='dashboard'?'إليك ملخص أداء المدرسة وكل ما تحتاج لمتابعته اليوم.':'تابع بيانات المدرسة ونظّم العمليات اليومية بكل سهولة.'}</p></div>{canAccessSection(user.role, 'students') && <div className="heading-actions"><button className="btn-secondary" onClick={exportStudents}><Download size={16}/> تصدير البيانات</button><button className="btn-primary" onClick={()=>{setSection('students');setShowAdd(true)}}><Plus size={17}/> {section==='students'?'إضافة طالب':'إجراء جديد'}</button></div>}</div>

        {section==='dashboard' && <Dashboard period={period} setPeriod={setPeriod} students={students} go={pageNav}/>}
        {section==='students' && <><div className="data-source-note" role="status">{studentsLoading ? 'جارٍ تحميل سجلات الطلاب...' : studentsSource === 'api' ? 'متصل بقاعدة البيانات عبر API' : 'وضع تجريبي: البيانات المعروضة محلية فقط'}</div><Students students={filteredStudents} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} sortBy={sortBy} setSortBy={setSortBy} onAdd={()=>setShowAdd(true)}/></>}
        {section==='teachers' && <Directory title="المعلمون" subtitle="قائمة الكادر التعليمي بالمدرسة" people={[['أحمد عبدالله','رياضيات','12 سنة','أع','mint'],['ريم خالد','لغة عربية','8 سنوات','رك','lavender'],['خالد محمد','علوم','10 سنوات','خم','peach'],['نورة سعد','لغة إنجليزية','6 سنوات','نس','pink']]} />}
        {section==='classes' && <Classes/>}
        {section==='attendance' && <Attendance/>}
        {section==='grades' && <Grades/>}
      </div>
      <footer className="footer"><span>© 2026 مَدار لإدارة المدارس</span><span>صُنع بعناية لتجربة تعليمية أفضل</span></footer>
    </main>

    {showAdd && <div className="modal-backdrop" onClick={()=>setShowAdd(false)} onKeyDown={e=>{if(e.key==='Escape')setShowAdd(false)}}><div className="modal" role="dialog" aria-modal="true" aria-label="إضافة طالب جديد" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="modal-kicker">سجل المدرسة</span><h2>إضافة طالب جديد</h2></div><button className="icon-button" onClick={()=>setShowAdd(false)}><X size={19}/></button></div><label>اسم الطالب</label><input autoFocus value={newName} onChange={e=>setNewName(e.target.value)} placeholder="أدخل الاسم الكامل" maxLength={80} autoComplete="name"/><label>الصف الدراسي</label><select value={newGrade} onChange={e=>setNewGrade(e.target.value)}>{['الصف الأول','الصف الثاني','الصف الثالث','الصف الرابع','الصف الخامس','الصف السادس'].map(x=><option key={x}>{x}</option>)}</select><div className="modal-actions"><button className="btn-secondary" onClick={()=>setShowAdd(false)}>إلغاء</button><button className="btn-primary" onClick={addStudent} disabled={!newName.trim()}><Plus size={16}/> حفظ الطالب</button></div></div></div>}
    {notice && <div className="toast"><CheckCircle2 size={18}/>{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
  </div>
}

function Dashboard({period,setPeriod,students,go}:{period:string;setPeriod:(v:string)=>void;students:Student[];go:(v:Section)=>void}) {
  const scheduleDate = new Intl.DateTimeFormat('ar-SA', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const attendanceAverage = students.length ? (students.reduce((total, student) => total + Number.parseFloat(student.attendance), 0) / students.length).toFixed(1) : '0.0'
  const stats = [{label:'إجمالي الطلاب',value:String(students.length),change:'—',up:true,icon:Users,tone:'violet',note:'في البيانات التجريبية الحالية'},{label:'الكادر التعليمي',value:String(teachersSeed.length),change:'—',up:true,icon:GraduationCap,tone:'blue',note:'في البيانات التجريبية الحالية'},{label:'متوسط الحضور',value:`${attendanceAverage}%`,change:'—',up:true,icon:CalendarCheck,tone:'green',note:'محسوب من سجلات الطلاب التجريبية'},{label:'الفصول النشطة',value:String(classesSeed.length),change:'—',up:false,icon:BookOpen,tone:'orange',note:'في البيانات التجريبية الحالية'}]
  const bars=[42,58,49,70,62,83,67,91,76,88,72,96]
  return <>
    <div className="welcome-banner"><div className="welcome-copy"><div className="welcome-tag"><Sparkles size={13}/> نظرة عامة</div><h2>مدرستك تسير بخطى رائعة!</h2><p>استمر في متابعة المؤشرات اليومية للحفاظ على بيئة تعليمية متميزة.</p><button onClick={()=>go('attendance')}>متابعة الحضور <ArrowUpLeft size={15}/></button></div><div className="banner-art"><div className="art-circle circle-one"/><div className="art-circle circle-two"/><div className="art-cap"><GraduationCap size={62}/></div><div className="art-star star-a">✦</div><div className="art-star star-b">✧</div></div><div className="banner-side-note"><span>مؤشر الأداء العام</span><strong>ممتاز <span>↗</span></strong><small>أعلى من الشهر الماضي</small></div></div>
    <div className="section-title-row"><div><h2>نظرة عامة على المدرسة</h2><p>أهم مؤشرات الأداء في مكان واحد</p></div><select className="period-select" value={period} onChange={e=>setPeriod(e.target.value)}><option>هذا الأسبوع</option><option>هذا الشهر</option><option>هذا الفصل</option></select></div>
    <div className="stats-grid">{stats.map(s=>{const Icon=s.icon;return <div className="stat-card" key={s.label}><div className="stat-top"><span>{s.label}</span><div className={`stat-icon ${s.tone}`}><Icon size={19}/></div></div><div className="stat-value">{s.value}</div><div className="stat-bottom"><span className="stat-change"><TrendingUp size={14}/>{s.change}</span><span>{s.note}</span></div></div>})}</div>
    <div className="dashboard-grid"><section className="panel attendance-panel"><div className="panel-heading"><div><h3>إحصائيات الحضور</h3><p>معدل حضور الطلاب خلال آخر ١٢ أسبوعاً</p></div><button className="more-button" aria-label="عرض تفاصيل الحضور" onClick={()=>go('attendance')}><MoreHorizontal size={20}/></button></div><div className="chart-legend"><span><i className="legend-dot present"/> الحضور</span><span><i className="legend-dot absent"/> الغياب</span></div><div className="bar-chart"><div className="chart-y-labels"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div><div className="chart-plot"><div className="chart-grid-lines"><i/><i/><i/><i/><i/></div><div className="bars">{bars.map((v,i)=><div className="bar-group" key={i}><div className="bar-pair"><div className="bar absent-bar" style={{height:`${100-v}%`}}/><div className="bar present-bar" style={{height:`${v}%`}}/></div><span>{['أ','ب','ج','د','هـ','و','ز','ح','ط','ي','ك','ل'][i]}</span></div>)}</div></div></div></section>
    <section className="panel schedule-panel"><div className="panel-heading"><div><h3>جدول اليوم</h3><p>{scheduleDate}</p></div><button className="text-link" onClick={()=>go('classes')}>عرض الجدول <ArrowUpLeft size={14}/></button></div><div className="schedule-list">{[['07:30','الرياضيات','الصف الثالث - أ','أحمد عبدالله','violet'],['09:00','اللغة العربية','الصف السادس - ب','ريم خالد','blue'],['10:30','العلوم','الصف الرابع - أ','خالد محمد','green'],['12:00','اللغة الإنجليزية','الصف الخامس - ج','نورة سعد','orange']].map((x,i)=><div className="schedule-item" key={x[0]}><div className="schedule-time">{x[0]}</div><div className={`schedule-line ${x[4]}`}/><div className="schedule-info"><strong>{x[1]}</strong><span>{x[2]} · {x[3]}</span></div><span className={`schedule-status ${i===0?'live':''}`}>{i===0?'جارٍ الآن':'لاحقاً'}</span></div>)}</div></section></div>
    <section className="panel insights-panel"><div className="panel-heading"><div><h3>رؤى تحتاج متابعة</h3><p>تحليل سريع من بيانات الطلاب الحالية</p></div><span className="count-chip">تحليل تلقائي</span></div><div className="insights-grid"><div><strong>{students.filter(s=>Number.parseFloat(s.attendance)<90).length}</strong><span>طالب حضوره أقل من 90%</span></div><div><strong>{students.filter(s=>s.status!=='نشط').length}</strong><span>سجل غير نشط يحتاج مراجعة</span></div><div><strong>{students.filter(s=>!s.phone).length}</strong><span>طالب دون رقم تواصل مسجل</span></div></div></section>
    <section className="panel recent-panel"><div className="panel-heading"><div><h3>أحدث الطلاب المسجلين</h3><p>آخر الطلاب الذين تمت إضافتهم إلى النظام</p></div><button className="text-link" onClick={()=>go('students')}>عرض جميع الطلاب <ArrowUpLeft size={14}/></button></div><StudentTable students={students.slice(0,4)}/></section>
  </>
}

function Students({students,query,setQuery,filter,setFilter,sortBy,setSortBy,onAdd}:{students:Student[];query:string;setQuery:(v:string)=>void;filter:string;setFilter:(v:string)=>void;sortBy:'name'|'attendance';setSortBy:(v:'name'|'attendance')=>void;onAdd:()=>void}) {
  return <section className="panel directory-panel"><div className="directory-toolbar"><div className="search-box"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث باسم الطالب أو رقمه..."/></div><div className="toolbar-filters"><select value={filter} onChange={e=>setFilter(e.target.value)}><option>الكل</option><option>نشط</option><option>معلّق</option><option>متخرج</option></select><select aria-label="ترتيب الطلاب" value={sortBy} onChange={e=>setSortBy(e.target.value as 'name'|'attendance')}><option value="name">ترتيب بالاسم</option><option value="attendance">الأقل حضورًا أولًا</option></select></div></div><div className="table-meta"><span>عرض <strong>{students.length}</strong> طالب</span><button className="text-link" onClick={onAdd}><Plus size={15}/> إضافة طالب جديد</button></div><StudentTable students={students}/></section>
}
function StudentTable({students}:{students:Student[]}) {
  return <div className="table-wrap"><table><thead><tr><th>الطالب</th><th>رقم الطالب</th><th>الصف والفصل</th><th>نسبة الحضور</th><th>الحالة</th><th></th></tr></thead><tbody>{students.map(s=><tr key={s.id}><td><div className="person-cell"><div className={`person-avatar ${s.color}`}>{s.avatar}</div><strong>{s.name}</strong></div></td><td className="muted-cell">{s.id}</td><td>{s.grade} · {s.className}</td><td><div className="attendance-cell"><div className="mini-progress"><i style={{width:s.attendance}}/></div><span>{s.attendance}</span>{Number.parseFloat(s.attendance)<90 && <span className="risk-badge">متابعة</span>}</div></td><td><span className={`status-pill ${s.status==='نشط'?'status-active':'status-paused'}`}>{s.status}</span></td><td><button className="row-more" aria-label="خيارات"><MoreHorizontal size={18}/></button></td></tr>)}</tbody></table>{students.length===0&&<div className="empty-state"><Search size={25}/><strong>لا توجد نتائج</strong><span>جرّب تغيير كلمة البحث أو التصفية.</span></div>}</div>
}
function Directory({title,subtitle,people}:{title:string;subtitle:string;people:string[][]}) {
  return <section className="panel directory-panel"><div className="panel-heading directory-heading"><div><h3>{title}</h3><p>{subtitle}</p></div><span className="count-chip">{people.length} أعضاء</span></div><div className="people-grid">{people.map(p=><div className="person-card" key={p[0]}><div className={`person-avatar large ${p[4]}`}>{p[3]}</div><div><strong>{p[0]}</strong><span>{p[1]}</span><small>خبرة {p[2]}</small></div><button className="row-more"><MoreHorizontal size={18}/></button></div>)}</div></section>
}
function Classes() {
  const classes=[['الصف الأول - أ','24 طالباً','اللغة العربية، الرياضيات','نشط','violet'],['الصف الثالث - أ','28 طالباً','الرياضيات، العلوم','نشط','blue'],['الصف الرابع - ب','26 طالباً','العلوم، اللغة الإنجليزية','نشط','green'],['الصف السادس - ج','22 طالباً','اللغة العربية، الدراسات','مكتمل','orange']]
  return <div className="class-grid">{classes.map((c)=><div className="panel class-card" key={c[0]}><div className={`class-symbol ${c[4]}`}><BookOpen size={21}/></div><span className="status-pill status-active">{c[3]}</span><h3>{c[0]}</h3><p>{c[2]}</p><div className="class-foot"><span><Users size={15}/>{c[1]}</span><button className="text-link">التفاصيل <ArrowUpLeft size={14}/></button></div></div>)}</div>
}
function Attendance() {
  return <div className="attendance-summary"><div className="panel attendance-big"><div className="panel-heading"><div><h3>ملخص حضور اليوم</h3><p>نظرة سريعة على حضور الطلاب</p></div><span className="status-pill status-active">اليوم</span></div><div className="attendance-number">94.8% <span>نسبة الحضور</span></div><div className="wide-progress"><i/></div><div className="attendance-breakdown"><div><i className="present-dot"/> <strong>235</strong><span>حاضر</span></div><div><i className="absent-dot"/> <strong>8</strong><span>غائب</span></div><div><i className="late-dot"/> <strong>5</strong><span>متأخر</span></div></div></div><div className="panel"><div className="panel-heading"><div><h3>تنبيهات المتابعة</h3><p>حالات تحتاج إلى مراجعة</p></div></div><div className="alert-row"><AlertCircle size={18}/><div><strong>طلاب بتكرار الغياب</strong><span>3 طلاب يحتاجون إلى متابعة</span></div></div><div className="alert-row"><Clock3 size={18}/><div><strong>حالات تأخر اليوم</strong><span>5 حالات مسجلة حتى الآن</span></div></div></div></div>
}
function Grades() {
  const rows=[['الرياضيات','92.4%','مرتفع','violet'],['اللغة العربية','89.7%','جيد جداً','blue'],['العلوم','87.2%','جيد جداً','green'],['اللغة الإنجليزية','84.6%','جيد','orange']]
  return <section className="panel directory-panel"><div className="panel-heading"><div><h3>مؤشرات التحصيل الدراسي</h3><p>متوسط درجات المواد الدراسية للفصل الحالي</p></div><span className="count-chip">الفصل الأول</span></div><div className="grade-list">{rows.map(r=><div className="grade-row" key={r[0]}><div className={`grade-icon ${r[3]}`}><BookMarked size={18}/></div><strong>{r[0]}</strong><div className="grade-progress"><i style={{width:r[1]}}/></div><b>{r[1]}</b><span className="status-pill status-active">{r[2]}</span></div>)}</div></section>
}
function LoginRoute() {
  const user = useAuthStore((state) => state.user)
  const location = useLocation()
  const requestedPath = (
    location.state as
      | { from?: { pathname?: string; search?: string; hash?: string } }
      | null
  )?.from

  const destination = requestedPath?.pathname
    ? {
        pathname: requestedPath.pathname,
        search: requestedPath.search ?? '',
        hash: requestedPath.hash ?? '',
      }
    : '/'

  return user ? <Navigate to={destination} replace /> : <LoginScreen />
}

function ProtectedAppRoute() {
  return (
    <ProtectedRoute>
      <AuthenticatedApp />
    </ProtectedRoute>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />
        <Route path="/*" element={<ProtectedAppRoute />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
