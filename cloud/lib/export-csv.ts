/** Generic client-side CSV export — used by any list page (drones, fields,
 * ponds, and future flight/feed reports) rather than each building its own
 * download plumbing. Escapes per RFC 4180 (quote fields containing a comma,
 * quote, or newline; double any embedded quotes). */
export function exportToCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (rows.length === 0) return

  const columns = Object.keys(rows[0])
  const escape = (value: unknown): string => {
    const s = value === null || value === undefined ? '' : String(value)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }

  const lines = [
    columns.join(','),
    ...rows.map((row) => columns.map((col) => escape(row[col])).join(',')),
  ]

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
