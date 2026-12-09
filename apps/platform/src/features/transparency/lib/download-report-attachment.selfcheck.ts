/**
 * 공개 보고서 다운로드 — `filename=rule` · 집계 URL 1회(브라우저) · 공통 downloadAttachment 미사용.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildTransparencyReportRuleDownloadHref,
  isProxiedAggregationDownloadUrl,
} from './download-report-attachment.ts'
import { formatFinanceTableTotalPercent } from './format.ts'

const here = dirname(fileURLToPath(import.meta.url))

assert.equal(
  isProxiedAggregationDownloadUrl('/api/public/ja-korea/transparency/reports/1/download'),
  true,
)

assert.equal(
  buildTransparencyReportRuleDownloadHref(
    '/api/public/ja-korea/transparency/reports/99/download',
  ),
  '/api/public/ja-korea/transparency/reports/99/download?filename=rule',
)

assert.equal(
  buildTransparencyReportRuleDownloadHref(
    'https://api.example.com/api/public/ja-korea/transparency/reports/5/download?foo=1',
  ),
  '/api/public/ja-korea/transparency/reports/5/download?foo=1&filename=rule',
)

assert.equal(formatFinanceTableTotalPercent(99.99), '100.0%')
assert.equal(formatFinanceTableTotalPercent(100), '100.0%')
assert.equal(formatFinanceTableTotalPercent(113), '113.00%')

const source = readFileSync(resolve(here, 'download-report-attachment.ts'), 'utf8')
assert.equal(source.includes('downloadAttachment('), false)
assert.equal(source.includes('axiosClient'), false)
assert.equal(source.includes('maxRedirects'), false)
assert.ok(source.includes("params.set('filename'"))
assert.ok(source.includes('triggerBrowserRuleDownload'))
assert.ok(!source.includes('fetchTransparencyReportAttachmentBlob'))

console.log('download-report-attachment.selfcheck ok')