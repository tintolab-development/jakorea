/**
 * Run:
 *   node --experimental-strip-types --experimental-transform-types \
 *     src/features/introduction/lib/footer-related-sites.selfcheck.ts
 */
import assert from 'node:assert/strict'
import {
  FOOTER_RELATED_SITE_SPECS,
  mapWorldwideLinksToFooterRelatedSites,
  resolveSafeHttpHref,
} from './footer-related-sites.ts'

assert.equal(FOOTER_RELATED_SITE_SPECS.length, 7)
assert.equal(FOOTER_RELATED_SITE_SPECS[0]?.label, 'JA Worldwide')
assert.equal(FOOTER_RELATED_SITE_SPECS[6]?.linkCode, 'JA_USA')

assert.equal(resolveSafeHttpHref('https://example.test/path'), 'https://example.test/path')
assert.equal(resolveSafeHttpHref('javascript:alert(1)'), null)
assert.equal(resolveSafeHttpHref('data:text/html,hi'), null)
assert.equal(resolveSafeHttpHref(''), null)

const reordered = mapWorldwideLinksToFooterRelatedSites([
  { linkCode: 'JA_USA', externalUrl: 'https://usa.changed.test/' },
  { linkCode: 'JA_WORLDWIDE', externalUrl: 'https://worldwide.changed.test/' },
  { linkCode: 'JA_AFRICA', externalUrl: 'https://africa.changed.test/' },
  { linkCode: 'JA_AMERICAS', externalUrl: 'https://americas.changed.test/' },
  { linkCode: 'JA_ASIA_PACIFIC', externalUrl: 'https://ap.changed.test/' },
  { linkCode: 'JA_EUROPE', externalUrl: 'https://europe.changed.test/' },
  { linkCode: 'JA_MENA', externalUrl: 'https://mena.changed.test/' },
])

assert.equal(reordered.length, 7)
assert.equal(reordered[0]?.href, 'https://worldwide.changed.test/')
assert.equal(reordered[1]?.href, 'https://africa.changed.test/')
assert.equal(reordered[6]?.href, 'https://usa.changed.test/')

const dup = mapWorldwideLinksToFooterRelatedSites([
  { linkCode: 'JA_WORLDWIDE', externalUrl: 'https://first.test/' },
  { linkCode: 'JA_WORLDWIDE', externalUrl: 'https://second.test/' },
])
assert.equal(dup[0]?.href, 'https://first.test/')

const sparse = mapWorldwideLinksToFooterRelatedSites([
  { linkCode: 'JA_WORLDWIDE', externalUrl: 'https://only-one.test/' },
])
assert.equal(sparse[0]?.href, 'https://only-one.test/')
assert.equal(sparse[1]?.href, null)
assert.equal(sparse.find(i => i.linkCode === 'JA_AMERICAS')?.href, null)

const blank = mapWorldwideLinksToFooterRelatedSites([
  { linkCode: 'JA_WORLDWIDE', externalUrl: '   ' },
])
assert.equal(blank[0]?.href, null)

console.log('footer-related-sites selfcheck: ok')