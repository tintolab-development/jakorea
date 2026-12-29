import { describe, expect, it } from 'vitest'
import { isValidElement, type ReactElement } from 'react'
import type { User } from '@/types/user'
import { detailAddressView } from './display'

function baseUser(partial: Partial<Omit<User, 'password'>> = {}): Omit<User, 'password'> {
  return {
    id: 'u-1',
    memberId: 1,
    email: 'a@b.com',
    name: '테스트',
    role: 'INDIVIDUAL',
    isActive: true,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    ...partial,
  }
}

function collectText(node: unknown): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join('')
  if (!isValidElement(node)) return ''
  const el = node as ReactElement<{ children?: unknown }>
  return collectText(el.props.children)
}

function collectBlurText(node: unknown): string {
  if (node == null || typeof node === 'boolean') return ''
  if (Array.isArray(node)) return node.map(collectBlurText).join('')
  if (!isValidElement(node)) return ''
  const el = node as ReactElement<{ className?: string; children?: unknown }>
  const className = el.props.className ?? ''
  if (String(className).includes('address-privacy__blur')) {
    return collectText(el.props.children)
  }
  return collectBlurText(el.props.children)
}

function collectClearText(node: unknown): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectClearText).join('')
  if (!isValidElement(node)) return ''
  const el = node as ReactElement<{ className?: string; children?: unknown }>
  const className = el.props.className ?? ''
  if (String(className).includes('address-privacy__blur')) return ''
  return collectClearText(el.props.children)
}

describe('detailAddressView', () => {
  it('BE 마스킹으로 시·군·구만 오면 더미 블러 꼬리를 붙인다', () => {
    const view = detailAddressView(
      baseUser({ detailAddress: '서울특별시 금천구', detailAddressDetail: undefined }),
      false
    )
    expect(collectClearText(view).trim()).toBe('서울특별시 금천구')
    expect(collectBlurText(view).trim()).not.toBe('')
  })

  it('상세가 마스킹 플레이스홀더면 더미 블러 꼬리를 붙인다', () => {
    const view = detailAddressView(
      baseUser({ detailAddress: '서울특별시 광진구', detailAddressDetail: '마스킹' }),
      false
    )
    expect(collectClearText(view).trim()).toBe('서울특별시 광진구')
    expect(collectBlurText(view).trim()).not.toBe('')
  })

  it('주소가 없으면 블러 없이 - 를 노출한다', () => {
    expect(detailAddressView(baseUser(), false)).toBe('-')
  })

  it('BE가 가린 주소는 동까지 보이고 번지·상세 주소만 블러한다', () => {
    const view = detailAddressView(
      baseUser({ detailAddress: '서울특별시 강서구 화곡동 *****', detailAddressDetail: '***호' }),
      false
    )
    expect(collectClearText(view).trim()).toBe('서울특별시 강서구 화곡동')
    expect(collectBlurText(view).trim()).not.toBe('')
  })

  it('BE가 가린 주소는 도로명까지 보인다', () => {
    const view = detailAddressView(
      baseUser({ detailAddress: '경기도 수원시 영통구 광교로 *****', detailAddressDetail: '***동 ***호' }),
      false
    )
    expect(collectClearText(view).trim()).toBe('경기도 수원시 영통구 광교로')
  })

  it('원문이 와도 도로명까지만 보이고 건물번호·상세 주소는 화면에 넣지 않는다', () => {
    const view = detailAddressView(
      baseUser({
        detailAddress: '서울특별시 관악구 관악로 1',
        detailAddressDetail: '202호',
      }),
      false
    )
    expect(collectClearText(view).trim()).toBe('서울특별시 관악구 관악로')
    expect(collectBlurText(view)).not.toContain('202호')
    expect(collectText(view)).not.toContain('관악로 1')
  })

  it('지번 주소 원문은 동까지만 보인다', () => {
    const view = detailAddressView(
      baseUser({ detailAddress: '서울특별시 강서구 화곡동 123-45', detailAddressDetail: '201호' }),
      false
    )
    expect(collectClearText(view).trim()).toBe('서울특별시 강서구 화곡동')
    expect(collectText(view)).not.toContain('123-45')
    expect(collectText(view)).not.toContain('201호')
  })

  it('본문 없이 상세 주소만 있으면 상세 주소를 보이는 쪽에 두지 않는다', () => {
    const view = detailAddressView(baseUser({ detailAddressDetail: '독산로 123 101호' }), false)
    expect(collectClearText(view).trim()).toBe('')
    expect(collectText(view)).not.toContain('101호')
  })

  it('판단할 수 없는 주소는 비공개로 표시한다', () => {
    expect(detailAddressView(baseUser({ detailAddress: 'abc 101' }), false)).toBe('비공개')
  })

  it('학교(기관) 소재지는 기존 표시를 유지한다', () => {
    const view = detailAddressView(
      baseUser({
        role: 'SCHOOL',
        schoolInfo: { schoolName: '테스트학교', address: '서울특별시 관악구 관악로 1', addressDetail: '2층' },
      } as Partial<Omit<User, 'password'>>),
      false
    )
    expect(collectClearText(view).trim()).toBe('서울특별시 관악구')
    expect(collectBlurText(view).trim()).toBe('관악로 1 2층')
  })

  it('상세보기 후에는 원문 전체를 노출한다', () => {
    const view = detailAddressView(
      baseUser({
        detailAddress: '서울특별시 금천구',
        detailAddressDetail: '독산로 123',
      }),
      true
    )
    expect(view).toBe('서울특별시 금천구 독산로 123')
  })
})
