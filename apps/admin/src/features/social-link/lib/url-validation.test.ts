/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { REQUIRED_FIELDS_INCOMPLETE_ALERT } from '@/shared/ui'
import {
  findChannelsWithMissingUrl,
  findInvalidHttpLinkChannels,
  socialLinkUrlFormatAlert,
  validateSocialLinkDraftSave,
} from './url-validation'

describe('social-link url validation', () => {
  const rows = [
    { id: '1', name: 'YouTube', linkUrl: 'https://youtube.com/@ja' },
    { id: '2', name: 'Instagram', linkUrl: '   ' },
    { id: '3', name: 'Facebook', linkUrl: 'ftp://bad.example' },
    { id: '4', name: 'Blog', linkUrl: '' },
  ]

  it('treats whitespace-only URLs as missing', () => {
    expect(findChannelsWithMissingUrl(rows)).toEqual(['Instagram', 'Blog'])
  })

  it('flags non-http(s) URLs when non-empty', () => {
    expect(findInvalidHttpLinkChannels(rows)).toEqual(['Facebook'])
  })

  it('requires all six URLs even when every channel is inactive', () => {
    const inactive = [
      { id: '1', name: 'YouTube', linkUrl: '' },
      { id: '2', name: 'Instagram', linkUrl: '   ' },
      { id: '3', name: 'Facebook', linkUrl: 'https://facebook.com/ja' },
      { id: '4', name: 'Blog', linkUrl: '' },
      { id: '5', name: 'LinkedIn', linkUrl: 'https://linkedin.com/company/ja' },
      { id: '6', name: 'Newsletter', linkUrl: 'https://example.test/news' },
    ]
    expect(findChannelsWithMissingUrl(inactive)).toEqual(['YouTube', 'Instagram', 'Blog'])
    expect(validateSocialLinkDraftSave(inactive)).toEqual(REQUIRED_FIELDS_INCOMPLETE_ALERT)
  })

  it('accepts save when all six URLs are valid even if every channel is inactive', () => {
    const inactive = [
      { id: '1', name: 'YouTube', linkUrl: 'https://youtube.com/@ja' },
      { id: '2', name: 'Instagram', linkUrl: 'https://instagram.com/ja' },
      { id: '3', name: 'Facebook', linkUrl: 'https://facebook.com/ja' },
      { id: '4', name: 'Blog', linkUrl: 'https://blog.naver.com/ja' },
      { id: '5', name: 'LinkedIn', linkUrl: 'https://linkedin.com/company/ja' },
      { id: '6', name: 'Newsletter', linkUrl: 'https://example.test/news' },
    ]
    expect(validateSocialLinkDraftSave(inactive)).toBeNull()
  })

  it('blocks save for a non-http URL regardless of active state', () => {
    expect(
      validateSocialLinkDraftSave([
        { id: '1', name: 'YouTube', linkUrl: 'https://youtube.com/@ja' },
        { id: '2', name: 'Instagram', linkUrl: 'notaurl' },
      ]),
    ).toEqual(socialLinkUrlFormatAlert(['Instagram']))
  })
})