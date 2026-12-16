import type { SocialLink } from '@/entities/social-link/model/types'
import type { AdminMutationAlert } from '@/shared/lib/api-error-message'
import {
  findInvalidHttpLinkChannels,
  socialLinkUrlFormatAlert,
  socialLinkUrlRequiredAlert,
} from './url-validation'

export type SocialLinkToggleDecision =
  | { type: 'skip' }
  | { type: 'alert'; alert: AdminMutationAlert }
  | { type: 'mutate'; id: string; isActive: boolean }

/** 사용 여부 토글 — 전체 OFF 허용. ON만 URL 필수·형식 검증. */
export function decideSocialLinkToggleActive(
  rows: readonly SocialLink[],
  id: string,
  isActive: boolean,
): SocialLinkToggleDecision {
  if (!isActive) {
    return { type: 'mutate', id, isActive }
  }

  const row = rows.find(item => item.id === id)
  if (!row) return { type: 'skip' }

  const url = row.linkUrl.trim()
  if (!url) {
    return { type: 'alert', alert: socialLinkUrlRequiredAlert([row.name]) }
  }

  const invalid = findInvalidHttpLinkChannels([{ ...row, linkUrl: url }])
  if (invalid.length > 0) {
    return { type: 'alert', alert: socialLinkUrlFormatAlert(invalid) }
  }

  return { type: 'mutate', id, isActive }
}
