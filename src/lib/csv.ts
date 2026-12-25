export function escapeCsvCell(value: string): string {
  const safeValue = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safeValue.replace(/"/g, '""')}"`
}

export function toCsv(rows: readonly (readonly string[])[]): string {
  return (
    '\uFEFF' +
    rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
  )
}
