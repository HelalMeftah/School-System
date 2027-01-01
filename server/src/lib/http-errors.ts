export interface HttpError {
  status: number
  error: string
}

/**
 * Map known client-caused failures (malformed JSON, oversized body, and
 * MySQL/SQLite constraint violations) to a clear Arabic response instead of
 * a generic 500. Returns null for anything unrecognized.
 */
export function classifyHttpError(error: unknown): HttpError | null {
  if (typeof error !== 'object' || error === null) return null
  const { code, errcode, message } = error as {
    code?: unknown
    errcode?: unknown
    message?: unknown
  }
  const text = typeof message === 'string' ? message : ''

  if (code === 'entity.parse.failed') {
    return { status: 400, error: 'تعذر قراءة البيانات المرسلة؛ تحقق من صيغتها ثم حاول مجددًا.' }
  }
  if (code === 'entity.too.large') {
    return { status: 413, error: 'حجم البيانات المرسلة أكبر من الحد المسموح.' }
  }
  // Duplicate unique value: MySQL ER_DUP_ENTRY, SQLite extended codes
  // 2067 (UNIQUE) and 1555 (PRIMARYKEY).
  if (code === 'ER_DUP_ENTRY' || errcode === 2067 || errcode === 1555 || text.startsWith('UNIQUE constraint failed')) {
    return { status: 409, error: 'يوجد سجل بنفس القيمة الفريدة (مثل البريد أو الرقم).' }
  }
  // Referenced rows: MySQL foreign-key errors, SQLite extended code 787.
  if (
    code === 'ER_NO_REFERENCED_ROW_2' ||
    code === 'ER_ROW_IS_REFERENCED_2' ||
    errcode === 787 ||
    text.startsWith('FOREIGN KEY constraint failed')
  ) {
    return { status: 409, error: 'العملية مرتبطة بسجلات أخرى ولا يمكن إتمامها الآن.' }
  }
  // Invalid values rejected by the database: SQLite CHECK (275) / NOT NULL (1299).
  if (errcode === 275 || errcode === 1299 || text.startsWith('CHECK constraint failed') || text.startsWith('NOT NULL constraint failed')) {
    return { status: 400, error: 'تحقق من البيانات المدخلة؛ بعض القيم غير صالحة.' }
  }
  if (
    (typeof code === 'string' && code.startsWith('ER_')) ||
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ETIMEDOUT' ||
    code === 'PROTOCOL_CONNECTION_LOST'
  ) {
    return { status: 503, error: 'تعذر الاتصال بقاعدة البيانات. تحقق من إعدادات قاعدة البيانات ثم أعد المحاولة.' }
  }
  return null
}
