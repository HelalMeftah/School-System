import { create } from 'zustand'
export type UserRole='super_admin'|'school_admin'|'teacher'|'student'|'parent'
export interface AuthUser{id:number;name:string;email:string;role:UserRole;school:string}
interface AuthState{user:AuthUser|null;checked:boolean;setUser:(user:AuthUser|null)=>void;setChecked:(v:boolean)=>void}
export const roleLabels:Record<UserRole,string>={super_admin:'مدير النظام',school_admin:'مدير المدرسة',teacher:'معلم',student:'طالب',parent:'ولي أمر'}
const sectionPermissions:Record<UserRole,readonly string[]>={super_admin:['dashboard','students','teachers','classes','attendance','grades','finance','reports','users','settings'],school_admin:['dashboard','students','teachers','classes','attendance','grades','finance','reports','users','settings'],teacher:['dashboard','students','classes','attendance','grades','reports'],student:['dashboard','grades','finance'],parent:['dashboard','attendance','grades','finance']}
export const canAccessSection=(role:UserRole,section:string)=>sectionPermissions[role].includes(section)
export const isAdminRole=(role:UserRole)=>role==='super_admin'||role==='school_admin'
export const useAuthStore=create<AuthState>()((set)=>({user:null,checked:false,setUser:(user)=>set({user}),setChecked:(checked)=>set({checked})}))
