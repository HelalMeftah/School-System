
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { AppearanceControls } from './components/shared/appearance-controls'
import { LoginScreen } from './components/auth/login-screen'
import { ProtectedRoute } from './components/auth/protected-route'
import { canAccessSection, isAdminRole, roleLabels, useAuthStore, type UserRole } from './stores/auth-store'
import { api, type AttendanceRecord, type ClassRecord, type DashboardSummary, type GradeRecord, type InvoiceRecord, type ReportsSummary, type SchoolSettings, type StudentRecord, type SubjectRecord, type TeacherRecord, type UserRecord } from './services/api'
import { toCsv } from './lib/csv'
import { localDateInputValue as today } from './lib/date'
import { LayoutDashboard, Users, GraduationCap, BookOpen, CalendarCheck, ClipboardList, Search, Bell, Plus, ArrowUpLeft, TrendingUp, CalendarDays, Download, Menu, X, CheckCircle2, BookMarked, Building2, ChevronLeft, Sparkles, ShieldCheck, Wallet, BarChart3, Settings, Printer, DatabaseBackup, RotateCcw } from 'lucide-react'

type Section='dashboard'|'students'|'teachers'|'classes'|'attendance'|'grades'|'finance'|'reports'|'users'|'settings'
const navItems=[{id:'dashboard',label:'لوحة التحكم',icon:LayoutDashboard},{id:'students',label:'إدارة الطلاب',icon:Users},{id:'teachers',label:'المعلمون',icon:GraduationCap},{id:'classes',label:'الفصول الدراسية',icon:BookOpen},{id:'attendance',label:'الحضور والغياب',icon:CalendarCheck},{id:'grades',label:'الدرجات والتقييم',icon:ClipboardList},{id:'finance',label:'المالية والرسوم',icon:Wallet},{id:'reports',label:'التقارير',icon:BarChart3},{id:'users',label:'المستخدمون والصلاحيات',icon:ShieldCheck},{id:'settings',label:'الإعدادات والنسخ الاحتياطي',icon:Settings}] as const
const pageTitles:Record<Section,string>={dashboard:'لوحة التحكم',students:'إدارة الطلاب',teachers:'إدارة المعلمين',classes:'الفصول الدراسية',attendance:'الحضور والغياب',grades:'الدرجات والتقييم',finance:'المالية والرسوم',reports:'التقارير والطباعة',users:'المستخدمون والصلاحيات',settings:'الإعدادات والنسخ الاحتياطي'}
const fullName=(r:{firstName:string;lastName:string})=>`${r.firstName} ${r.lastName}`.trim()
const initials=(name:string)=>name.split(/\s+/).slice(0,2).map(p=>p[0]??'').join('')
const statusAr:Record<string,string>={active:'نشط',suspended:'معلّق',graduated:'متخرج',on_leave:'إجازة',inactive:'غير نشط',present:'حاضر',absent:'غائب',late:'متأخر',excused:'بعذر',unpaid:'غير مدفوعة',partial:'مدفوعة جزئيًا',paid:'مدفوعة',overdue:'متأخرة'}

