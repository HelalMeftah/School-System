import type { AuthUser, UserRole } from '../stores/auth-store'
const API_BASE=(import.meta.env.VITE_API_URL??'/api').replace(/\/$/,'')
export class ApiError extends Error{status:number;constructor(message:string,status:number){super(message);this.name='ApiError';this.status=status}}
export const API_TIMEOUT_MS=15_000
async function request<T>(path:string,init?:RequestInit):Promise<T>{
  let response:Response
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),API_TIMEOUT_MS)
  try{response=await fetch(`${API_BASE}${path}`,{...init,signal:controller.signal,credentials:'include',headers:{Accept:'application/json',...(init?.body?{'Content-Type':'application/json'}:{}),...init?.headers}})}
  catch{
    if(controller.signal.aborted)throw new ApiError('انتهت مهلة الاتصال بخادم مدار المحلي. أعد تشغيل التطبيق ثم حاول مجددًا.',0)
    throw new ApiError('تعذر الاتصال بخادم مدار المحلي. أعد تشغيل التطبيق ثم حاول مجددًا.',0)
  }finally{clearTimeout(timer)}
  const payload:unknown=await response.json().catch(()=>null)
  if(!response.ok){const msg=typeof payload==='object'&&payload!==null&&'error' in payload&&typeof payload.error==='string'?payload.error:'حدث خطأ أثناء تنفيذ الطلب.';throw new ApiError(msg,response.status)}
  return payload as T
}
const data=<T>(p:Promise<{data:T}>)=>p.then(r=>r.data)
export interface StudentRecord{id:number;studentNumber:string;firstName:string;lastName:string;email:string|null;phone:string|null;status:'active'|'suspended'|'graduated';classId:number|null;className:string|null;grade:string|null}
export interface TeacherRecord{id:number;employeeNumber:string;firstName:string;lastName:string;email:string|null;phone:string|null;specialization:string|null;status:string}
export interface ClassRecord{id:number;name:string;gradeLevel:string;academicYear:string;capacity:number;studentCount:number;homeroomTeacherId:number|null}
export interface SubjectRecord{id:number;name:string;subjectCode:string}
export interface UserRecord{id:number;name:string;email:string;role:UserRole;isActive:number}
export interface AttendanceRecord{id:number;studentId:number;studentName:string;attendanceDate:string;status:string;notes:string|null}
export interface GradeRecord{id:number;studentId:number;studentName:string;subjectId:number;subjectName:string;assessmentName:string;score:number;maxScore:number;assessmentDate:string}
export interface DashboardSummary{students:number;teachers:number;classes:number;users:number;grades:number;attendanceToday:{present:number;absent:number;late:number}}
export interface InvoiceRecord{id:number;studentId:number;studentName:string;invoiceNumber:string;amount:number;dueDate:string;status:'unpaid'|'partial'|'paid'|'overdue'}
export interface SchoolSettings{schoolName:string;schoolPhone:string;schoolEmail:string;academicYear:string}
export interface ReportsSummary{students:number;teachers:number;classes:number;subjects:number;gradesCount:number;averageGradePercent:number;attendance:{present:number;absent:number;late:number;excused:number};finance:{total:number;paid:number;outstanding:number};byClass:{className:string;gradeLevel:string;studentCount:number}[]}
export const api={
  setupStatus:()=>request<{needsSetup:boolean}>('/auth/setup-status'),
  setup:(body:{schoolName:string;fullName:string;email:string;password:string})=>data(request<{data:AuthUser}>('/auth/setup',{method:'POST',body:JSON.stringify(body)})),
  login:(email:string,password:string)=>data(request<{data:AuthUser}>('/auth/login',{method:'POST',body:JSON.stringify({email:email.trim().toLowerCase(),password})})),
  logout:()=>data(request<{data:{ok:boolean}}>('/auth/logout',{method:'POST'})),
  me:()=>data(request<{data:AuthUser}>('/auth/me')),
  summary:()=>data(request<{data:DashboardSummary}>('/dashboard/summary')),
  students:()=>data(request<{data:StudentRecord[]}>('/students')),
  createStudent:(body:Record<string,unknown>)=>data(request<{data:StudentRecord}>('/students',{method:'POST',body:JSON.stringify(body)})),
  deleteStudent:(id:number)=>data(request<{data:{ok:boolean}}>(`/students/${id}`,{method:'DELETE'})),
  teachers:()=>data(request<{data:TeacherRecord[]}>('/teachers')),
  createTeacher:(body:Record<string,unknown>)=>data(request<{data:TeacherRecord}>('/teachers',{method:'POST',body:JSON.stringify(body)})),
  classes:()=>data(request<{data:ClassRecord[]}>('/classes')),
  createClass:(body:Record<string,unknown>)=>data(request<{data:ClassRecord}>('/classes',{method:'POST',body:JSON.stringify(body)})),
  subjects:()=>data(request<{data:SubjectRecord[]}>('/subjects')),
  createSubject:(body:{name:string;subjectCode:string})=>data(request<{data:SubjectRecord}>('/subjects',{method:'POST',body:JSON.stringify(body)})),
  attendance:()=>data(request<{data:AttendanceRecord[]}>('/attendance')),
  recordAttendance:(body:Record<string,unknown>)=>data(request<{data:{ok:boolean}}>('/attendance',{method:'POST',body:JSON.stringify(body)})),
  grades:()=>data(request<{data:GradeRecord[]}>('/grades')),
  createGrade:(body:Record<string,unknown>)=>data(request<{data:{id:number}}>('/grades',{method:'POST',body:JSON.stringify(body)})),
  users:()=>data(request<{data:UserRecord[]}>('/users')),
  createUser:(body:{fullName:string;email:string;password:string;role:UserRole})=>data(request<{data:UserRecord}>('/users',{method:'POST',body:JSON.stringify(body)})),
  setUserActive:(id:number,isActive:boolean)=>data(request<{data:{id:number;isActive:number}}>(`/users/${id}/active`,{method:'PATCH',body:JSON.stringify({isActive})})),
  changePassword:(currentPassword:string,newPassword:string)=>data(request<{data:{ok:boolean}}>('/auth/change-password',{method:'POST',body:JSON.stringify({currentPassword,newPassword})})),
  invoices:()=>data(request<{data:InvoiceRecord[]}>('/invoices')),
  createInvoice:(body:Record<string,unknown>)=>data(request<{data:InvoiceRecord}>('/invoices',{method:'POST',body:JSON.stringify(body)})),
  setInvoiceStatus:(id:number,status:InvoiceRecord['status'])=>data(request<{data:{id:number;status:string}}>(`/invoices/${id}/status`,{method:'PATCH',body:JSON.stringify({status})})),
  deleteInvoice:(id:number)=>data(request<{data:{ok:boolean}}>(`/invoices/${id}`,{method:'DELETE'})),
  reportsSummary:()=>data(request<{data:ReportsSummary}>('/reports/summary')),
  settings:()=>data(request<{data:SchoolSettings}>('/settings')),
  updateSettings:(body:Partial<SchoolSettings>)=>data(request<{data:{ok:boolean}}>('/settings',{method:'PUT',body:JSON.stringify(body)})),
}
