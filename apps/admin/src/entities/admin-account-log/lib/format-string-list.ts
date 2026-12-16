/** 서버 배열을 표시한다. 비밀번호·OTP·토큰 원문은 포함되지 않는다. */
export function formatAdminAccountStringList(values: readonly string[] | null | undefined): string {
  if (!values || values.length === 0) return '-'
  const items = values.map(item => item.trim()).filter(Boolean)
  return items.length > 0 ? items.join(', ') : '-'
}

export function formatAdminAccountChangePair(
  before: string | null | undefined,
  after: string | null | undefined,
): string {
  const from = before?.trim() || '-'
  const to = after?.trim() || '-'
  if (from === '-' && to === '-') return '-'
  return `${from} → ${to}`
}
