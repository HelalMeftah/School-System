import { Router, type Response } from 'express'
import type { ResultSetHeader, RowDataPacket } from 'mysql2'
import { z } from 'zod'
import { getDatabase } from '../config/database.js'
import { audit } from '../lib/audit.js'
import { hashPassword } from '../lib/password.js'
import { ROLES } from '../lib/permissions.js'
import { requireAdmin, requireAuth, requireRoles } from '../middleware/auth.js'

export const resourcesRouter=Router()
resourcesRouter.use(requireAuth)
const db=()=>getDatabase()
const idParam=(v:string|string[]|undefined)=>{if(typeof v!=='string')return null;const n=Number(v);return Number.isInteger(n)&&n>0?n:null}
const bad=(res:Response,msg='تحقق من البيانات المدخلة.')=>res.status(400).json({error:msg})
const notFound=(res:Response)=>res.status(404).json({error:'السجل غير موجود.'})
const dateStr=z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

// Dashboard
resourcesRouter.get('/dashboard/summary',async(req,res,next)=>{
  try{
    const q=async(sql:string,params:unknown[]=[])=>(await db().execute<(RowDataPacket&{total:number})[]>(sql,params as never[]))[0][0]?.total??0
    const role=req.user!.role
    const [students,teachers,classes,users,present,absent,late,grades]=await Promise.all([
      role==='student'?q('SELECT COUNT(*) total FROM students WHERE user_id=?',[req.user!.id]):role==='parent'?q('SELECT COUNT(*) total FROM students WHERE guardian_user_id=?',[req.user!.id]):q('SELECT COUNT(*) total FROM students'),
      q('SELECT COUNT(*) total FROM teachers'),q('SELECT COUNT(*) total FROM classes'),q('SELECT COUNT(*) total FROM users'),
      q("SELECT COUNT(*) total FROM attendance WHERE attendance_date=CURDATE() AND status='present'"),
      q("SELECT COUNT(*) total FROM attendance WHERE attendance_date=CURDATE() AND status='absent'"),
      q("SELECT COUNT(*) total FROM attendance WHERE attendance_date=CURDATE() AND status='late'"),
      q('SELECT COUNT(*) total FROM grades'),
    ])
    res.json({data:{students:Number(students),teachers:Number(teachers),classes:Number(classes),users:Number(users),grades:Number(grades),attendanceToday:{present:Number(present),absent:Number(absent),late:Number(late)}}})
  }catch(e){next(e)}
})

// Users (admin)
const userSchema=z.object({fullName:z.string().trim().min(2).max(160),email:z.email().transform(v=>v.trim().toLowerCase()),password:z.string().min(10).max(128),role:z.enum(ROLES)})
resourcesRouter.get('/users',requireAdmin,async(_req,res,next)=>{
  try{const [rows]=await db().execute('SELECT id,full_name AS name,email,role,is_active AS isActive,created_at AS createdAt FROM users ORDER BY created_at DESC');res.json({data:rows})}catch(e){next(e)}
})
resourcesRouter.post('/users',requireAdmin,async(req,res,next)=>{
  const p=userSchema.safeParse(req.body);if(!p.success)return bad(res,'تحقق من بيانات المستخدم وكلمة المرور (10 أحرف على الأقل).')
  try{const [r]=await db().execute<ResultSetHeader>('INSERT INTO users (full_name,email,password_hash,role) VALUES (?,?,?,?)',[p.data.fullName,p.data.email,await hashPassword(p.data.password),p.data.role])
  await audit(req.user!.id,'users.create','users',r.insertId,{role:p.data.role});res.status(201).json({data:{id:r.insertId,name:p.data.fullName,email:p.data.email,role:p.data.role,isActive:1}})}catch(e){next(e)}
})
resourcesRouter.patch('/users/:id/active',requireAdmin,async(req,res,next)=>{
  const id=idParam(req.params.id!);const p=z.object({isActive:z.boolean()}).safeParse(req.body)
  if(!id||!p.success)return bad(res)
  if(id===req.user!.id&&!p.data.isActive)return bad(res,'لا يمكنك تعطيل حسابك الحالي.')
  try{
    if(!p.data.isActive){const [rows]=await db().execute<(RowDataPacket&{role:string;is_active:number})[]>('SELECT role,is_active FROM users WHERE id=?',[id]);if(!rows[0])return notFound(res)
      if(['super_admin','school_admin'].includes(rows[0].role)){const [c]=await db().execute<(RowDataPacket&{total:number})[]>("SELECT COUNT(*) total FROM users WHERE role IN ('super_admin','school_admin') AND is_active=TRUE");if(Number(c[0]?.total??0)<=1)return bad(res,'لا يمكن تعطيل آخر مدير مفعّل.')}}
    const [r]=await db().execute<ResultSetHeader>('UPDATE users SET is_active=? WHERE id=?',[p.data.isActive,id])
    if(r.affectedRows===0)return notFound(res)
    if(!p.data.isActive)await db().execute('DELETE FROM sessions WHERE user_id=?',[id])
    await audit(req.user!.id,p.data.isActive?'users.activate':'users.deactivate','users',id)
    res.json({data:{id,isActive:p.data.isActive?1:0}})
  }catch(e){next(e)}
})

