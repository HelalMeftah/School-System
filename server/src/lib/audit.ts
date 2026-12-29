import { getDatabase } from '../config/database.js'
export async function audit(userId:number|null,action:string,entityType:string,entityId:number|null=null,details:Record<string,unknown>|null=null){
  try{await getDatabase().execute('INSERT INTO audit_logs (user_id,action,entity_type,entity_id,details) VALUES (?,?,?,?,?)',[userId,action,entityType,entityId,details?JSON.stringify(details):null])}catch{/* audit must not break main op */}
}
