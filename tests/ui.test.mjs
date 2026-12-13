// Запускаем собранный интерфейс в DOM. Для геометрии и скорости нужен отдельный тест на телефоне.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { mount } from './dom.mjs'
import { demoKey } from '../src/domain/work.ts'
import { storageKey } from '../src/domain/storage.ts'

test('Главная, RU → KK, ограничение выбора, сохранение черновика и продолжение', async (t) => {
  const app = mount(t)
  await app.ready()
  assert.equal(app.all('.sample').length, 6)
  await app.click('.hero-actions button')
  assert.ok(app.pick('.wizard-actions button').disabled)
  await app.click('.option.design')
  await app.click('.option.media')
  await app.click('.option.tech')
  assert.ok(app.pick('.option.eco').disabled)
  await app.click('.option.media')
  await app.click('.option.tech')
  await app.click('.wizard-actions button')
  await app.click('button[lang="kk"]')
  assert.equal(app.pick('html').lang, 'kk')
  assert.match(app.pick('h1').textContent, /жақсы/)
  await app.click('.unsure')
  const saved = app.window.localStorage.getItem(storageKey)
  const restored = mount(t, { saved })
  await restored.ready()
  assert.equal(restored.pick('html').lang, 'kk')
  await restored.click('.hero-actions button')
  assert.ok(restored.pick('.time'))
  await restored.click('.time button:first-child')
  await restored.click('.wizard-actions button')
  assert.match(restored.pick('article').textContent, /Қысқа нұсқа/)
  assert.equal(restored.all('.results article').length, 3)
  await restored.click('article .trial-bottom a')
  assert.match(restored.pick('.brief-main').textContent, /Жайық/)
  assert.equal(restored.all('.brief-main ol li').length, 2)
  await restored.click('.brief-nav a:last-child')
  assert.ok(restored.pick('.results'))
})

test('Объяснение подбора, сохранение профиля, смена времени, удаление', async (t) => {
  const a = mount(t)
  await a.ready()
  await a.click('.hero-actions button')
  await a.click('.option.tech')
  await a.click('.wizard-actions button')
  await a.click('.skills button:first-child')
  await a.click('.wizard-actions button')
  await a.click('.time button:nth-child(2)')
  await a.click('.wizard-actions button')
  assert.match(a.pick('.result-card').textContent, /решать задачи/i)
  await a.click('article .trial-bottom a')
  assert.equal(a.all('.brief-main ol li').length, 3)
  assert.match(a.pick('.brief-main').textContent, /книги нет/)
  const saved = a.window.localStorage.getItem(storageKey)
  const b = mount(t, { hash: '#/results', saved })
  await b.ready()
  assert.match(b.pick('.result-card').textContent, /библиотеки/)
  await b.click('.results button')
  await b.click('.wizard-actions button')
  await b.click('.wizard-actions button')
  await b.click('.time button:first-child')
  await b.click('.wizard-actions button')
  assert.match(b.pick('.result-card').textContent, /Короткая версия/)
  await b.click('.profile-button')
  await b.click('dialog .text-button')
  await b.click('dialog .bg-red-700')
  assert.equal(b.window.localStorage.getItem(storageKey), null)
  assert.ok(b.pick('.hero'))
})

test('Без localStorage работают просмотр примеров и подбор без регистрации', async (t) => {
  const a = mount(t, { blocked: true })
  await a.ready()
  assert.ok(a.pick('[role=alert]'))
  await a.click('.sample.design')
  assert.ok(a.pick('dialog .test-label'))
  await a.click('dialog .icon-button')
  await a.click('.hero-actions button')
  await a.click('.option.eco')
  await a.click('.wizard-actions button')
  await a.click('.unsure')
  await a.click('.wizard-actions button')
  await a.click('.time button:first-child')
  await a.click('.wizard-actions button')
  assert.match(a.pick('.result-card').textContent, /Эколог/)
})

test('Меню, ссылки на разделы, маркировка демо и локальные ресурсы', async (t) => {
  const a = mount(t, { hash: '#/results', saved: '{' })
  await a.ready()
  assert.ok(a.pick('.interests'))
  await a.click('.menu-button')
  assert.equal(a.pick('.menu-button').getAttribute('aria-expanded'), 'true')
  await a.click('nav a[href="#/catalog"]')
  assert.ok(a.pick('.filter-panel'))
  await a.click('nav a[href="#/"]')
  assert.ok(a.pick('#tasks'))
  assert.equal(a.pick('.menu-button').getAttribute('aria-expanded'), 'false')
  await a.click('.demo')
  assert.match(a.pick('dialog').textContent, /не поступали от организаций/)
  await a.click('dialog .icon-button')
  for (const element of a.all('img, script[src], link')) {
    const path = element.getAttribute('src') ?? element.getAttribute('href')
    assert.ok(path.startsWith('data:') || path.startsWith('/assets/'))
    if (process.env.OFFLINE === '1') assert.ok(path.startsWith('data:'))
  }
  assert.equal(a.all('input, textarea, iframe, form').length, 0)
})

