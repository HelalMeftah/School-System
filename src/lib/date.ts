/** Format a date for HTML date inputs using the device's local calendar day. */
export function localDateInputValue(date: Date = new Date()): string {
  if (Number.isNaN(date.getTime())) throw new RangeError('Invalid date')
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
