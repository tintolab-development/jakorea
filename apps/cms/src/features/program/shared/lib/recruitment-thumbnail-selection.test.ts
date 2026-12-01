import { describe, expect, it } from 'vitest'
import { assertRecruitmentThumbnailReady } from './recruitment-thumbnail-selection'

describe('registration thumbnail selection', () => {
  it('allows optional, explicitly removed and confirmed thumbnails', () => {
    for (const [name, id] of [[undefined, undefined], [null, null], ['', undefined], ['poster.png', 321], [undefined, 321]]) {
      expect(() => assertRecruitmentThumbnailReady(name, id)).not.toThrow()
    }
  })

  it('rejects unconfirmed or invalid selections before creating a program', () => {
    for (const id of [undefined, null, 0, -1, 1.5, NaN, Infinity, '321']) {
      expect(() => assertRecruitmentThumbnailReady('poster.png', id)).toThrow('썸네일 업로드가 완료되지 않았습니다')
    }
  })
})
