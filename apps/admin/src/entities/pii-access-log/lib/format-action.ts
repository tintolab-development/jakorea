import type { PiiAccessAction } from '../model/types'
import { PII_ACCESS_ACTION_LABELS } from '../model/types'

/** 서버 처리 유형을 표시한다. 알 수 없는 코드를 조회로 바꾸지 않는다. */
export function formatPiiAccessAction(action: string | null | undefined): string {
  const code = action?.trim()
  if (!code) return '-'
  if (code in PII_ACCESS_ACTION_LABELS) {
    return PII_ACCESS_ACTION_LABELS[code as PiiAccessAction]
  }
  return code
}