test('Каталог без анкеты — поиск, фильтры, пустая выдача, сброс, избранное и восстановление', async (t) => {
  const a = mount(t, { hash: '#/catalog' })
  await a.ready()
  assert.equal(a.all('.trial').length, 12)
  assert.equal(a.all('.score-badge').length, 0)
  await a.input('input[type=search]', 'кодА')
  assert.equal(a.pick('.trial').dataset.id, 'library-bot')
  await a.input('select[aria-label="Направление"]', 'eco')
  assert.ok(a.pick('.empty-results'))
  await a.click('.empty-results button')
  assert.equal(a.all('.trial').length, 12)
  await a.input('select[aria-label="Сложность"]', 'advanced')
  await a.input('select[aria-label="Время"]', '15')
  assert.ok(a.pick('.empty-results'))
  await a.click('.found-row button')
  await a.input('select[aria-label="Сортировка"]', 'time')
  assert.match(a.pick('.trial-meta').textContent, /15/)
  await a.click('.trial[data-id="library-bot"] .bookmark-button')
  const saved = a.window.localStorage.getItem(storageKey)
  assert.deepEqual(JSON.parse(saved).favorites, ['library-bot'])
  assert.doesNotMatch(saved, /кодА/)
  const b = mount(t, { hash: '#/catalog', saved })
  await b.ready()
  await b.click('.saved-filter')
  assert.equal(b.all('.trial').length, 1)
  await b.click('.trial-bottom a')
  assert.equal(b.window.location.hash, '#/tasks/library-bot')
  await b.click('.bookmark-button')
  await b.click('.brief-nav a')
  assert.match(b.pick('.empty-results').textContent, /избранных/)
})

test('Прямое открытие и обновление, смена языка, начало и самопроверка без передачи работы', async (t) => {
  const a = mount(t, { hash: '#/tasks/rain-tank' })
  await a.ready()
  assert.match(a.pick('h1').textContent, /бак/)
  await a.click('.version-select a:last-child')
  assert.equal(a.all('.brief-main ol li').length, 2)
  await a.click('.brief-tools a.primary')
  assert.equal(a.window.location.hash, '#/tasks/rain-tank/short/start')
  const b = mount(t, { hash: a.window.location.hash })
  await b.ready()
  assert.equal(b.all('input[type=checkbox]').length, 2)
  await b.click('input[type=checkbox]')
  await b.click('button[lang="kk"]')
  assert.match(b.pick('h1').textContent, /Жаңбыр/)
  assert.match(b.pick('.self-status').textContent, /1 \/ 2/)
  assert.deepEqual(Object.keys(JSON.parse(b.window.localStorage.getItem(storageKey))).sort(), [
    'draft',
    'favorites',
    'language',
    'profile',
  ])
  const c = mount(t, { hash: '#/tasks/fake' })
  await c.ready()
  assert.match(c.pick('h1').textContent, /недоступно/)
})

test('Выбор сложности, 100 баллов и пересчёт на том же устройстве', async (t) => {
  const a = mount(t, { hash: '#/onboarding/interests' })
  await a.ready()
  await a.click('.option.tech')
  await a.click('.wizard-actions button')
  await a.click('.skills .option:first-child')
  await a.click('.skills .option:nth-child(3)')
  await a.click('.level-choice button:nth-child(3)')
  await a.click('.wizard-actions button')
  await a.click('.time button:nth-child(2)')
  await a.click('.wizard-actions button')
  assert.equal(a.all('.results .trial').length, 3)
  assert.equal(a.pick('.results .score-badge b').textContent, '100')
  await a.click('.library-heading button')
  await a.click('.wizard-actions button')
  await a.click('.level-choice button:nth-child(2)')
  await a.click('.wizard-actions button')
  await a.click('.wizard-actions button')
  assert.equal(a.pick('.trial[data-id="library-bot"] .score-badge b').textContent, '90')
  await a.click('.results-end a')
  assert.equal(a.pick('.trial').dataset.id, 'library-bot')
  assert.equal(a.pick('.trial-bottom .score-badge b').textContent, '90')
})

