export function formatBugIssueSource(source: string | null | undefined): string {
  const code = source?.trim()
  if (!code) return '-'
  if (code === 'SERVER') return '서버'
  if (code === 'CLIENT') return '클라이언트'
  return code
}