// Students
const studentSchema=z.object({studentNumber:z.string().trim().min(1).max(30),firstName:z.string().trim().min(1).max(100),lastName:z.string().trim().min(1).max(100),email:z.email().nullable().optional(),phone:z.string().trim().max(30).nullable().optional(),status:z.enum(['active','suspended','graduated']).default('active'),classId:z.number().int().positive().nullable().optional(),userId:z.number().int().positive().nullable().optional(),guardianUserId:z.number().int().positive().nullable().optional()})
const studentSelect=`SELECT s.id,s.student_number AS studentNumber,s.first_name AS firstName,s.last_name AS lastName,s.email,s.phone,s.status,s.class_id AS classId,c.name AS className,c.grade_level AS grade,s.created_at AS createdAt FROM students s LEFT JOIN classes c ON c.id=s.class_id`
resourcesRouter.get('/students',requireRoles('super_admin','school_admin','teacher','student','parent'),async(req,res,next)=>{
  try{
    let sql=studentSelect;const params:number[]=[]
    if(req.user!.role==='student'){sql+=' WHERE s.user_id=?';params.push(req.user!.id)}
    if(req.user!.role==='parent'){sql+=' WHERE s.guardian_user_id=?';params.push(req.user!.id)}
    sql+=' ORDER BY s.created_at DESC'
    const [rows]=await db().execute(sql,params);res.json({data:rows})
  }catch(e){next(e)}
})
resourcesRouter.post('/students',requireAdmin,async(req,res,next)=>{
  const p=studentSchema.safeParse(req.body);if(!p.success)return bad(res)
  try{const d=p.data;const [r]=await db().execute<ResultSetHeader>('INSERT INTO students (user_id,guardian_user_id,class_id,student_number,first_name,last_name,email,phone,status) VALUES (?,?,?,?,?,?,?,?,?)',[d.userId??null,d.guardianUserId??null,d.classId??null,d.studentNumber,d.firstName,d.lastName,d.email??null,d.phone??null,d.status])
  const [rows]=await db().execute(`${studentSelect} WHERE s.id=?`,[r.insertId]);await audit(req.user!.id,'students.create','students',r.insertId);res.status(201).json({data:(rows as RowDataPacket[])[0]})}catch(e){next(e)}
})
resourcesRouter.put('/students/:id',requireAdmin,async(req,res,next)=>{
  const id=idParam(req.params.id!);const p=studentSchema.safeParse(req.body);if(!id||!p.success)return bad(res)
  try{const d=p.data;const [r]=await db().execute<ResultSetHeader>('UPDATE students SET user_id=?,guardian_user_id=?,class_id=?,student_number=?,first_name=?,last_name=?,email=?,phone=?,status=? WHERE id=?',[d.userId??null,d.guardianUserId??null,d.classId??null,d.studentNumber,d.firstName,d.lastName,d.email??null,d.phone??null,d.status,id])
  if(r.affectedRows===0)return notFound(res);const [rows]=await db().execute(`${studentSelect} WHERE s.id=?`,[id]);await audit(req.user!.id,'students.update','students',id);res.json({data:(rows as RowDataPacket[])[0]})}catch(e){next(e)}
})
resourcesRouter.delete('/students/:id',requireAdmin,async(req,res,next)=>{
  const id=idParam(req.params.id!);if(!id)return bad(res)
  try{const [r]=await db().execute<ResultSetHeader>('DELETE FROM students WHERE id=?',[id]);if(r.affectedRows===0)return notFound(res);await audit(req.user!.id,'students.delete','students',id);res.json({data:{ok:true}})}catch(e){next(e)}
})

