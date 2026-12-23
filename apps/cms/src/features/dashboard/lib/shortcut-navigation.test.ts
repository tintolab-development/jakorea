import { describe, expect, it } from 'vitest'
import {
  formatShortcutBadgeCount,
  resolveShortcutRoutePath,
  shortcutBadgeScopeLabel,
} from './shortcut-navigation'

describe('resolveShortcutRoutePath', () => {
  it('세부 프로그램 관리는 /detailed-program 으로 연결한다 (QA-0083)', () => {
    expect(resolveShortcutRoutePath('programs-detail', '/programs')).toBe('/detailed-program')
  })

  it('다른 키는 카탈로그 경로를 그대로 쓴다', () => {
    expect(resolveShortcutRoutePath('programs-ujat', '/programs/ujat')).toBe('/programs/ujat')
  })
})

describe('formatShortcutBadgeCount', () => {
  it('99건은 그대로, 100건부터 99+로 표시한다', () => {
    expect(formatShortcutBadgeCount(99)).toBe('99')
    expect(formatShortcutBadgeCount(100)).toBe('99+')
  })
})

describe('shortcutBadgeScopeLabel', () => {
  it('대기 키와 신규 키의 집계 범위를 구분한다', () => {
    expect(shortcutBadgeScopeLabel('permission-requests', 3)).toBe('처리 대기 3건 (현재 기준)')
    expect(shortcutBadgeScopeLabel('inquiries', 3, '문의내역')).toBe('마지막 확인 이후 신규 문의 3건')
    expect(shortcutBadgeScopeLabel('notices', 2, '공지사항')).toBe('마지막 확인 이후 신규 공지사항 2건')
    expect(shortcutBadgeScopeLabel('users-instructor', 5, '강사 회원 관리')).toBe(
      '마지막 확인 이후 신규 강사 회원 5건'
    )
    expect(shortcutBadgeScopeLabel('programs-detail', 5, '세부 프로그램 관리')).toBe(
      '마지막 확인 이후 신규 프로그램(전체 유형) 5건'
    )
    expect(shortcutBadgeScopeLabel('notices', 1)).toBe('마지막 확인 이후 신규 1건')
  })
})
