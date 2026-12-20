import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./inject-site-og.mjs', import.meta.url))
const html = '<html><head><title>Original</title></head></html>'

async function attempt(payload) {
  const dir = await mkdtemp(join(tmpdir(), 'ja-og-strict-'))
  const path = join(dir, 'index.html')
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(payload))
  })
  try {
    await writeFile(path, html)
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    const code = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [script, path], {
        stdio: 'ignore',
        env: { ...process.env, OG_INJECT_STRICT: '1',
          HOMEPAGE_API_BASE_URL: `http://127.0.0.1:${server.address().port}`,
          PLATFORM_PUBLIC_ORIGIN: 'https://jakorea.org' },
      })
      child.once('error', reject)
      child.once('exit', resolve)
    })
    return { code, html: await readFile(path, 'utf8') }
  } finally {
    server.close()
    await rm(dir, { recursive: true, force: true })
  }
}

test('strict 200 response missing required values preserves original HTML', async () => {
  const result = await attempt({})
  assert.equal(result.code, 1)
  assert.equal(result.html, html)
})

test('strict valid response writes expected metadata', async () => {
  const result = await attempt({ siteName: 'Latest', seoMetaDescription: 'Description',
    ogImageUrl: 'https://cdn.example/og.png', faviconUrl: 'https://cdn.example/icon.png' })
  assert.equal(result.code, 0)
  assert.match(result.html, /<title>Latest<\/title>/)
  assert.match(result.html, /https:\/\/cdn\.example\/icon\.png/)
})
