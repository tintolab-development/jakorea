import { describe, expect, it } from 'vitest'
import { buildParticipateMenuLinksSavePayload } from './build-links-save-payload'

describe('buildParticipateMenuLinksSavePayload', () => {
  const snapshot = {
    onlineLearningId: 1,
    onlineLearningUrl: 'https://old-learn.example',
    onlineLearningVersion: 4,
    alumniId: 2,
    alumniUrl: 'https://old-alumni.example',
    alumniVersion: 7,
    updatedAt: '2026-01-01T00:00:00Z',
  }

  it('편집 시작 id·version은 유지하고 URL만 초안을 반영한다', () => {
    const payload = buildParticipateMenuLinksSavePayload(snapshot, {
      onlineLearningUrl: 'https://new-learn.example',
      alumniUrl: '',
    })
    expect(payload).toEqual({
      ...snapshot,
      onlineLearningUrl: 'https://new-learn.example',
      alumniUrl: '',
    })
    expect(payload.onlineLearningVersion).toBe(4)
    expect(payload.alumniVersion).toBe(7)
  })
})