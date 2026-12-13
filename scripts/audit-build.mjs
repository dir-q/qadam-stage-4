// Статическая проверка production-артефакта. Не выполняет сетевых запросов.
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const root = process.argv[2] || 'dist'
const mode = process.argv[3] || 'demo'
const html = readFileSync(root + '/index.html', 'utf8')
const files = readdirSync(root, { recursive: true }).filter((f) => /\.(js|css|html)$/.test(f))
const filesizes = []
let bundle = ''
for (const file of files) {
  const blob = readFileSync(root + '/' + file)
  const source = blob.toString()
  bundle += source
  assert.doesNotMatch(
    source,
    /sb_secret_[A-Za-z0-9_-]{8,}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|postgres(?:ql)?:\/\/[^\s'"]+:[^\s'"]+@/i,
  )
  for (const match of source.matchAll(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g)) {
    assert.doesNotMatch(Buffer.from(match[1], 'base64url').toString(), /service_role/)
  }
  filesizes.push([file, blob.length, gzipSync(blob).length])
}
if (mode === 'live') {
  assert.match(html, /connect-src https:\/\/[a-z0-9-]+\.supabase\.co"/)
  assert.match(bundle, /qadam_feed_v4/)
  assert.ok(files.some((f) => /server-.*\.js$/.test(f)))
} else {
  assert.match(html, /connect-src (?:&#39;|')none(?:&#39;|')/)
  assert.doesNotMatch(bundle, /qadam_feed_v4|qadam_review_skills|sb_publishable_[\w-]+/)
}
console.log(mode, 'OK. File / bytes / gzip bytes')
for (const item of filesizes) console.log(...item)
