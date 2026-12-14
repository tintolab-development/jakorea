import type { ParticipateMenuLinks } from '@/entities/participate/model/types'

export type ParticipateLinksUrlDraft = {
  onlineLearningUrl: string
  alumniUrl: string
}

/** 편집 시작 스냅샷(id·version) + URL 초안으로 PUT 본문을 만든다. */
export function buildParticipateMenuLinksSavePayload(
  snapshot: ParticipateMenuLinks,
  urlDraft: ParticipateLinksUrlDraft,
): ParticipateMenuLinks {
  return {
    ...snapshot,
    onlineLearningUrl: urlDraft.onlineLearningUrl,
    alumniUrl: urlDraft.alumniUrl,
  }
}