// Teachers
const teacherSchema=z.object({employeeNumber:z.string().trim().min(1).max(30),firstName:z.string().trim().min(1).max(100),lastName:z.string().trim().min(1).max(100),email:z.email().nullable().optional(),phone:z.string().trim().max(30).nullable().optional(),specialization:z.string().trim().max(120).nullable().optional(),status:z.enum(['active','on_leave','inactive']).default('active'),userId:z.number().int().positive().nullable().optional()})
const teacherSelect='SELECT id,employee_number AS employeeNumber,first_name AS firstName,last_name AS lastName,email,phone,specialization,status,created_at AS createdAt FROM teachers'
resourcesRouter.get('/teachers',requireRoles('super_admin','school_admin','teacher'),async(_req,res,next)=>{try{const [rows]=await db().execute(`${teacherSelect} ORDER BY created_at DESC`);res.json({data:rows})}catch(e){next(e)}})
resourcesRouter.post('/teachers',requireAdmin,async(req,res,next)=>{
  const p=teacherSchema.safeParse(req.body);if(!p.success)return bad(res)
  try{const d=p.data;const [r]=await db().execute<ResultSetHeader>('INSERT INTO teachers (user_id,employee_number,first_name,last_name,email,phone,specialization,status) VALUES (?,?,?,?,?,?,?,?)',[d.userId??null,d.employeeNumber,d.firstName,d.lastName,d.email??null,d.phone??null,d.specialization??null,d.status])
  const [rows]=await db().execute(`${teacherSelect} WHERE id=?`,[r.insertId]);await audit(req.user!.id,'teachers.create','teachers',r.insertId);res.status(201).json({data:(rows as RowDataPacket[])[0]})}catch(e){next(e)}
})
resourcesRouter.put('/teachers/:id',requireAdmin,async(req,res,next)=>{
  const id=idParam(req.params.id!);const p=teacherSchema.safeParse(req.body);if(!id||!p.success)return bad(res)
  try{const d=p.data;const [r]=await db().execute<ResultSetHeader>('UPDATE teachers SET user_id=?,employee_number=?,first_name=?,last_name=?,email=?,phone=?,specialization=?,status=? WHERE id=?',[d.userId??null,d.employeeNumber,d.firstName,d.lastName,d.email??null,d.phone??null,d.specialization??null,d.status,id])
  if(r.affectedRows===0)return notFound(res);const [rows]=await db().execute(`${teacherSelect} WHERE id=?`,[id]);await audit(req.user!.id,'teachers.update','teachers',id);res.json({data:(rows as RowDataPacket[])[0]})}catch(e){next(e)}
})
resourcesRouter.delete('/teachers/:id',requireAdmin,async(req,res,next)=>{
  const id=idParam(req.params.id!);if(!id)return bad(res)
  try{const [r]=await db().execute<ResultSetHeader>('DELETE FROM teachers WHERE id=?',[id]);if(r.affectedRows===0)return notFound(res);await audit(req.user!.id,'teachers.delete','teachers',id);res.json({data:{ok:true}})}catch(e){next(e)}
})

