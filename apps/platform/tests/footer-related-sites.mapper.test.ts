import { describe, expect, it } from 'vitest'

import { mapWorldwideLinksToFooterRelatedSites, resolveSafeHttpHref } from '../src/features/introduction/lib/footer-related-sites'

describe('footer related sites mapper', () => {
  it('linkCode 기준으로 7개 순서·라벨을 유지하고 URL을 매핑한다', () => {
    const items = mapWorldwideLinksToFooterRelatedSites([
      { linkCode: 'JA_USA', externalUrl: 'https://usa.example/' },
      { linkCode: 'JA_WORLDWIDE', externalUrl: 'https://worldwide.example/' },
    ])
    expect(items).toHaveLength(7)
    expect(items[0]?.label).toBe('JA Worldwide')
    expect(items[0]?.href).toBe('https://worldwide.example/')
    expect(items[6]?.href).toBe('https://usa.example/')
  })

  it('빈·비정상 URL은 href null', () => {
    expect(resolveSafeHttpHref('javascript:void(0)')).toBeNull()
    const items = mapWorldwideLinksToFooterRelatedSites([
      { linkCode: 'JA_WORLDWIDE', externalUrl: '   ' },
    ])
    expect(items[0]?.href).toBeNull()
  })
})