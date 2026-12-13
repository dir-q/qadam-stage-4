import { test } from 'node:test'
import assert from 'node:assert/strict'
import { career } from '../src/domain/career.ts'
import { empty, restore, newDraft, reviewLocal } from '../src/domain/work.ts'
import { catalogFor } from '../src/data/trials.ts'
import { examples } from '../src/data/tasks.ts'
import { partners } from '../src/data/partners.ts'
import { prepare } from '../scripts/partner.mjs'
import { careerCopy, topics, sources } from '../src/career/copy.ts'
import { copy } from '../src/data/copy.ts'
import { parseRoute } from '../src/domain/routes.ts'
import { initial } from '../src/domain/storage.ts'
import { fields } from '../src/domain/model.ts'

const profile = { interests: ['tech'], skills: ['logic', 'write'], minutes: 30, level: 'medium' }
const review = {
  decision: 'completed',
  completeness: 5,
  understanding: 4,
  quality: 4,
  comment: 'Есть оба варианта',
  recommendation: 'Проверь ещё один вариант',
}
const sent = {
  key: 'library-bot',
  id: 'a',
  thread: 'a',
  revision: 1,
  created: '2026-12-12T03:00:00Z',
  answer: 'Есть две кнопки поиска и продления книг',
  feedback: null,
  consent: false,
  pilot: false,
  confirmed: false,
}
const one = (feedback) => ({ drafts: {}, rounds: [{ ...sent, feedback }] })
test('Без данных нет вымышленных навыков. Изменение профиля перестраивает маршрут', () => {
  const start = career(empty, null, false)
  assert.deepEqual(start.next, [])
  assert.deepEqual(start.evidence, [])
  assert.deepEqual(start.directions, [])
  const tech = career(empty, profile, false)
  assert.equal(tech.next[0].task.id, 'library-bot')
  assert.equal(tech.next[0].score, 100)
  assert.equal(tech.evidence.length, 0)
  const other = career(empty, { ...profile, interests: ['eco'], minutes: 15 }, false)
  assert.ok(other.next.every((m) => m.minutes <= 15 && m.interest === 'eco'))
  assert.notEqual(other.next[0].task.id, tech.next[0].task.id)
})
test('Приоритет у доработки, затем у черновика. Слабый критерий меняет совет', () => {
  const data = one({ ...review, decision: 'revise', quality: 2 })
  data.drafts['rain-tank'] = newDraft()
  const p = career(data, profile, false)
  assert.equal(p.resume.key, sent.key)
  assert.equal(p.weakest, 'quality')
  assert.equal(p.done.length, 0)
  assert.equal(p.evidence.length, 2)
  assert.equal(p.proven.length, 0)
  assert.ok(!p.next.some((m) => ['library-bot', 'rain-tank'].includes(m.task.id)))
  assert.equal(career({ ...data, rounds: [] }, profile, false).evidence.length, 0)
})
test('Демо, старый отзыв и одни оценки не подтверждают навык. Доступен только отмеченный навык пробы', () => {
  const data = one({ ...review, endorsed: ['plan', 'logic'] })
  assert.deepEqual(career(data, profile, false).proven, [])
  assert.deepEqual(career(one(review), profile, true).proven, [])
  assert.deepEqual(career(one(null), profile, true).proven, [])
  assert.deepEqual(career(data, profile, true).proven, ['plan'])
  assert.deepEqual(career(restore(JSON.stringify(data), true), profile, true).proven, [])
  assert.throws(() => reviewLocal(one(null), 'a', { ...review, endorsed: ['logic'] }))
})
test('Обе версии и доработка хранят историю, но не удваивают прогресс направления', () => {
  const data = one({ ...review, decision: 'revise' })
  data.rounds.push(
    { ...sent, id: 'b', revision: 2, feedback: review, created: '2026-12-13T04:00:00Z' },
    { ...sent, id: 'c', thread: 'c', key: 'library-bot/short', feedback: review },
  )
  const p = career(data, null, true)
  assert.equal(p.reviews.length, 3)
  assert.equal(p.doneIds.length, 1)
  assert.equal(p.progress[0].count, 1)
  assert.equal(p.reviews[0].id, 'b')
  assert.ok(p.next.length > 0)
  assert.ok(!p.next.some((m) => m.task.id === 'library-bot'))
})
test('Реестр изолирован от демо. Валидация публикации и SQL без секретов', () => {
  // Изолированная техническая фикстура. Не попадает в реестр приложения.
  const fixture = {
    ...examples[0],
    mode: 'partner',
    id: 'org-test-fixture',
    organizationStatus: 'verified',
    organization: {
      name: { ru: 'ТЕСТ', kk: 'СЫНАҚ' },
      source: 'https://example.invalid',
      verifiedOn: '2020-01-01',
    },
  }
  assert.deepEqual(catalogFor(false, [fixture]), examples)
  assert.equal(
    catalogFor(true, [{ ...fixture, organizationStatus: 'unconfirmed' }]).length,
    examples.length,
  )
  assert.equal(catalogFor(true, [fixture]).length, examples.length + 1)
  assert.ok(!partners.includes(fixture))
  assert.match(prepare(fixture), /array\['plan','research'\]/)
  assert.throws(() => catalogFor(true, [fixture, fixture]))
  for (const bad of [
    { safety: { ...fixture.safety, interaction: 'direct' } },
    { organization: { ...fixture.organization, source: 'javascript:alert(1)' } },
    { id: "org-x'" },
    { content: { ...fixture.content, kk: { ...fixture.content.kk, title: 't.me/test' } } },
  ]) {
    assert.throws(() => prepare({ ...fixture, ...bad }))
  }
})
test('Локали, образовательные темы, адреса и поля всех заданий', () => {
  function pair(a, b) {
    if (typeof a === 'string') {
      assert.ok(a.trim() && typeof b === 'string' && b.trim())
      return
    }
    assert.deepEqual(Object.keys(a), Object.keys(b))
    for (const k of Object.keys(a)) pair(a[k], b[k])
  }
  pair(copy.ru, copy.kk)
  pair(careerCopy.ru, careerCopy.kk)
  pair(topics.ru, topics.kk)
  for (const f of fields) assert.equal(topics.kk[f].length, 2)
  for (const t of examples) pair(t.content.ru, t.content.kk)
  for (const s of Object.values(sources))
    assert.ok(s.code && s.kk && s.ru && s.source.includes('wku.edu.kz/'))
  for (const tab of ['passport', 'roadmap'])
    assert.deepEqual(parseRoute('#/works/' + tab, initial), { kind: 'works', tab })
})