// Classes
const classSchema=z.object({name:z.string().trim().min(1).max(100),gradeLevel:z.string().trim().min(1).max(60),academicYear:z.string().trim().min(4).max(20),capacity:z.number().int().min(1).max(500).default(30),homeroomTeacherId:z.number().int().positive().nullable().optional()})
const classSelect='SELECT c.id,c.name,c.grade_level AS gradeLevel,c.academic_year AS academicYear,c.capacity,c.homeroom_teacher_id AS homeroomTeacherId,(SELECT COUNT(*) FROM students s WHERE s.class_id=c.id) AS studentCount FROM classes c'
resourcesRouter.get('/classes',async(_req,res,next)=>{try{const [rows]=await db().execute(`${classSelect} ORDER BY c.grade_level,c.name`);res.json({data:rows})}catch(e){next(e)}})
resourcesRouter.post('/classes',requireAdmin,async(req,res,next)=>{
  const p=classSchema.safeParse(req.body);if(!p.success)return bad(res)
  try{const d=p.data;const [r]=await db().execute<ResultSetHeader>('INSERT INTO classes (name,grade_level,academic_year,capacity,homeroom_teacher_id) VALUES (?,?,?,?,?)',[d.name,d.gradeLevel,d.academicYear,d.capacity,d.homeroomTeacherId??null])
  const [rows]=await db().execute(`${classSelect} WHERE c.id=?`,[r.insertId]);await audit(req.user!.id,'classes.create','classes',r.insertId);res.status(201).json({data:(rows as RowDataPacket[])[0]})}catch(e){next(e)}
})
resourcesRouter.put('/classes/:id',requireAdmin,async(req,res,next)=>{
  const id=idParam(req.params.id!);const p=classSchema.safeParse(req.body);if(!id||!p.success)return bad(res)
  try{const d=p.data;const [r]=await db().execute<ResultSetHeader>('UPDATE classes SET name=?,grade_level=?,academic_year=?,capacity=?,homeroom_teacher_id=? WHERE id=?',[d.name,d.gradeLevel,d.academicYear,d.capacity,d.homeroomTeacherId??null,id])
  if(r.affectedRows===0)return notFound(res);const [rows]=await db().execute(`${classSelect} WHERE c.id=?`,[id]);await audit(req.user!.id,'classes.update','classes',id);res.json({data:(rows as RowDataPacket[])[0]})}catch(e){next(e)}
})
resourcesRouter.delete('/classes/:id',requireAdmin,async(req,res,next)=>{
  const id=idParam(req.params.id!);if(!id)return bad(res)
  try{const [r]=await db().execute<ResultSetHeader>('DELETE FROM classes WHERE id=?',[id]);if(r.affectedRows===0)return notFound(res);await audit(req.user!.id,'classes.delete','classes',id);res.json({data:{ok:true}})}catch(e){next(e)}
})

// Subjects
resourcesRouter.get('/subjects',async(_req,res,next)=>{try{const [rows]=await db().execute('SELECT id,name,subject_code AS subjectCode FROM subjects ORDER BY name');res.json({data:rows})}catch(e){next(e)}})
resourcesRouter.post('/subjects',requireAdmin,async(req,res,next)=>{
  const p=z.object({name:z.string().trim().min(1).max(120),subjectCode:z.string().trim().min(1).max(30)}).safeParse(req.body);if(!p.success)return bad(res)
  try{const [r]=await db().execute<ResultSetHeader>('INSERT INTO subjects (name,subject_code) VALUES (?,?)',[p.data.name,p.data.subjectCode]);await audit(req.user!.id,'subjects.create','subjects',r.insertId);res.status(201).json({data:{id:r.insertId,...p.data}})}catch(e){next(e)}
})

