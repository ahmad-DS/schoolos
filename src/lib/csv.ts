/** Neutralise spreadsheet formula injection (=, +, -, @, tab, CR) in exported cells. */
export function safeCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}
