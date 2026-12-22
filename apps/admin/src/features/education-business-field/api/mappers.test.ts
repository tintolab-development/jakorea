/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import type { EducationBusinessFieldDocument } from '@/entities/education-business-field/model/types'
import { toBusinessCatalogUpdateRequest } from './mappers'

const doc: EducationBusinessFieldDocument = {
  intro: { mainText: '소개', updatedAt: '', settingVersion: 3 },
  fields: [
    { id: '1', key: 'career', sortOrder: 1, isActive: true, name: '진로·취업', description: 'a', guideText: '', updatedAt: '', version: 5 },
    { id: '2', key: 'economy', sortOrder: 2, isActive: true, name: '경제·금융', description: 'b', guideText: '', updatedAt: '', version: 1 },
    { id: '3', key: 'entrepreneurship', sortOrder: 3, isActive: false, name: '기업가 정신', description: 'c', guideText: '', updatedAt: '', version: 1 },
    { id: '4', key: 'digital_literacy', sortOrder: 4, isActive: true, name: '디지털 리터러시', description: 'd', guideText: '', updatedAt: '', version: 1 },
  ],
}

describe('toBusinessCatalogUpdateRequest — 사업분야명', () => {
  it('바꾼 이름은 앞뒤 공백을 지워 보내고, 나머지 항목은 현재 이름을 보낸다', () => {
    const req = toBusinessCatalogUpdateRequest(doc, {
      patches: [{ id: '1', name: '  진로·직업 ', description: 'a', guideText: '' }],
    })
    expect(req.fields.map(f => f.displayName)).toEqual(['진로·직업', '경제·금융', '기업가 정신', '디지털 리터러시'])
    expect(req.fields[0]).toMatchObject({ id: 1, version: 5 })
  })

  it('순서 바꾸기·사용 여부 저장에도 4개 항목 모두 현재 이름을 보낸다', () => {
    const req = toBusinessCatalogUpdateRequest(doc, { orderedIds: ['2', '1', '3', '4'] })
    expect(req.fields).toHaveLength(4)
    expect(req.fields.every(f => typeof f.displayName === 'string' && f.displayName.length > 0)).toBe(true)
  })
})
