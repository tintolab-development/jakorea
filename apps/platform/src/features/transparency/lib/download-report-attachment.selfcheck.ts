/**
 * 공개 보고서 다운로드 — href 해석 · 집계 1회 · 빈 첨부 · filename=rule.
 */
import assert from 'node:assert/strict'
import {
  buildTransparencyReportRuleDownloadHref,
  downloadTransparencyReportAttachment,
  getTransparencyReportEmptyAttachmentMimeType,
  isProxiedAggregationDownloadUrl,
} from './download-report-attachment.ts'

const annualUrl = '/api/public/ja-korea/transparency/reports/99/download'
const auditUrl =
  'https://cdn.jakorea.example/api/public/ja-korea/transparency/reports/12/download'
const homepageOrigin = 'https://homepage-api.jakorea.test'

assert.equal(isProxiedAggregationDownloadUrl(annualUrl), true)
assert.equal(isProxiedAggregationDownloadUrl('https://cdn.example.com/file.pdf'), false)

assert.equal(
  buildTransparencyReportRuleDownloadHref(annualUrl, () => ''),
  `${annualUrl}?filename=rule`,
)

assert.equal(
  buildTransparencyReportRuleDownloadHref(auditUrl, () => ''),
  '/api/public/ja-korea/transparency/reports/12/download?filename=rule',
)

assert.equal(
  buildTransparencyReportRuleDownloadHref(annualUrl, () => homepageOrigin),
  `${homepageOrigin}${annualUrl}?filename=rule`,
)

const withFoo = `${annualUrl}?foo=1`
assert.equal(
  buildTransparencyReportRuleDownloadHref(withFoo, () => ''),
  `${annualUrl}?foo=1&filename=rule`,
)

const alreadyRule = `${annualUrl}?filename=rule`
assert.equal(
  buildTransparencyReportRuleDownloadHref(alreadyRule, () => ''),
  alreadyRule,
)

const duplicateRule = `${annualUrl}?filename=rule&foo=1`
assert.equal(
  buildTransparencyReportRuleDownloadHref(duplicateRule, () => ''),
  duplicateRule,
)

assert.equal(
  getTransparencyReportEmptyAttachmentMimeType('Annual Report.pdf'),
  'application/pdf',
)

let browserDownloadCalls = 0
let lastBrowserHref = ''
downloadTransparencyReportAttachment(
  'Annual Report.pdf',
  annualUrl,
  {
    resolveApiBase: () => '',
    triggerBrowserDownload: href => {
      browserDownloadCalls += 1
      lastBrowserHref = href
    },
  },
)
assert.equal(browserDownloadCalls, 1)
assert.equal(lastBrowserHref, `${annualUrl}?filename=rule`)

browserDownloadCalls = 0
downloadTransparencyReportAttachment(
  'Audit.pdf',
  auditUrl,
  {
    resolveApiBase: () => homepageOrigin,
    triggerBrowserDownload: href => {
      browserDownloadCalls += 1
      lastBrowserHref = href
    },
  },
)
assert.equal(browserDownloadCalls, 1)
assert.equal(
  lastBrowserHref,
  `${homepageOrigin}/api/public/ja-korea/transparency/reports/12/download?filename=rule`,
)

browserDownloadCalls = 0
let emptySaves = 0
let emptyMime = ''
downloadTransparencyReportAttachment(
  'empty.pdf',
  '#',
  {
    saveEmptyBlob: (_name, blob) => {
      emptySaves += 1
      emptyMime = blob.type
    },
    triggerBrowserDownload: () => {
      browserDownloadCalls += 1
    },
  },
)
assert.equal(emptySaves, 1)
assert.equal(emptyMime, 'application/pdf')
assert.equal(browserDownloadCalls, 0)

console.log('download-report-attachment.selfcheck ok')