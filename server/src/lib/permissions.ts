export const ROLES=['super_admin','school_admin','teacher','student','parent'] as const
export type UserRole=typeof ROLES[number]
export const isAdmin=(role:UserRole)=>role==='super_admin'||role==='school_admin'
export const SECTION_PERMISSIONS:Record<UserRole,readonly string[]> = {
  super_admin:['dashboard','students','teachers','classes','attendance','grades','finance','reports','users','settings'],
  school_admin:['dashboard','students','teachers','classes','attendance','grades','finance','reports','users','settings'],
  teacher:['dashboard','students','classes','attendance','grades','reports'],
  student:['dashboard','grades','finance'],
  parent:['dashboard','attendance','grades','finance'],
}
export const canAccessSection=(role:UserRole,section:string)=>SECTION_PERMISSIONS[role].includes(section)