test('Все 12 адресов открываются без профиля, заголовки и инструкции переводятся на казахский', async (t) => {
  const a = mount(t, { hash: '#/catalog' })
  await a.ready()
  const links = a.all('.trial-bottom a').map((a) => a.hash)
  assert.equal(new Set(links).size, 12)
  for (const link of links) {
    a.window.location.hash = link
    await sleep(30)
    assert.ok(a.pick('.brief-main'), link)
    const title = a.pick('h1').textContent
    const plan = a.pick('.brief-main ol').textContent
    await a.click('button[lang="kk"]')
    assert.notEqual(a.pick('h1').textContent, title)
    assert.notEqual(a.pick('.brief-main ol').textContent, plan)
    assert.match(a.pick('.brief-main').textContent, /педагог/)
    assert.ok(a.pick('.brief-tools a.primary').hash.endsWith('/start'))
    await a.click('button[lang="ru"]')
  }
})

test('Этап 3. Черновик, обновление страницы, возврат, повторная сдача, завершение и метрики', async (t) => {
  const hash = '#/tasks/library-bot/short/start'
  const read = (a) => a.window.localStorage.getItem(demoKey)
  const answer = 'Поиск даёт читателю список книг. Продление позволяет выбрать дату.'
  const a = mount(t, { hash })
  await a.ready()
  assert.match(a.pick('.work-flag').textContent, /Начато/)
  await a.click('.work-step .work-bar:last-child button:last-child')
  await a.input('#work-answer', answer)
  await a.click('.review-list input')
  assert.ok(a.pick('#send-work').disabled)
  assert.equal(a.pick('progress').value, 67)
  await a.input('#work-answer', answer + ' name@example.com')
  assert.equal(a.pick('#work-answer').getAttribute('aria-invalid'), 'true')
  assert.doesNotMatch(read(a), /@/)
  const b = mount(t, { hash, work: read(a) })
  await b.ready()
  assert.equal(b.pick('#work-answer').value, answer)
  assert.ok(b.pick('.review-list input').checked)
  assert.equal(b.pick('.work-dots button[aria-current]').textContent, '2')
  await b.click('.review-list li:nth-child(2) input')
  assert.equal(b.pick('progress').value, 100)
  await b.click('#send-work')
  assert.ok(!b.pick('#work-answer'))
  assert.equal(b.pick('.work-flag').textContent, 'На проверке')
  await b.click('.work-editor a[href="#/curator"]')
  await b.click('[data-filter=completed]')
  assert.ok(b.pick('.work-empty'))
  await b.click('[data-filter=submitted]')
  await b.click('.queue-row')
  assert.equal(b.pick('.work-assessment .work-text').textContent, answer)
  const review = async (decision) => {
    assert.ok(b.pick('#accept').disabled)
    for (let i = 1; i <= 3; i++) await b.input('.work-scores label:nth-child(' + i + ') select', '4')
    await b.input('[name=comment]', 'Понятны разные ответы бота.')
    await b.input('[name=recommendation]', 'Для удобства добавь кнопку возврата.')
    assert.ok(!b.pick(decision).disabled)
    await b.click(decision)
    assert.ok(b.pick('.work-feedback'))
    assert.ok(!b.pick('.work-form'))
  }
  await review('#revise')
  await b.click('nav a[href="#/works"]')
  await b.click('.work-row')
  assert.equal(b.pick('#work-answer').value, answer)
  assert.equal(b.pick('.work-flag').textContent, 'Нужна доработка')
  assert.ok(b.pick('#send-work').disabled)
  await b.input('#work-answer', answer + ' В каждой ветке есть возврат.')
  await b.click('.review-list input')
  await b.click('.review-list li:nth-child(2) input')
  await b.click('#send-work')
  await b.click('nav a[href="#/curator"]')
  assert.equal(b.all('.queue-row').length, 1)
  await b.click('.queue-row')
  assert.match(b.pick('.work-history').textContent, /Понятны/)
  await review('#accept')
  const c = mount(t, { hash: '#/works', work: read(b) })
  await c.ready()
  assert.deepEqual(
    c.all('.work-stats dd').map((n) => n.textContent),
    ['1', '1', '1', '2', '0'],
  )
  await c.click('button[lang=kk]')
  assert.match(c.pick('h1').textContent, /Жұмыстарым/)
  await c.click('.work-row')
  assert.equal(c.pick('.work-flag').textContent, 'Аяқталды')
  assert.equal(c.all('.work-feedback').length, 2)
  assert.ok(!c.pick('#send-work'))
  await c.click('nav a[href="#/curator"]')
  assert.match(c.pick('h1').textContent, /тексеру/)
  await c.click('nav a[href="#/works"]')
  c.window.confirm = () => true
  await c.click('.danger')
  assert.ok(c.pick('.work-empty'))
})

test('Заблокированная память явно отмечена, демопроверку можно пройти в одной вкладке', async (t) => {
  const a = mount(t, { hash: '#/tasks/library-bot/start', blocked: true })
  await a.ready()
  assert.ok(a.pick('.work-alert'))
  await a.input('#work-answer', 'Три команды помогают читателю найти нужную книгу.')
  for (let i = 1; i <= 3; i++) await a.click('.review-list li:nth-child(' + i + ') input')
  await a.click('#send-work')
  await a.click('nav a[href="#/curator"]')
  assert.ok(a.pick('.queue-row'))
})

