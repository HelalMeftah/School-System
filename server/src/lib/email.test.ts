import { describe, expect, it } from 'vitest'
import { normalizedEmail } from './email.js'

describe('normalizedEmail', () => {
  it('trims surrounding spaces and lowercases', () => {
    expect(normalizedEmail.parse('  Admin@Madar.local ')).toBe('admin@madar.local')
  })

  it('still rejects invalid addresses', () => {
    expect(normalizedEmail.safeParse('not-an-email').success).toBe(false)
    expect(normalizedEmail.safeParse('   ').success).toBe(false)
    expect(normalizedEmail.safeParse('a b@madar.local').success).toBe(false)
  })
})
