/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { resolveMaxLengthCount } from './max-length-count'

describe('resolveMaxLengthCount', () => {
  it('maxLength가 있으면 조합 뒤 한도로 자르는 count를 만든다', () => {
    const count = resolveMaxLengthCount(80, undefined)
    expect(count?.max).toBe(80)
    expect(count?.exceedFormatter?.('가'.repeat(81), { max: 80 })).toBe('가'.repeat(80))
  })

  it('maxLength가 없거나 0 이하면 count를 만들지 않는다', () => {
    expect(resolveMaxLengthCount(undefined, undefined)).toBeUndefined()
    expect(resolveMaxLengthCount(0, undefined)).toBeUndefined()
  })

  it('직접 넘긴 count는 그대로 쓴다', () => {
    const custom = { max: 10, show: true }
    expect(resolveMaxLengthCount(80, custom)).toBe(custom)
  })
})
