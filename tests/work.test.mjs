import { test } from 'node:test'
import assert from 'node:assert/strict'
import { examples } from '../src/data/tasks.ts'
import {
  describe,
  newDraft,
  last,
  canSubmit,
  validDraft,
  validFeedback,
  restore,
  progress,
  statistics,
  stateOf,
  publishLocal,
  reviewLocal,
  latest,
  contacts,
} from '../src/domain/work.ts'
const key = 'library-bot'
const answer = 'Кнопка «Поиск» предлагает ввести название книги, а «Продлить» выбирает новую дату.'
const ready = { ...newDraft(), answer, checked: [0, 1, 2] }
const work = { rounds: [], drafts: { [key]: ready } }
const feedback = {
  decision: 'revise',
  completeness: 3,
  understanding: 5,
  quality: 4,
  comment: 'Понятны обе команды.',
  recommendation: 'Добавь возврат в главное меню.',
}
const submitted = () => publishLocal(work, key, false, 'a')

test('Все варианты содержат столько критериев, сколько шагов. Неизвестный адрес не принимается', () => {
  for (const task of examples) {
    assert.equal(describe(task.id).count, task.content.kk.extra ? 3 : 2)
    if (task.content.ru.extra) assert.equal(describe(task.id + '/short').count, 2)
    else assert.equal(describe(task.id + '/short'), null)
  }
  assert.equal(describe('__proto__'), null)
  assert.equal(canSubmit('missing', ready), false)
})
test('Прогресс и шесть состояний, отправка, исправление и окончательное решение', () => {
  assert.equal(stateOf(), 'available')
  assert.equal(stateOf(newDraft()), 'started')
  assert.equal(stateOf({ ...newDraft(), step: 1 }), 'active')
  assert.equal(progress(key, { ...ready, checked: [0] }), 50)
  assert.equal(progress(key, ready), 100)
  const pending = submitted()
  const prev = last(pending.rounds, key)
  assert.equal(stateOf(undefined, prev), 'submitted')
  assert.equal(work.drafts[key].answer, answer)
  assert.equal(pending.drafts[key], undefined)
  assert.equal(canSubmit(key, ready, prev), false)
  const returned = reviewLocal(pending, 'a', feedback)
  const prior = last(returned.rounds, key)
  const draft = newDraft(prior)
  assert.equal(draft.revision, 2)
  assert.equal(draft.answer, answer)
  assert.equal(stateOf(draft, prior), 'revise')
  assert.equal(canSubmit(key, draft, prior), false)
  const edited = {
    ...draft,
    answer: answer + ' У каждой ветки есть кнопка «Назад».',
    checked: [0, 1, 2],
  }
  assert.equal(stateOf(edited, prior), 'active')
  const second = publishLocal({ ...returned, drafts: { [key]: edited } }, key, false, 'b')
  assert.equal(second.rounds[1].answer, answer)
  assert.equal(latest(second.rounds).length, 1)
  const final = reviewLocal(second, 'b', { ...feedback, decision: 'completed' })
  const row = last(final.rounds, key)
  assert.equal(stateOf(undefined, row), 'completed')
  assert.equal(canSubmit(key, { ...edited, revision: 3 }, row), false)
  assert.deepEqual(statistics(final, false), {
    started: 1,
    submitted: 1,
    completed: 1,
    feedback: 2,
    confirmed: 0,
  })
})
test('Защита от повторной отправки и подмены отзыва', () => {
  const current = submitted()
  assert.throws(() => publishLocal({ ...current, drafts: work.drafts }, key, false, 'b'))
  assert.throws(() => reviewLocal(current, 'x', feedback))
  assert.throws(() => reviewLocal(reviewLocal(current, 'a', feedback), 'a', feedback))
  for (const bad of [
    { decision: 'ok' },
    { quality: 0 },
    { completeness: 6 },
    { understanding: 1.1 },
    { comment: 'ok' },
    { recommendation: 't.me/hello' },
  ])
    assert.equal(validFeedback({ ...feedback, ...bad }), false)
})
test('Пустой ответ, известные форматы контактов и неполный список отклоняются', () => {
  for (const v of [
    'name@example.kz',
    '+7 (000) 000-00-00',
    'https://example.org',
    't.me/example',
    'www.example',
    'test.kz',
  ])
    assert.equal(contacts(v), true)
  for (const bad of [
    { answer: ' '.repeat(42) },
    { answer: answer + ' 000000000' },
    { answer: 'я'.repeat(3001) },
    { checked: [1, 1, 2] },
    { checked: [0, 2] },
    { step: 4 },
    { revision: 2 },
  ]) {
    assert.equal(canSubmit(key, { ...ready, ...bad }), false)
  }
  assert.equal(validDraft(key, { ...ready, checked: [1, 2, 99] }), false)
  assert.equal(canSubmit(key + '/short', { ...ready, checked: [0, 1] }), true)
})
test('Восстановление локальных данных. Серверная история никогда не берётся из браузера', () => {
  const original = submitted()
  const raw = JSON.stringify({ ...original, drafts: { [key]: ready, typo: ready } })
  assert.deepEqual(restore(raw, true), work)
  assert.deepEqual(restore(raw, false), { ...original, drafts: work.drafts })
  assert.deepEqual(restore(null, false), { drafts: {}, rounds: [] })
})
test('Демо, черновик и модерация не подтверждают взаимодействие. Ученик и версия учитываются корректно', () => {
  const sample = submitted().rounds[0]
  const approved = { ...sample, consent: true, pilot: true, confirmed: true }
  const data = {
    drafts: { [key + '/short']: newDraft() },
    rounds: [approved, { ...approved, revision: 2, id: 'b' }],
  }
  assert.equal(statistics(data, false).confirmed, 0)
  assert.equal(statistics(data, true).confirmed, 1)
  assert.equal(statistics(data, true).started, 1)
  assert.equal(statistics(restore(JSON.stringify(data), false), true).confirmed, 0)
  for (const flag of ['consent', 'pilot', 'confirmed'])
    assert.equal(statistics({ drafts: {}, rounds: [{ ...approved, [flag]: false }] }, true).confirmed, 0)
  assert.equal(latest([...data.rounds, { ...sample, thread: 'other' }]).length, 2)
})