// Attendance
const attendanceSchema=z.object({studentId:z.number().int().positive(),attendanceDate:dateStr,status:z.enum(['present','absent','late','excused']),notes:z.string().trim().max(500).nullable().optional()})
resourcesRouter.get('/attendance',requireRoles('super_admin','school_admin','teacher','parent'),async(req,res,next)=>{
  try{let sql=`SELECT a.id,a.student_id AS studentId,CONCAT(s.first_name,' ',s.last_name) AS studentName,a.attendance_date AS attendanceDate,a.status,a.notes FROM attendance a JOIN students s ON s.id=a.student_id`;const params:unknown[]=[]
  if(req.user!.role==='parent'){sql+=' WHERE s.guardian_user_id=?';params.push(req.user!.id)}
  sql+=' ORDER BY a.attendance_date DESC,a.id DESC LIMIT 500'
  const [rows]=await db().execute(sql,params as never[]);res.json({data:rows})}catch(e){next(e)}
})
resourcesRouter.post('/attendance',requireRoles('super_admin','school_admin','teacher'),async(req,res,next)=>{
  const p=attendanceSchema.safeParse(req.body);if(!p.success)return bad(res)
  try{const d=p.data;const [r]=await db().execute<ResultSetHeader>('INSERT INTO attendance (student_id,attendance_date,status,notes,recorded_by) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status),notes=VALUES(notes),recorded_by=VALUES(recorded_by)',[d.studentId,d.attendanceDate,d.status,d.notes??null,req.user!.id])
  await audit(req.user!.id,'attendance.record','attendance',r.insertId||null,{studentId:d.studentId,status:d.status});res.status(201).json({data:{ok:true}})}catch(e){next(e)}
})

// Grades
const gradeSchema=z.object({studentId:z.number().int().positive(),subjectId:z.number().int().positive(),assessmentName:z.string().trim().min(1).max(120),score:z.number().min(0),maxScore:z.number().positive(),assessmentDate:dateStr}).refine(d=>d.score<=d.maxScore,{message:'score'})
resourcesRouter.get('/grades',async(req,res,next)=>{
  try{let sql=`SELECT g.id,g.student_id AS studentId,CONCAT(s.first_name,' ',s.last_name) AS studentName,g.subject_id AS subjectId,sub.name AS subjectName,g.assessment_name AS assessmentName,g.score,g.max_score AS maxScore,g.assessment_date AS assessmentDate FROM grades g JOIN students s ON s.id=g.student_id JOIN subjects sub ON sub.id=g.subject_id`;const params:unknown[]=[]
  if(req.user!.role==='student'){sql+=' WHERE s.user_id=?';params.push(req.user!.id)}
  if(req.user!.role==='parent'){sql+=' WHERE s.guardian_user_id=?';params.push(req.user!.id)}
  sql+=' ORDER BY g.assessment_date DESC,g.id DESC LIMIT 500'
  const [rows]=await db().execute(sql,params as never[]);res.json({data:rows})}catch(e){next(e)}
})
resourcesRouter.post('/grades',requireRoles('super_admin','school_admin','teacher'),async(req,res,next)=>{
  const p=gradeSchema.safeParse(req.body);if(!p.success)return bad(res,'تحقق من الدرجة؛ يجب ألا تتجاوز الدرجة القصوى.')
  try{const d=p.data;const [r]=await db().execute<ResultSetHeader>('INSERT INTO grades (student_id,subject_id,assessment_name,score,max_score,assessment_date,recorded_by) VALUES (?,?,?,?,?,?,?)',[d.studentId,d.subjectId,d.assessmentName,d.score,d.maxScore,d.assessmentDate,req.user!.id])
  await audit(req.user!.id,'grades.create','grades',r.insertId,{studentId:d.studentId});res.status(201).json({data:{id:r.insertId}})}catch(e){next(e)}
})

// Audit (admin)
resourcesRouter.get('/audit-logs',requireAdmin,async(_req,res,next)=>{
  try{const [rows]=await db().execute('SELECT a.id,a.user_id AS userId,u.full_name AS userName,a.action,a.entity_type AS entityType,a.entity_id AS entityId,a.details,a.created_at AS createdAt FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 200');res.json({data:rows})}catch(e){next(e)}
})
