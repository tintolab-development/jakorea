'use strict'

/**
 * Node 20.12 cannot require() an ESM package. Vitest loads jsdom through
 * CommonJS, and jsdom require()s ESM packages such as @exodus/bytes and parse5.
 * That throws ERR_REQUIRE_ESM before a jsdom test file can run. On that error,
 * bundle the requested package to CJS and load the bundle instead.
 */
const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')

const cacheDir = path.join(__dirname, '../../node_modules/.cache/vitest-esm-cjs')
const bundled = new Map()
let esbuild

function loadEsbuild() {
  if (esbuild) return esbuild
  const vitePkg = require.resolve('vite/package.json')
  esbuild = require(require.resolve('esbuild', { paths: [path.dirname(vitePkg)] }))
  return esbuild
}

function bundleEntry(id, parentFilename) {
  const cacheKey = `${parentFilename}\0${id}`
  const cached = bundled.get(cacheKey)
  if (cached) return cached
  fs.mkdirSync(cacheDir, { recursive: true })
  const resolved = require.resolve(id, { paths: [path.dirname(parentFilename)] })
  const outfile = path.join(
    cacheDir,
    `${id.replace(/[^a-z0-9]+/gi, '_')}-${Buffer.from(resolved).toString('hex').slice(0, 12)}.cjs`
  )
  if (!fs.existsSync(outfile) || fs.statSync(outfile).size === 0) {
    loadEsbuild().buildSync({
      entryPoints: [resolved],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      outfile,
      logLevel: 'silent',
    })
  }
  bundled.set(cacheKey, outfile)
  return outfile
}

const originalRequire = Module.prototype.require
Module.prototype.require = function requireEsmAsCjs(id) {
  try {
    return originalRequire.apply(this, arguments)
  } catch (error) {
    if (!error || error.code !== 'ERR_REQUIRE_ESM' || typeof id !== 'string' || path.isAbsolute(id)) {
      throw error
    }
    const parent = this.filename || __filename
    return originalRequire.call(this, bundleEntry(id, parent))
  }
}
