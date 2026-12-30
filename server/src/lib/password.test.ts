import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from './password.js'
describe('scrypt password hashing',()=>{
  it('hashes with salt and verifies only correct password',async()=>{
    const a=await hashPassword('correct horse battery');const b=await hashPassword('correct horse battery')
    expect(a).toMatch(/^scrypt\$16384\$8\$1\$/);expect(a).not.toContain('correct');expect(a).not.toBe(b)
    await expect(verifyPassword('correct horse battery',a)).resolves.toBe(true)
    await expect(verifyPassword('wrong password',a)).resolves.toBe(false)
    await expect(verifyPassword('correct horse battery','garbage')).resolves.toBe(false)
  })
  it('rejects hashes with unsafe or malformed scrypt parameters before deriving a key',async()=>{
    await expect(verifyPassword('password','scrypt$999999999$8$1$YWJj$YWJj')).resolves.toBe(false)
    await expect(verifyPassword('password','scrypt$16384$8$1$YWJj$YWJj')).resolves.toBe(false)
  })
})