test('Этап 4. Анкета → подбор → сдача → проверка → паспорт → новая рекомендация и восстановление', async (t) => {
  const a = mount(t)
  await a.ready()
  await a.click('.hero-actions button')
  await a.click('.option.tech')
  await a.click('.wizard-actions button')
  await a.click('.skills .option:first-child')
  await a.click('.skills .option:nth-child(3)')
  await a.click('.level-choice button:nth-child(3)')
  await a.click('.wizard-actions button')
  await a.click('.time button:nth-child(2)')
  await a.click('.wizard-actions button')
  await a.click('article .trial-bottom a')
  await a.click('.brief-tools a.primary')
  assert.equal(a.window.location.hash, '#/tasks/library-bot/start')
  await a.input('#work-answer', 'Кнопки для поиска и продления, а также возврат к меню из обеих веток.')
  for (let i = 1; i <= 3; i++) await a.click('.review-list li:nth-child(' + i + ') input')
  await a.click('#send-work')
  await a.click('.work-editor a[href="#/curator"]')
  await a.click('.queue-row')
  for (let i = 1; i <= 3; i++)
    await a.input('.work-scores label:nth-child(' + i + ') select', i === 2 ? '3' : '5')
  await a.input('[name=comment]', 'Можно вернуться к началу.')
  await a.input('[name=recommendation]', 'Уточни цель читателя.')
  await a.click('.skill-confirm input[value=plan]')
  await a.click('#accept')
  await a.click('nav a[href="#/works"]')
  assert.ok(!a.pick('.career-next a').hash.includes('library-bot'))
  await a.click('a[href="#/works/passport"]')
  assert.equal(a.all('[data-evidence=practice] details').length, 2)
  assert.equal(a.all('[data-evidence=verified] details').length, 0)
  assert.equal(a.pick('.work-meter progress').value, 1)
  await a.click('.career-review summary')
  assert.match(a.pick('.career-review').textContent, /Уточни цель читателя/)
  assert.match(a.pick('.work-feedback').textContent, /Учебные отметки/)
  await a.click('a[href="#/works/roadmap"]')
  assert.match(a.pick('.career-advice').textContent, /одним предложением/)
  assert.ok(a.all('.career-path a').length > 0)
  assert.ok(a.all('.career-path a').every((x) => !x.hash.includes('library-bot')))
  assert.ok(a.pick('.career-source'))
  await a.click('button[lang=kk]')
  const b = mount(t, {
    hash: '#/works/passport',
    saved: a.window.localStorage.getItem(storageKey),
    work: a.window.localStorage.getItem(demoKey),
  })
  await b.ready()
  assert.match(b.pick('h1').textContent, /Дағдылар паспорты/)
  assert.match(b.pick('[data-evidence=practice]').textContent, /Жоспарлау/)
  assert.equal(b.pick('progress').value, 1)
  await b.click('a[href="#/works/roadmap"]')
  assert.match(b.pick('.career-subjects').textContent, /Алгоритмдер/)
  await b.click('.career-path a')
  assert.ok(b.pick('.brief-banner'))
})
test('Прямые маршруты кабинета, пустые состояния и доступные названия элементов в RU и KK', async (t) => {
  const a = mount(t, { hash: '#/works/roadmap' })
  await a.ready()
  for (const route of [
    '#/works/roadmap',
    '#/works/passport',
    '#/works',
    '#/curator',
    '#/catalog',
    '#/tasks/library-bot',
    '#/tasks/library-bot/start',
    '#/onboarding/interests',
    '#/',
  ]) {
    a.window.location.hash = route
    await sleep(40)
    for (const lang of ['ru', 'kk']) {
      await a.click('button[lang=' + lang + ']')
      assert.equal(a.pick('html').lang, lang)
      assert.ok(a.pick('h1')?.textContent.trim())
      assert.doesNotMatch(a.pick('main').textContent, /undefined|\[object Object\]|NaN/)
      if (lang === 'kk')
        assert.doesNotMatch(
          a.pick('main').textContent,
          /Мои работы|Начать задание|Паспорт навыков|Проверка работ|В работе|Обновить|Интересы|Учебные отзывы/,
        )
      for (const el of a.all('button,a,input,textarea,select')) {
        const name =
          el.textContent.trim() ||
          el.getAttribute('aria-label') ||
          el.labels?.[0]?.textContent.trim() ||
          el.getAttribute('title')
        assert.ok(name, route + ' ' + el.outerHTML.slice(0, 140))
      }
    }
  }
})