function AuthenticatedApp(){
  const user=useAuthStore(s=>s.user)!;const setUser=useAuthStore(s=>s.setUser)
  const admin=isAdminRole(user.role)
  const [section,setSection]=useState<Section>('dashboard')
  const [summary,setSummary]=useState<DashboardSummary|null>(null)
  const [students,setStudents]=useState<StudentRecord[]>([])
  const [teachers,setTeachers]=useState<TeacherRecord[]>([])
  const [classes,setClasses]=useState<ClassRecord[]>([])
  const [subjects,setSubjects]=useState<SubjectRecord[]>([])
  const [attendance,setAttendance]=useState<AttendanceRecord[]>([])
  const [grades,setGrades]=useState<GradeRecord[]>([])
  const [users,setUsers]=useState<UserRecord[]>([])
  const [invoices,setInvoices]=useState<InvoiceRecord[]>([])
  const [report,setReport]=useState<ReportsSummary|null>(null)
  const [settings,setSettings]=useState<SchoolSettings|null>(null)
  const [loading,setLoading]=useState(true);const [loadError,setLoadError]=useState('')
  const [query,setQuery]=useState('');const [mobileOpen,setMobileOpen]=useState(false)
  const [notice,setNotice]=useState('');const [modal,setModal]=useState<Section|null>(null)
  const load=useCallback(async()=>{
    setLoading(true);setLoadError('')
    try{
      const jobs:Promise<void>[]=[api.summary().then(setSummary),api.classes().then(setClasses),api.subjects().then(setSubjects),api.grades().then(setGrades)]
      if(canAccessSection(user.role,'students'))jobs.push(api.students().then(setStudents))
      if(canAccessSection(user.role,'teachers'))jobs.push(api.teachers().then(setTeachers))
      if(canAccessSection(user.role,'attendance'))jobs.push(api.attendance().then(setAttendance))
      if(admin)jobs.push(api.users().then(setUsers))
      if(canAccessSection(user.role,'finance'))jobs.push(api.invoices().then(setInvoices))
      if(canAccessSection(user.role,'reports'))jobs.push(api.reportsSummary().then(setReport))
      if(admin)jobs.push(api.settings().then(setSettings))
      await Promise.all(jobs)
    }catch(e){setLoadError(e instanceof Error?e.message:'تعذر تحميل البيانات من الخادم.')}
    finally{setLoading(false)}
  },[admin,user.role])
  useEffect(()=>{void load()},[load]) // eslint-disable-line react-hooks/set-state-in-effect
  const signOut=async()=>{try{await api.logout()}catch{/* clear locally anyway */}setUser(null)}
  const pageNav=(id:Section)=>{if(!canAccessSection(user.role,id))return;setSection(id);setMobileOpen(false);setQuery('')}
  const dateLabel=new Intl.DateTimeFormat('ar-SA',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date())
  const filteredStudents=useMemo(()=>students.filter(s=>fullName(s).includes(query.trim())||s.studentNumber.toLowerCase().includes(query.trim().toLowerCase())),[students,query])
  const exportStudents=()=>{const rows=[['رقم الطالب','اسم الطالب','الصف','الفصل','الحالة'],...filteredStudents.map(s=>[s.studentNumber,fullName(s),s.grade??'',s.className??'',statusAr[s.status]??s.status])];const url=URL.createObjectURL(new Blob([toCsv(rows)],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download='school-students.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  const canAdd=(id:Section)=>admin&&['students','teachers','classes','users','finance'].includes(id)||(admin||user.role==='teacher')&&['attendance','grades'].includes(id)
  return <div className="app-shell">
    {mobileOpen&&<button className="mobile-scrim" onClick={()=>setMobileOpen(false)} aria-label="إغلاق القائمة"/>}
    <aside className={`sidebar ${mobileOpen?'sidebar-open':''}`}>
      <div className="brand"><div className="brand-mark"><GraduationCap size={23}/></div><div><strong>مَدار</strong><span>نظام الإدارة المدرسية</span></div><button className="close-sidebar" onClick={()=>setMobileOpen(false)}><X size={19}/></button></div>
      <div className="school-switch"><div className="school-avatar"><Building2 size={19}/></div><div><strong>{user.school}</strong><span>قاعدة البيانات المحلية</span></div></div>
      <div className="nav-caption">القائمة الرئيسية</div>
      <nav className="main-nav">{navItems.filter(i=>canAccessSection(user.role,i.id)).map(item=>{const Icon=item.icon;return <button key={item.id} className={`nav-item ${section===item.id?'active':''}`} onClick={()=>pageNav(item.id)}><Icon size={19}/><span>{item.label}</span>{item.id==='students'&&<small>{students.length}</small>}</button>})}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><Sparkles size={17}/></div><strong>بيانات حقيقية</strong><p>كل ما يظهر هنا محفوظ محليًا في قاعدة بيانات مدار على هذا الجهاز.</p></div>
      <div className="profile"><div className="profile-avatar">{user.name.slice(0,1)}</div><div><strong>{user.name}</strong><span>{roleLabels[user.role]}</span></div><button className="logout-icon" onClick={signOut} aria-label="تسجيل الخروج" title="تسجيل الخروج"><ArrowUpLeft size={17}/></button></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="topbar-right"><button className="mobile-menu" onClick={()=>setMobileOpen(true)}><Menu size={21}/></button><div className="breadcrumb">الرئيسية <ChevronLeft size={14}/> <strong>{pageTitles[section]}</strong></div></div>
      <div className="topbar-actions"><AppearanceControls/><div className="date-chip"><CalendarDays size={16}/> {dateLabel}</div><button className="icon-button notification" aria-label="الإشعارات" onClick={()=>setNotice(summary?`حضور اليوم: ${summary.attendanceToday.present} حاضر، ${summary.attendanceToday.absent} غائب، ${summary.attendanceToday.late} متأخر.`:'لا توجد بيانات بعد.')}><Bell size={19}/></button>
      <button className="top-user logout-button" onClick={signOut} title="تسجيل الخروج"><div className="profile-avatar">{user.name.slice(0,1)}</div><span>{user.name}</span><ArrowUpLeft size={15}/></button></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow">{dateLabel}</div><h1>{section==='dashboard'?`مرحباً بك، ${user.name}`:pageTitles[section]}</h1><p>{section==='dashboard'?'ملخص مباشر من قاعدة بيانات المؤسسة.':'بيانات محفوظة في قاعدة بيانات المؤسسة.'}</p></div>
        <div className="heading-actions">{section==='students'&&students.length>0&&<button className="btn-secondary" onClick={exportStudents}><Download size={16}/> تصدير البيانات</button>}{canAdd(section)&&<button className="btn-primary" onClick={()=>setModal(section)}><Plus size={17}/> إضافة</button>}</div></div>
        {loading&&<div className="data-source-note" role="status">جارٍ تحميل البيانات من الخادم المحلي…</div>}
        {loadError&&<div className="data-source-note" role="alert">{loadError} <button className="text-link" onClick={()=>void load()}>إعادة المحاولة</button></div>}
        {!loading&&!loadError&&<>
        {section==='dashboard'&&<Dashboard summary={summary} students={students} go={pageNav} canStudents={canAccessSection(user.role,'students')}/>}
        {section==='students'&&<Students students={filteredStudents} query={query} setQuery={setQuery} admin={admin} onAdd={()=>setModal('students')} onDelete={async(id)=>{if(!window.confirm('حذف هذا الطالب نهائيًا؟'))return;try{await api.deleteStudent(id);setNotice('حُذف الطالب.');await load()}catch(e){setNotice(e instanceof Error?e.message:'تعذر الحذف.')}}}/>}
        {section==='teachers'&&<Teachers teachers={teachers} admin={admin} onAdd={()=>setModal('teachers')}/>}
        {section==='classes'&&<Classes classes={classes} admin={admin} onAdd={()=>setModal('classes')}/>}
        {section==='attendance'&&<Attendance records={attendance} summary={summary} canRecord={canAdd('attendance')} onAdd={()=>setModal('attendance')}/>}
        {section==='grades'&&<Grades records={grades} canRecord={canAdd('grades')} onAdd={()=>setModal('grades')}/>}
        {section==='finance'&&<Finance invoices={invoices} admin={admin} onAdd={()=>setModal('finance')} onStatus={async(inv,status)=>{try{await api.setInvoiceStatus(inv.id,status);setNotice('حُدّثت حالة الفاتورة.');await load()}catch(e){setNotice(e instanceof Error?e.message:'تعذر التحديث.')}}} onDelete={async(id)=>{if(!window.confirm('حذف هذه الفاتورة نهائيًا؟'))return;try{await api.deleteInvoice(id);setNotice('حُذفت الفاتورة.');await load()}catch(e){setNotice(e instanceof Error?e.message:'تعذر الحذف.')}}}/>}
        {section==='reports'&&<Reports report={report}/>}
        {section==='settings'&&admin&&<SettingsSection settings={settings} user={user} notify={setNotice} reload={load}/>}
        {section==='users'&&admin&&<UsersSection users={users} currentId={user.id} onAdd={()=>setModal('users')} onToggle={async(u)=>{try{await api.setUserActive(u.id,!u.isActive);setNotice(u.isActive?'عُطّل الحساب.':'فُعّل الحساب.');await load()}catch(e){setNotice(e instanceof Error?e.message:'تعذر تحديث الحساب.')}}}/>}
        </>}
      </div>
      <footer className="footer"><span>© {new Date().getFullYear()} مَدار لإدارة المدارس</span><span>{user.school}</span></footer>
    </main>
    {modal&&<AddModal kind={modal} classes={classes} students={students} subjects={subjects} close={()=>setModal(null)} done={async(msg)=>{setModal(null);setNotice(msg);await load()}} fail={(msg)=>setNotice(msg)}/>}
    {notice&&<div className="toast"><CheckCircle2 size={18}/>{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
  </div>
}

function Empty({title,hint}:{title:string;hint:string}){return <div className="empty-state"><Search size={25}/><strong>{title}</strong><span>{hint}</span></div>}
function Dashboard({summary,students,go,canStudents}:{summary:DashboardSummary|null;students:StudentRecord[];go:(v:Section)=>void;canStudents:boolean}){
  const att=summary?.attendanceToday;const total=att?att.present+att.absent+att.late:0;const pct=total?Math.round(att!.present/total*100):0
  const stats=[{label:'إجمالي الطلاب',value:summary?.students??0,icon:Users,tone:'violet',note:'من قاعدة البيانات'},{label:'الكادر التعليمي',value:summary?.teachers??0,icon:GraduationCap,tone:'blue',note:'من قاعدة البيانات'},{label:'حضور اليوم',value:total?`${pct}%`:'—',icon:CalendarCheck,tone:'green',note:total?`${att!.present} حاضر من ${total}`:'لا سجلات حضور اليوم'},{label:'الفصول',value:summary?.classes??0,icon:BookOpen,tone:'orange',note:'من قاعدة البيانات'}]
  return <><div className="welcome-banner"><div className="welcome-copy"><div className="welcome-tag"><Sparkles size={13}/> نظرة عامة</div><h2>{summary&&summary.students===0?'ابدأ بإضافة فصولك وطلابك':'مدرستك في مدار'}</h2><p>{summary&&summary.students===0?'قاعدة البيانات فارغة الآن؛ أضف الفصول ثم الطلاب والمعلمين من القائمة.':'مؤشرات مباشرة من سجلات المؤسسة.'}</p>{canStudents&&<button onClick={()=>go('students')}>إدارة الطلاب <ArrowUpLeft size={15}/></button>}</div><div className="banner-art"><div className="art-circle circle-one"/><div className="art-circle circle-two"/><div className="art-cap"><GraduationCap size={62}/></div></div></div>
  <div className="stats-grid">{stats.map(s=>{const Icon=s.icon;return <div className="stat-card" key={s.label}><div className="stat-top"><span>{s.label}</span><div className={`stat-icon ${s.tone}`}><Icon size={19}/></div></div><div className="stat-value">{s.value}</div><div className="stat-bottom"><span className="stat-change"><TrendingUp size={14}/></span><span>{s.note}</span></div></div>})}</div>
  <section className="panel recent-panel"><div className="panel-heading"><div><h3>أحدث الطلاب المسجلين</h3><p>من قاعدة بيانات المؤسسة</p></div>{canStudents&&<button className="text-link" onClick={()=>go('students')}>عرض جميع الطلاب <ArrowUpLeft size={14}/></button>}</div>
  {students.length===0?<Empty title="لا يوجد طلاب بعد" hint="أضف أول طالب من قسم إدارة الطلاب."/>:<StudentTable students={students.slice(0,4)}/>}</section></>
}
function StudentTable({students,admin,onDelete}:{students:StudentRecord[];admin?:boolean;onDelete?:(id:number)=>void}){
  return <div className="table-wrap"><table><thead><tr><th>الطالب</th><th>رقم الطالب</th><th>الصف والفصل</th><th>الحالة</th>{admin&&<th></th>}</tr></thead><tbody>{students.map(s=><tr key={s.id}><td><div className="person-cell"><div className="person-avatar blue">{initials(fullName(s))}</div><strong>{fullName(s)}</strong></div></td><td className="muted-cell">{s.studentNumber}</td><td>{s.grade??'—'} · {s.className??'دون فصل'}</td><td><span className={`status-pill ${s.status==='active'?'status-active':'status-paused'}`}>{statusAr[s.status]}</span></td>{admin&&<td><button className="text-link" onClick={()=>onDelete?.(s.id)}>حذف</button></td>}</tr>)}</tbody></table></div>
}
function Students({students,query,setQuery,admin,onAdd,onDelete}:{students:StudentRecord[];query:string;setQuery:(v:string)=>void;admin:boolean;onAdd:()=>void;onDelete:(id:number)=>void}){
  return <section className="panel directory-panel"><div className="directory-toolbar"><div className="search-box"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث باسم الطالب أو رقمه..."/></div>{admin&&<button className="btn-primary" onClick={onAdd}><Plus size={16}/> إضافة طالب</button>}</div>
  <div className="table-meta"><span>عرض <strong>{students.length}</strong> طالب</span></div>
  {students.length===0?<Empty title="لا يوجد طلاب" hint={admin?'أضف أول طالب ليظهر هنا.':'لم تُسجل بيانات بعد.'}/>:<StudentTable students={students} admin={admin} onDelete={onDelete}/>}</section>
}
function Teachers({teachers,admin,onAdd}:{teachers:TeacherRecord[];admin:boolean;onAdd:()=>void}){
  return <section className="panel directory-panel"><div className="panel-heading directory-heading"><div><h3>المعلمون</h3><p>الكادر التعليمي المسجل في قاعدة البيانات</p></div>{admin&&<button className="btn-primary" onClick={onAdd}><Plus size={16}/> إضافة معلم</button>}</div>
  {teachers.length===0?<Empty title="لا يوجد معلمون بعد" hint="أضف أول معلم ليظهر هنا."/>:<div className="people-grid">{teachers.map(t=><div className="person-card" key={t.id}><div className="person-avatar large mint">{initials(fullName(t))}</div><div><strong>{fullName(t)}</strong><span>{t.specialization??'—'}</span><small>{t.employeeNumber} · {statusAr[t.status]??t.status}</small></div></div>)}</div>}</section>
}
function Classes({classes,admin,onAdd}:{classes:ClassRecord[];admin:boolean;onAdd:()=>void}){
  return <>{admin&&<div className="table-meta"><span></span><button className="btn-primary" onClick={onAdd}><Plus size={16}/> إضافة فصل</button></div>}
  {classes.length===0?<section className="panel"><Empty title="لا توجد فصول بعد" hint="أضف أول فصل دراسي ليظهر هنا."/></section>:<div className="class-grid">{classes.map(c=><div className="panel class-card" key={c.id}><div className="class-symbol violet"><BookOpen size={21}/></div><h3>{c.name}</h3><p>{c.gradeLevel} · {c.academicYear}</p><div className="class-foot"><span><Users size={15}/>{c.studentCount} طالب / سعة {c.capacity}</span></div></div>)}</div>}</>
}
function Attendance({records,summary,canRecord,onAdd}:{records:AttendanceRecord[];summary:DashboardSummary|null;canRecord:boolean;onAdd:()=>void}){
  const att=summary?.attendanceToday;const total=att?att.present+att.absent+att.late:0;const pct=total?Math.round(att!.present/total*100):0
  return <div className="attendance-summary"><div className="panel attendance-big"><div className="panel-heading"><div><h3>ملخص حضور اليوم</h3><p>من سجلات الحضور الفعلية</p></div>{canRecord&&<button className="btn-primary" onClick={onAdd}><Plus size={16}/> تسجيل حضور</button>}</div>
  <div className="attendance-number">{total?`${pct}%`:'—'} <span>نسبة الحضور اليوم</span></div><div className="wide-progress"><i style={{width:`${pct}%`}}/></div>
  <div className="attendance-breakdown"><div><i className="present-dot"/><strong>{att?.present??0}</strong><span>حاضر</span></div><div><i className="absent-dot"/><strong>{att?.absent??0}</strong><span>غائب</span></div><div><i className="late-dot"/><strong>{att?.late??0}</strong><span>متأخر</span></div></div></div>
  <div className="panel"><div className="panel-heading"><div><h3>أحدث سجلات الحضور</h3><p>آخر ما سُجل في النظام</p></div></div>
  {records.length===0?<Empty title="لا سجلات حضور بعد" hint="سجّل حضور طالب ليظهر هنا."/>:records.slice(0,8).map(r=><div className="alert-row" key={r.id}><CalendarCheck size={18}/><div><strong>{r.studentName} — {statusAr[r.status]??r.status}</strong><span>{String(r.attendanceDate).slice(0,10)}{r.notes?` · ${r.notes}`:''}</span></div></div>)}</div></div>
}
function Grades({records,canRecord,onAdd}:{records:GradeRecord[];canRecord:boolean;onAdd:()=>void}){
  return <section className="panel directory-panel"><div className="panel-heading"><div><h3>الدرجات المسجلة</h3><p>من قاعدة بيانات المؤسسة</p></div>{canRecord&&<button className="btn-primary" onClick={onAdd}><Plus size={16}/> تسجيل درجة</button>}</div>
  {records.length===0?<Empty title="لا درجات مسجلة بعد" hint="سجّل أول درجة لتظهر هنا."/>:<div className="grade-list">{records.slice(0,30).map(g=>{const pct=g.maxScore?Math.round(g.score/g.maxScore*100):0;return <div className="grade-row" key={g.id}><div className="grade-icon violet"><BookMarked size={18}/></div><strong>{g.subjectName}</strong><span>{g.studentName} · {g.assessmentName}</span><div className="grade-progress"><i style={{width:`${pct}%`}}/></div><b>{g.score}/{g.maxScore}</b></div>})}</div>}</section>
}
function UsersSection({users,currentId,onAdd,onToggle}:{users:UserRecord[];currentId:number;onAdd:()=>void;onToggle:(u:UserRecord)=>void}){
  return <section className="panel directory-panel"><div className="panel-heading directory-heading"><div><h3>المستخدمون والصلاحيات</h3><p>حسابات الدخول الحقيقية في قاعدة البيانات</p></div><button className="btn-primary" onClick={onAdd}><Plus size={16}/> إضافة مستخدم</button></div>
  <div className="table-wrap"><table><thead><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>الحالة</th><th></th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td><strong>{u.name}</strong></td><td className="muted-cell">{u.email}</td><td>{roleLabels[u.role]}</td><td><span className={`status-pill ${u.isActive?'status-active':'status-paused'}`}>{u.isActive?'مفعّل':'معطّل'}</span></td><td>{u.id!==currentId&&<button className="text-link" onClick={()=>onToggle(u)}>{u.isActive?'تعطيل':'تفعيل'}</button>}</td></tr>)}</tbody></table></div></section>
}

function AddModal({kind,classes,students,subjects,close,done,fail}:{kind:Section;classes:ClassRecord[];students:StudentRecord[];subjects:SubjectRecord[];close:()=>void;done:(msg:string)=>Promise<void>;fail:(msg:string)=>void}){
  const [busy,setBusy]=useState(false)
  const titles:Partial<Record<Section,string>>={students:'إضافة طالب جديد',teachers:'إضافة معلم جديد',classes:'إضافة فصل جديد',users:'إضافة مستخدم',attendance:'تسجيل حضور',grades:'تسجيل درجة',finance:'إصدار فاتورة رسوم'}
  const submit=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();const f=new FormData(e.currentTarget);const v=(k:string)=>String(f.get(k)??'').trim()
    setBusy(true)
    try{
      if(kind==='students')await api.createStudent({studentNumber:v('studentNumber'),firstName:v('firstName'),lastName:v('lastName'),phone:v('phone')||null,email:v('email')||null,classId:v('classId')?Number(v('classId')):null,status:'active'})
      else if(kind==='teachers')await api.createTeacher({employeeNumber:v('employeeNumber'),firstName:v('firstName'),lastName:v('lastName'),specialization:v('specialization')||null,phone:v('phone')||null,email:v('email')||null,status:'active'})
      else if(kind==='classes')await api.createClass({name:v('name'),gradeLevel:v('gradeLevel'),academicYear:v('academicYear'),capacity:Number(v('capacity')||30)})
      else if(kind==='users')await api.createUser({fullName:v('fullName'),email:v('email'),password:v('password'),role:v('role') as UserRole})
      else if(kind==='finance')await api.createInvoice({studentId:Number(v('studentId')),invoiceNumber:v('invoiceNumber'),amount:Number(v('amount')),dueDate:v('dueDate'),status:v('status')})
      else if(kind==='attendance')await api.recordAttendance({studentId:Number(v('studentId')),attendanceDate:v('attendanceDate'),status:v('status'),notes:v('notes')||null})
      else if(kind==='grades'){
        let subjectId=v('subjectId')?Number(v('subjectId')):0
        if(!subjectId){const created=await api.createSubject({name:v('subjectName'),subjectCode:v('subjectCode')});subjectId=created.id}
        await api.createGrade({studentId:Number(v('studentId')),subjectId,assessmentName:v('assessmentName'),score:Number(v('score')),maxScore:Number(v('maxScore')),assessmentDate:v('assessmentDate')})
      }
      await done('حُفظ في قاعدة البيانات بنجاح.')
    }catch(err){fail(err instanceof Error?err.message:'تعذر الحفظ.')}finally{setBusy(false)}
  }
  return <div className="modal-backdrop" onClick={close} onKeyDown={e=>{if(e.key==='Escape')close()}}><form className="modal" role="dialog" aria-modal="true" aria-label={titles[kind]} onClick={e=>e.stopPropagation()} onSubmit={submit}>
    <div className="modal-head"><div><span className="modal-kicker">سجل المؤسسة</span><h2>{titles[kind]}</h2></div><button type="button" className="icon-button" onClick={close}><X size={19}/></button></div>
    {kind==='students'&&<><label>رقم الطالب</label><input name="studentNumber" required maxLength={30}/><label>الاسم الأول</label><input name="firstName" required maxLength={100}/><label>اسم العائلة</label><input name="lastName" required maxLength={100}/><label>الفصل</label><select name="classId"><option value="">دون فصل</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name} — {c.gradeLevel}</option>)}</select><label>الجوال (اختياري)</label><input name="phone" maxLength={30}/><label>البريد (اختياري)</label><input name="email" type="email"/></>}
    {kind==='teachers'&&<><label>الرقم الوظيفي</label><input name="employeeNumber" required maxLength={30}/><label>الاسم الأول</label><input name="firstName" required maxLength={100}/><label>اسم العائلة</label><input name="lastName" required maxLength={100}/><label>التخصص</label><input name="specialization" maxLength={120}/><label>الجوال (اختياري)</label><input name="phone" maxLength={30}/><label>البريد (اختياري)</label><input name="email" type="email"/></>}
    {kind==='classes'&&<><label>اسم الفصل</label><input name="name" required maxLength={100} placeholder="مثال: 1 / أ"/><label>الصف الدراسي</label><input name="gradeLevel" required maxLength={60} placeholder="مثال: الصف الأول"/><label>العام الدراسي</label><input name="academicYear" required maxLength={20} placeholder="1448هـ"/><label>السعة</label><input name="capacity" type="number" min={1} max={500} defaultValue={30}/></>}
    {kind==='users'&&<><label>الاسم الكامل</label><input name="fullName" required maxLength={160}/><label>البريد الإلكتروني</label><input name="email" type="email" required/><label>كلمة المرور المؤقتة (10 أحرف على الأقل)</label><input name="password" type="password" required minLength={10}/><label>الدور</label><select name="role"><option value="teacher">معلم</option><option value="school_admin">مدير المدرسة</option><option value="student">طالب</option><option value="parent">ولي أمر</option></select></>}
    {kind==='finance'&&<><label>الطالب</label><select name="studentId" required><option value="">اختر طالبًا</option>{students.map(s=><option key={s.id} value={s.id}>{fullName(s)} — {s.studentNumber}</option>)}</select><label>رقم الفاتورة</label><input name="invoiceNumber" required maxLength={40}/><label>المبلغ (ريال)</label><input name="amount" type="number" step="0.01" min={0.01} required/><label>تاريخ الاستحقاق</label><input name="dueDate" type="date" required defaultValue={today()}/><label>الحالة</label><select name="status"><option value="unpaid">غير مدفوعة</option><option value="partial">مدفوعة جزئيًا</option><option value="paid">مدفوعة</option><option value="overdue">متأخرة</option></select></>}
    {kind==='attendance'&&<><label>الطالب</label><select name="studentId" required><option value="">اختر طالبًا</option>{students.map(s=><option key={s.id} value={s.id}>{fullName(s)} — {s.studentNumber}</option>)}</select><label>التاريخ</label><input name="attendanceDate" type="date" required defaultValue={today()}/><label>الحالة</label><select name="status"><option value="present">حاضر</option><option value="absent">غائب</option><option value="late">متأخر</option><option value="excused">بعذر</option></select><label>ملاحظة (اختياري)</label><input name="notes" maxLength={500}/></>}
    {kind==='grades'&&<><label>الطالب</label><select name="studentId" required><option value="">اختر طالبًا</option>{students.map(s=><option key={s.id} value={s.id}>{fullName(s)}</option>)}</select>
    <label>المادة</label><select name="subjectId"><option value="">مادة جديدة…</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
    <label>اسم المادة الجديدة (عند الحاجة)</label><input name="subjectName" maxLength={120}/><label>رمز المادة الجديدة</label><input name="subjectCode" maxLength={30}/>
    <label>اسم التقييم</label><input name="assessmentName" required maxLength={120}/><label>الدرجة</label><input name="score" type="number" step="0.01" min={0} required/><label>الدرجة القصوى</label><input name="maxScore" type="number" step="0.01" min={0.01} required defaultValue={100}/><label>التاريخ</label><input name="assessmentDate" type="date" required defaultValue={today()}/></>}
    <div className="modal-actions"><button type="button" className="btn-secondary" onClick={close}>إلغاء</button><button className="btn-primary" disabled={busy}><Plus size={16}/> {busy?'جارٍ الحفظ…':'حفظ'}</button></div>
  </form></div>
}

