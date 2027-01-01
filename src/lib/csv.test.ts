import { describe, expect, it } from 'vitest'
import { escapeCsvCell, toCsv } from './csv'

describe('CSV serialization', () => {
  it('quotes cells and escapes embedded quotes', () => {
    expect(escapeCsvCell('Hilal, "Meftah"')).toBe('"Hilal, ""Meftah"""')
  })

  it('neutralizes spreadsheet formula prefixes', () => {
    expect(escapeCsvCell('=HYPERLINK("https://example.com")')).toBe(
      '"\'=HYPERLINK(""https://example.com"")"',
    )
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"')
    expect(escapeCsvCell('  =1+1')).toBe('"\'  =1+1"')
    expect(escapeCsvCell('|calc')).toBe('"\'|calc"')
    expect(escapeCsvCell('\t=1+1')).toBe('"\'\t=1+1"')
  })

  it('adds a UTF-8 BOM and uses Windows-compatible line endings', () => {
    expect(toCsv([['name', 'grade'], ['Student', 'Grade 1']])).toBe(
      '\uFEFF"name","grade"\r\n"Student","Grade 1"',
    )
  })
})
