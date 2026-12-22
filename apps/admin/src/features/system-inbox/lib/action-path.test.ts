/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import {
  canNavigateInboxPath,
  fallbackInboxActionPath,
  resolveInboxNavigationPath,
  sanitizeInboxActionPath,
} from './action-path'

describe('system-inbox action-path', () => {
  it('개인정보 다운로드 알림은 파일 다운로드 이력 경로만 허용한다', () => {
    expect(sanitizeInboxActionPath('/logs/file-download')).toBe('/logs/file-download')
    expect(
      resolveInboxNavigationPath({
        actionPath: '/logs/file-download',
        notificationType: 'PRIVACY_DOWNLOAD_REVIEW',
        aggregateId: 17,
      }),
    ).toBe('/logs/file-download')
    expect(fallbackInboxActionPath('PRIVACY_DOWNLOAD_REVIEW', 17)).toBe('/logs/file-download')
    expect(fallbackInboxActionPath('PRIVACY_DOWNLOAD_REVIEW', 17)).not.toContain('applicationId')
  })

  it('외부 URL, 하위 경로, 지원하지 않는 쿼리, 비정상 인코딩을 차단한다', () => {
    expect(sanitizeInboxActionPath('https://evil.example/phish')).toBeNull()
    expect(sanitizeInboxActionPath('javascript:alert(1)')).toBeNull()
    expect(sanitizeInboxActionPath('//evil.example/phish')).toBeNull()
    expect(sanitizeInboxActionPath('/logs/file-download/17')).toBeNull()
    expect(sanitizeInboxActionPath('/logs/file-download?applicationId=17')).toBe(
      '/logs/file-download',
    )
    expect(sanitizeInboxActionPath('/%E0%A4%A')).toBeNull()
    expect(sanitizeInboxActionPath('/logs/file-download/%2e%2e')).toBeNull()
    expect(sanitizeInboxActionPath('/main/hero-banners')).toBeNull()
  })

  it('기존 신청·매칭 4종 경로를 유지한다', () => {
    expect(
      resolveInboxNavigationPath({
        actionPath: '/ja-korea/recruit/applicants?applicationId=11',
        notificationType: 'CAREER_TALENT_APPLICATION',
        aggregateId: 11,
      }),
    ).toBe('/ja-korea/recruit/applicants?applicationId=11')
    expect(fallbackInboxActionPath('CORPORATE_CONSULTATION', 22)).toBe(
      '/sponsor/corporate/consultations?applicationId=22',
    )
    expect(fallbackInboxActionPath('TALENT_APPLICATION', 33)).toBe(
      '/sponsor/talent/applications?applicationId=33',
    )
    expect(fallbackInboxActionPath('CAREER_POSTING_DEADLINE', 44)).toBe('/ja-korea/recruit/postings')
  })

  it('파일 다운로드 이력 이동은 MASTER + HOMEPAGE_VIEW 만 허용한다', () => {
    expect(canNavigateInboxPath('/logs/file-download', 'MASTER', ['HOMEPAGE_VIEW'])).toBe(true)
    expect(canNavigateInboxPath('/logs/file-download', 'PROGRAM_MANAGER', ['HOMEPAGE_VIEW'])).toBe(
      false,
    )
    expect(
      canNavigateInboxPath('/ja-korea/recruit/applicants?applicationId=1', 'PROGRAM_VIEWER', [
        'HOMEPAGE_VIEW',
      ]),
    ).toBe(true)
  })
})
