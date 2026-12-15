/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import {
  findChannelsWithMissingUrl,
  findInvalidHttpLinkChannels,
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
})