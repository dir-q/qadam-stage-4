import { readFileSync } from 'node:fs'
// Собираем live-интерфейс. Подменяем только сетевую границу Auth/PostgREST.
// Браузеры раздельные. Клиент Supabase и обработчики SQL используются из проекта.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { build } from 'vite'
import { mount } from './dom.mjs'
import { database } from './database.mjs'

test('Пилот без внешней сети. Два устройства, вход, отказ в доступе, сдача и отзыв по RPC', async (t) => {
  const { db, id, switchUser } = await database(t)
  await db.exec(`insert into auth.users values ('${id(1)}'),('${id(2)}'),('${id(3)}');
 insert into qadam_private.curators values ('${id(3)}',true);
 update qadam_tasks set curator_id='${id(3)}',enabled=true where id='library-bot';`)
  let migrated = false,
    failed = false,
    slow = false
  const endpoint = 'https://qadamtest.supabase.co'
  Object.assign(process.env, {
    VITE_SUPABASE_URL: endpoint,
    VITE_QADAM_MODE: 'live',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_testonly',
  })
  const result = await build({
    logLevel: 'silent',
    build: { write: false, rollupOptions: { output: { inlineDynamicImports: true } } },
  })
  const bundle = {
    html: result.output.find((o) => o.fileName === 'index.html').source,
    code: result.output.find((o) => o.type === 'chunk' && o.isEntry).code,
  }
  assert.ok(bundle.html.includes('connect-src ' + endpoint))
  const calls = []
  const api = async (url, options) => {
    assert.equal(new URL(url).origin, endpoint)
    const path = new URL(url).pathname
    calls.push(path)
    const body = JSON.parse(options.body || '{}')
    if (path === '/auth/v1/signup' || path === '/auth/v1/token') {
      const n = path.endsWith('signup') ? 1 : body.email === 'staff@example.test' ? 3 : 2
      return Response.json({
        access_token: 'test-' + n,
        refresh_token: 'refresh-' + n,
        token_type: 'bearer',
        expires_in: 3600,
        user: { id: id(n), is_anonymous: n === 1 },
      })
    }
    if (path === '/auth/v1/logout') return new Response(null, { status: 204 })
    const auth = new Headers(options.headers).get('authorization')
    assert.match(auth, /^Bearer test-[123]$/)
    const n = Number(auth.slice(-1))
    await switchUser(n, n === 1)
    const name = path.split('/').pop()
    if (name === 'qadam_feed_v4' && !migrated)
      return Response.json({ message: 'missing', code: 'PGRST202' }, { status: 404 })
    if (name === 'qadam_feed_v4' && failed)
      return Response.json({ message: 'unavailable', code: 'TEMPORARY' }, { status: 400 })
    if (name === 'qadam_feed_v4' && slow) await sleep(130)
    assert.ok(
      [
        'qadam_submit',
        'qadam_feed_v4',
        'qadam_review_skills',
        'qadam_feed',
        'qadam_review',
        'qadam_is_curator',
      ].includes(name),
    )
    const fields = Object.keys(body)
    for (const f of fields) assert.match(f, /^p_[a-z_]+$/)
    const args = fields.map((k, i) => k + '=> $' + (i + 1))
    const val = (
      await db.query('select public.' + name + '(' + args.join(',') + ') as result', Object.values(body))
    ).rows[0].result
    return name.startsWith('qadam_review') ? new Response(null, { status: 204 }) : Response.json(val)
  }
  const setup = (win) =>
    Object.assign(win, {
      fetch: api,
      Request,
      Response,
      Headers,
      TextDecoder,
      TextEncoder,
      structuredClone,
      ReadableStream,
    })
  const student = mount(t, { hash: '#/onboarding/interests', bundle, setup })
  const staff = mount(t, { hash: '#/curator', bundle, setup })
  await Promise.all([student.ready(), staff.ready()])
  const until = async (app, selector) => {
    for (let i = 0; i < 120 && !app.pick(selector); i++) await sleep(15)
    assert.ok(
      app.pick(selector),
      selector + ' ' + app.pick('main').textContent.slice(0, 200) + ' ' + calls,
    )
  }
  await student.click('.option.tech')
  await student.click('.wizard-actions button')
  await student.click('.skills .option:first-child')
  await student.click('.skills .option:nth-child(3)')
  await student.click('.level-choice button:nth-child(3)')
  await student.click('.wizard-actions button')
  await student.click('.time button:first-child')
  await student.click('.wizard-actions button')
  await student.click('article[data-id=library-bot] .trial-bottom a')
  await student.click('.brief-tools a.primary')
  await until(student, '#work-answer')
  assert.equal(student.window.location.hash, '#/tasks/library-bot/short/start')
  assert.deepEqual(calls, [])
  assert.ok(staff.pick('.work-login'))
  const answer = 'В меню две команды для поиска книги и продления срока.'
  await student.input('#work-answer', answer)
  await student.click('.review-list input')
  await student.click('.review-list li:last-child input')
  await student.click('#send-work')
  await until(student, '.work-flag.submitted')
  assert.ok(!JSON.stringify(student.window.localStorage).includes(answer))
  const login = async (name) => {
    await staff.input('[name=email]', name + '@example.test')
    await staff.input('[name=password]', 'demo-only-test')
    await staff.click('.work-login button')
  }
  await login('other')
  await until(staff, '.work-alert')
  assert.ok(!staff.pick('.queue-row'))
  await login('staff')
  await until(staff, '.queue-row')
  await staff.click('.queue-row')
  assert.equal(staff.pick('.work-assessment .work-text').textContent, answer)
  assert.ok(!staff.pick('.work-consent'))
  assert.ok(!staff.pick('.skill-confirm'))
  assert.ok(calls.includes('/rest/v1/rpc/qadam_feed'))
  await db.exec('reset role')
  await db.exec(readFileSync('supabase/migrations/004_skill_evidence.sql', 'utf8'))
  migrated = true
  await staff.click('.work-mode button')
  await until(staff, '.skill-confirm')
  await staff.click('.skill-confirm input[value=plan]')
  for (let i = 1; i <= 3; i++) await staff.input('.work-scores label:nth-child(' + i + ') select', '5')
  await staff.input('[name=comment]', 'Предложены обе ветки.')
  await staff.input('[name=recommendation]', 'Проверь сценарий при отсутствии книги.')
  await staff.click('#accept')
  await until(staff, '.work-feedback')
  assert.doesNotMatch(
    JSON.stringify(staff.window.localStorage),
    /test-3|refresh-3|example.test|В меню две команды/,
  )
  await staff.click('.work-page>.work-bar button')
  await until(staff, '.work-login')
  failed = true
  await student.click('.work-mode button')
  await until(student, '.work-alert')
  assert.ok(student.pick('.work-flag.submitted'))
  failed = false
  slow = true
  await student.click('.work-mode button')
  assert.ok(student.pick('.work-toast'))
  assert.ok(student.pick('.work-mode button').disabled)
  slow = false
  await until(student, '.work-flag.completed')
  assert.match(student.pick('.work-feedback').textContent, /Предложены обе ветки/)
  await student.click('nav a[href="#/works"]')
  await student.click('a[href="#/works/passport"]')
  assert.equal(student.all('[data-evidence=verified] details').length, 1)
  assert.match(student.pick('[data-evidence=verified]').textContent, /Планировать/)
  assert.equal(student.all('[data-evidence=practice] details').length, 2)
  await student.click('nav a[href="#/works"]')
  student.window.confirm = () => true
  await student.click('.danger')
  await until(student, '.work-empty')
  assert.doesNotMatch(JSON.stringify(student.window.localStorage), /refresh-1/)
})