function Finance({invoices,admin,onAdd,onStatus,onDelete}:{invoices:InvoiceRecord[];admin:boolean;onAdd:()=>void;onStatus:(inv:InvoiceRecord,status:InvoiceRecord['status'])=>void;onDelete:(id:number)=>void}){
  const total=invoices.reduce((a,i)=>a+i.amount,0);const paid=invoices.filter(i=>i.status==='paid').reduce((a,i)=>a+i.amount,0)
  const money=(n:number)=>`${n.toLocaleString('ar-SA',{maximumFractionDigits:2})} ر.س`
  return <><div className="stats-grid">
    <div className="stat-card"><div className="stat-top"><span>إجمالي الفواتير</span><div className="stat-icon violet"><Wallet size={19}/></div></div><div className="stat-value">{money(total)}</div><div className="stat-bottom"><span>{invoices.length} فاتورة</span></div></div>
    <div className="stat-card"><div className="stat-top"><span>المدفوع</span><div className="stat-icon green"><CheckCircle2 size={19}/></div></div><div className="stat-value">{money(paid)}</div><div className="stat-bottom"><span>من قاعدة البيانات</span></div></div>
    <div className="stat-card"><div className="stat-top"><span>المتبقي</span><div className="stat-icon orange"><Wallet size={19}/></div></div><div className="stat-value">{money(total-paid)}</div><div className="stat-bottom"><span>غير مدفوع أو جزئي أو متأخر</span></div></div>
  </div>
  <section className="panel directory-panel"><div className="panel-heading directory-heading"><div><h3>فواتير الرسوم</h3><p>رسوم الطلاب المسجلة في قاعدة البيانات</p></div>{admin&&<button className="btn-primary" onClick={onAdd}><Plus size={16}/> إصدار فاتورة</button>}</div>
  {invoices.length===0?<Empty title="لا فواتير بعد" hint={admin?'أصدر أول فاتورة رسوم لتظهر هنا.':'لم تُصدر فواتير بعد.'}/>:<div className="table-wrap"><table><thead><tr><th>الطالب</th><th>رقم الفاتورة</th><th>المبلغ</th><th>الاستحقاق</th><th>الحالة</th>{admin&&<th></th>}</tr></thead><tbody>{invoices.map(inv=><tr key={inv.id}><td><strong>{inv.studentName}</strong></td><td className="muted-cell">{inv.invoiceNumber}</td><td>{money(inv.amount)}</td><td>{String(inv.dueDate).slice(0,10)}</td><td><span className={`status-pill ${inv.status==='paid'?'status-active':'status-paused'}`}>{statusAr[inv.status]}</span></td>{admin&&<td>{inv.status!=='paid'&&<button className="text-link" onClick={()=>onStatus(inv,'paid')}>تعليم كمدفوعة</button>} <button className="text-link" onClick={()=>onDelete(inv.id)}>حذف</button></td>}</tr>)}</tbody></table></div>}
  </section></>
}
function Reports({report}:{report:ReportsSummary|null}){
  const print=async()=>{if(window.madarDesktop)await window.madarDesktop.print();else window.print()}
  if(!report)return <section className="panel"><Empty title="لا تقرير بعد" hint="أعد تحميل الصفحة بعد إضافة بيانات."/></section>
  const attTotal=report.attendance.present+report.attendance.absent+report.attendance.late+report.attendance.excused
  const rows:[string,string|number][]=[['الطلاب',report.students],['المعلمون',report.teachers],['الفصول',report.classes],['المواد',report.subjects],['الدرجات المسجلة',report.gradesCount],['متوسط الدرجات',`${report.averageGradePercent}%`],['سجلات الحضور',attTotal],['حاضر',report.attendance.present],['غائب',report.attendance.absent],['متأخر',report.attendance.late],['بعذر',report.attendance.excused],['إجمالي الرسوم',`${report.finance.total.toLocaleString('ar-SA')} ر.س`],['الرسوم المدفوعة',`${report.finance.paid.toLocaleString('ar-SA')} ر.س`],['الرسوم المتبقية',`${report.finance.outstanding.toLocaleString('ar-SA')} ر.س`]]
  return <section className="panel directory-panel"><div className="panel-heading directory-heading"><div><h3>تقرير المدرسة العام</h3><p>أرقام مباشرة من قاعدة البيانات — {new Date().toLocaleDateString('ar-SA')}</p></div><button className="btn-primary" onClick={()=>void print()}><Printer size={16}/> طباعة التقرير</button></div>
  <div className="table-wrap"><table><thead><tr><th>البند</th><th>القيمة</th></tr></thead><tbody>{rows.map(([k,v])=><tr key={k}><td><strong>{k}</strong></td><td>{v}</td></tr>)}</tbody></table></div>
  {report.byClass.length>0&&<><div className="panel-heading"><div><h3>الطلاب حسب الفصل</h3></div></div><div className="table-wrap"><table><thead><tr><th>الفصل</th><th>الصف</th><th>عدد الطلاب</th></tr></thead><tbody>{report.byClass.map((c,i)=><tr key={i}><td><strong>{c.className}</strong></td><td>{c.gradeLevel}</td><td>{c.studentCount}</td></tr>)}</tbody></table></div></>}
  </section>
}
function SettingsSection({settings,user,notify,reload}:{settings:SchoolSettings|null;user:{name:string;school:string};notify:(m:string)=>void;reload:()=>Promise<void>}){
  const [backups,setBackups]=useState<{name:string;path:string;size:number;modifiedAt:string}[]>([])
  const [info,setInfo]=useState<{version:string;databasePath:string;backupDir:string}|null>(null)
  const desktop=window.madarDesktop
  const refreshBackups=useCallback(async()=>{if(desktop)setBackups(await desktop.listBackups())},[desktop])
  useEffect(()=>{void refreshBackups();if(desktop)void desktop.appInfo().then(setInfo)},[desktop,refreshBackups]) // eslint-disable-line react-hooks/set-state-in-effect
  const saveSettings=async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api.updateSettings({schoolName:String(f.get('schoolName')??''),schoolPhone:String(f.get('schoolPhone')??''),schoolEmail:String(f.get('schoolEmail')??''),academicYear:String(f.get('academicYear')??'')});notify('حُفظت الإعدادات.');await reload()}catch(err){notify(err instanceof Error?err.message:'تعذر حفظ الإعدادات.')}}
  const changePassword=async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api.changePassword(String(f.get('currentPassword')??''),String(f.get('newPassword')??''));notify('غُيّرت كلمة المرور بنجاح.');e.currentTarget.reset()}catch(err){notify(err instanceof Error?err.message:'تعذر تغيير كلمة المرور.')}}
  return <><section className="panel directory-panel"><div className="panel-heading"><div><h3>إعدادات المدرسة</h3><p>تظهر في واجهة النظام والتقارير</p></div></div>
  <form className="settings-form" onSubmit={saveSettings}>
    <label>اسم المدرسة</label><input name="schoolName" required maxLength={160} defaultValue={settings?.schoolName??user.school}/>
    <label>هاتف المدرسة</label><input name="schoolPhone" maxLength={40} defaultValue={settings?.schoolPhone??''}/>
    <label>بريد المدرسة</label><input name="schoolEmail" maxLength={160} defaultValue={settings?.schoolEmail??''}/>
    <label>العام الدراسي الحالي</label><input name="academicYear" maxLength={40} defaultValue={settings?.academicYear??''} placeholder="1448هـ"/>
    <div className="modal-actions"><button className="btn-primary" type="submit">حفظ الإعدادات</button></div>
  </form></section>
  <section className="panel directory-panel"><div className="panel-heading"><div><h3>تغيير كلمة المرور</h3><p>لحسابك الحالي: {user.name}</p></div></div>
  <form className="settings-form" onSubmit={changePassword}>
    <label>كلمة المرور الحالية</label><input name="currentPassword" type="password" required/>
    <label>كلمة المرور الجديدة (10 أحرف على الأقل)</label><input name="newPassword" type="password" required minLength={10}/>
    <div className="modal-actions"><button className="btn-primary" type="submit">تغيير كلمة المرور</button></div>
  </form></section>
  <section className="panel directory-panel"><div className="panel-heading"><div><h3><DatabaseBackup size={18}/> النسخ الاحتياطي والاستعادة</h3><p>{desktop?'نسخ تلقائي يومي وعند إغلاق التطبيق، مع الاحتفاظ بآخر 14 نسخة.':'النسخ الاحتياطي متاح في تطبيق سطح المكتب.'}</p></div></div>
  {desktop&&<><div className="heading-actions" style={{marginBottom:14}}>
    <button className="btn-primary" onClick={async()=>{const r=await desktop.backupNow();notify(r.ok?`أُنشئت نسخة احتياطية: ${r.path}`:(r.error??'تعذر النسخ.'));await refreshBackups()}}><DatabaseBackup size={16}/> نسخ احتياطي الآن</button>
    <button className="btn-secondary" onClick={async()=>{const r=await desktop.backupToFile();if(!r.canceled)notify(r.ok?`حُفظت النسخة في: ${r.path}`:(r.error??'تعذر الحفظ.'))}}>حفظ نسخة في ملف…</button>
    <button className="btn-secondary" onClick={async()=>{const r=await desktop.restoreFromFile();if(!r.canceled&&!r.ok)notify(r.error??'تعذرت الاستعادة.')}}><RotateCcw size={16}/> استعادة من ملف…</button>
  </div>
  {info&&<p className="muted-cell">الإصدار {info.version} · قاعدة البيانات: {info.databasePath} · مجلد النسخ: {info.backupDir}</p>}
  {backups.length===0?<Empty title="لا نسخ احتياطية بعد" hint="أنشئ أول نسخة احتياطية الآن."/>:<div className="table-wrap"><table><thead><tr><th>النسخة</th><th>الحجم</th><th>التاريخ</th><th></th></tr></thead><tbody>{backups.map(b=><tr key={b.path}><td className="muted-cell">{b.name}</td><td>{Math.max(1,Math.round(b.size/1024))} ك.ب</td><td>{new Date(b.modifiedAt).toLocaleString('ar-SA')}</td><td><button className="text-link" onClick={async()=>{const r=await desktop.restoreBackup(b.path);if(!r.ok)notify(r.error??'تعذرت الاستعادة.')}}>استعادة</button></td></tr>)}</tbody></table></div>}
  </>}
  </section></>
}


function LoginRoute(){const user=useAuthStore(s=>s.user);const location=useLocation();const from=(location.state as {from?:{pathname?:string;search?:string;hash?:string}}|null)?.from;const destination=from?`${from.pathname??'/'}${from.search??''}${from.hash??''}`:'/';return user?<Navigate to={destination} replace/>:<LoginScreen/>}
function App(){
  const setUser=useAuthStore(s=>s.setUser);const checked=useAuthStore(s=>s.checked);const setChecked=useAuthStore(s=>s.setChecked)
  useEffect(()=>{api.me().then(setUser).catch(()=>setUser(null)).finally(()=>setChecked(true))},[setUser,setChecked])
  if(!checked)return <main className="login-page" dir="rtl"><p role="status" style={{padding:32}}>جارٍ التحقق من الجلسة…</p></main>
  return <BrowserRouter><Routes><Route path="/login" element={<LoginRoute/>}/><Route path="/*" element={<ProtectedRoute><AuthenticatedApp/></ProtectedRoute>}/></Routes></BrowserRouter>
}
export default App
