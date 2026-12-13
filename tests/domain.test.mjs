import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fields, skills, times, toggle, complete, emptyDraft, nextStep } from '../src/domain/model.ts'
import { parseRoute } from '../src/domain/routes.ts'
import { decode, initial } from '../src/domain/storage.ts'
import { evaluate, rank, recommend } from '../src/domain/match.ts'
import { examples } from '../src/data/tasks.ts'
import { copy } from '../src/data/copy.ts'

const profile = { interests: ['design', 'media'], skills: ['write'], minutes: 15 }

test('Нельзя выбрать больше трёх направлений, можно отменить выбор', () => {
  const three = ['design', 'tech', 'media']
  assert.deepEqual(toggle(three, 'city'), three)
  assert.deepEqual(toggle(three, 'tech'), ['design', 'media'])
  assert.deepEqual(three, ['design', 'tech', 'media'])
})

test('Пустой ответ отличается от осознанного пропуска навыков', () => {
  assert.equal(complete(emptyDraft()), null)
  assert.equal(complete({ ...profile, skills: null }), null)
  assert.ok(complete({ ...profile, skills: [] }))
  assert.equal(nextStep({ ...profile, skills: [] }), 'time')
})

test('Прямая ссылка не позволяет пропустить обязательные шаги', () => {
  assert.equal(parseRoute('#/results', initial).step, 'interests')
  const draft = { ...profile, skills: null, minutes: null }
  assert.equal(parseRoute('#/onboarding/time', { ...initial, draft }).step, 'skills')
  assert.equal(parseRoute('#/results', { ...initial, profile }).kind, 'results')
  assert.equal(parseRoute('#/unknown', initial).section, 'home')
})

test('Хранилище восстанавливает лишь допустимые варианты без сторонних полей', () => {
  const source = {
    language: 'kk',
    profile: { ...profile, unknown: true },
    draft: emptyDraft(),
    other: 1,
  }
  assert.deepEqual(decode(JSON.stringify(source)), {
    favorites: [],
    language: 'kk',
    draft: emptyDraft(),
    profile,
  })
  for (const value of [null, '{', 'null', '42', '{"language":"other"}'])
    assert.deepEqual(decode(value), initial)
  for (const bad of [
    { minutes: 5 },
    { interests: ['x'] },
    { interests: ['eco', 'eco'] },
    { interests: fields.slice(0, 4) },
    { skills: [true] },
    { skills: null },
  ]) {
    assert.equal(decode(JSON.stringify({ profile: { ...profile, ...bad } })).profile, null)
  }
})

test('В подборке три места, полная версия и короткий вариант учитываются по-разному', () => {
  const result = recommend(profile, examples)
  assert.deepEqual(
    result.map((m) => m.task.id),
    ['city-video', 'museum-lesson', 'fest-poster'],
  )
  assert.deepEqual(
    result.map((m) => m.score),
    [68, 48, 40],
  )
  assert.deepEqual(result[0].matched, ['write'])
  assert.equal(result[2].compact, true)
  assert.equal(result[2].minutes, 15)
})

test('Каждое направление и каждый лимит времени дают выполнимую пробу на двух языках', () => {
  assert.equal(new Set(examples.map((task) => task.id)).size, examples.length)
  for (const field of fields) {
    for (const minutes of times) {
      const result = recommend({ interests: [field], skills: [], minutes }, examples)
      assert.equal(result.length, 3)
      for (const item of result) {
        assert.ok(item.minutes <= minutes)
        assert.equal(item.task.mode, 'demo')
        assert.ok(item.task.skills.every((skill) => skills.includes(skill)))
        for (const lang of ['ru', 'kk']) {
          const content = item.task.content[lang]
          assert.ok(content.title && content.role && content.start && content.result)
          if (item.task.minutes > 15) assert.ok(content.extra)
          assert.ok(copy[lang].fields[field])
        }
      }
    }
  }
})

import { defaults, selectTasks } from '../src/domain/catalog.ts'
import { isEligible } from '../src/domain/safety.ts'
const bot = examples.find((t) => t.id === 'library-bot')
const ideal = { interests: ['tech'], skills: ['logic', 'write'], level: 'medium', minutes: 30 }

test('Полное совпадение — 100. Дополнительные интересы не снижают результат', () => {
  const result = evaluate({ ...ideal, interests: ['media', 'tech'] }, bot)
  assert.equal(result.score, 100)
  assert.deepEqual(result.points, { interests: 40, skills: 25, level: 20, time: 15 })
  assert.equal(result.interest, 'tech')
  assert.equal(result.compact, false)
})

test('Частичное совпадение — смежное направление, один из двух навыков, соседняя сложность', () => {
  const result = evaluate(
    { interests: ['education'], skills: ['write'], level: 'easy', minutes: 15 },
    bot,
  )
  assert.equal(result.score, 43)
  assert.deepEqual(result.points, { interests: 20, skills: 13, level: 10, time: 0 })
  assert.equal(result.compact, true)
})

test('При полном несовпадении оценка равна нулю и нет фиктивной рекомендации', () => {
  const other = { interests: ['media'], skills: ['numbers'], level: 'easy', minutes: 15 }
  const box = examples.find((t) => t.id === 'book-box')
  assert.equal(evaluate(other, box).score, 0)
  assert.deepEqual(recommend(other, [box]), [])
})

test('Пустой и неполный профиль не создают баллы за отсутствующие ответы', () => {
  for (const p of [null, {}, emptyDraft(), undefined]) {
    assert.equal(evaluate(p, bot).score, 0)
    assert.deepEqual(recommend(p, examples), [])
  }
  assert.equal(evaluate({ interests: ['tech'] }, bot).score, 40)
  assert.equal(evaluate({ ...ideal, skills: [] }, bot).score, 75)
  assert.equal(evaluate({ ...ideal, level: undefined }, bot).score, 80)
})

test('Равные баллы — порядок интересов, длительность и ID, независимо от порядка массива', () => {
  const tie = [
    { ...bot, id: 'b' },
    { ...bot, id: 'a' },
    { ...bot, id: 'c', minutes: 15 },
    { ...bot, id: 'd', field: 'design', interests: ['design'] },
  ]
  const p = { ...ideal, interests: ['design', 'tech'] }
  for (const data of [tie, [...tie].reverse()]) {
    assert.deepEqual(
      rank(p, data).map((m) => m.task.id),
      ['d', 'c', 'a', 'b'],
    )
  }
  assert.equal(tie[0].id, 'b')
})
test('Пересчёт при смене интересов, навыков, уровня и времени без мутации профиля', () => {
  const before = JSON.stringify(ideal)
  assert.equal(recommend(ideal, examples)[0].task.id, 'library-bot')
  assert.equal(
    recommend({ ...ideal, interests: ['engineering'], skills: ['numbers', 'logic'] }, examples)[0].task
      .id,
    'rain-tank',
  )
  assert.equal(evaluate({ ...ideal, minutes: 15 }, bot).score, 85)
  assert.equal(evaluate({ ...ideal, level: 'easy' }, bot).score, 90)
  assert.equal(JSON.stringify(ideal), before)
})

test('Любое нарушение безопасности блокирует даже совпадение на 100 баллов', () => {
  const cases = [
    { interaction: 'direct' },
    { minAge: 16 },
    { maxAge: 16 },
    { personalData: true },
    { educational: false },
  ]
  for (const patch of cases) {
    const unsafe = { ...bot, safety: { ...bot.safety, ...patch } }
    assert.equal(isEligible(unsafe), false)
    assert.equal(evaluate(ideal, unsafe), null)
    assert.deepEqual(recommend(ideal, [unsafe]), [])
    assert.deepEqual(selectTasks([unsafe], ideal, defaults, 'ru', [unsafe.id]), [])
  }
  assert.equal(evaluate(ideal, { ...bot, safety: undefined }), null)
  assert.equal(evaluate(ideal, { ...bot, organizationStatus: 'verified' }), null)
})

test('Недостаток времени без короткого сценария исключает пробу, жёсткий фильтр всегда смотрит полную длительность', () => {
  const noShort = { ...bot, content: { ...bot.content, ru: { ...bot.content.ru, extra: undefined } } }
  assert.deepEqual(recommend({ ...ideal, minutes: 15 }, [noShort]), [])
  assert.deepEqual(selectTasks([bot], ideal, { ...defaults, time: 15 }, 'ru', []), [])
  assert.deepEqual(
    selectTasks(examples, ideal, { ...defaults, field: 'design', time: 15 }, 'ru', []),
    [],
  )
})
test('Все 12 заданий покрывают восемь направлений, две локали и критерии', () => {
  assert.equal(examples.length, 12)
  assert.equal(fields.length, 8)
  assert.deepEqual(new Set(examples.map((t) => t.field)), new Set(fields))
  for (const task of examples) {
    assert.ok(isEligible(task))
    assert.ok(task.interests.includes(task.field))
    assert.ok(task.skills.length > 0 && task.develops.length > 0)
    for (const locale of ['ru', 'kk']) {
      const c = task.content[locale]
      assert.ok(c.description && c.prepare && c.local && c.result && c.start && c.criteria.length >= 2)
      if (task.minutes > 15) assert.ok(c.extra && c.extraCheck)
    }
  }
})
test('Поиск по описанию и названию, избранное и сортировка по индексу', () => {
  const search = (opts, lang = 'ru') =>
    selectTasks(examples, ideal, { ...defaults, ...opts }, lang, [bot.id])
  assert.equal(search({ query: '  ДИАЛОГА   книг ' })[0].task.id, bot.id)
  assert.equal(search({ query: 'чат бот' })[0].task.id, bot.id)
  assert.equal(search({ query: 'кітапханаға' }, 'kk')[0].task.id, bot.id)
  assert.deepEqual(
    search({ favoritesOnly: true }).map((m) => m.task.id),
    [bot.id],
  )
  const scores = search({}).map((m) => m.score)
  assert.equal(scores[0], 100)
  assert.deepEqual(
    scores,
    [...scores].sort((a, b) => b - a),
  )
})
test('Старый профиль читается, чужие поля и некорректные ID не сохраняются', () => {
  const recovered = decode(
    JSON.stringify({
      profile: { ...profile, level: 'bad' },
      favorites: ['bad', bot.id, bot.id, 0],
      other: 'skip',
    }),
  )
  assert.deepEqual(recovered, { ...initial, profile, favorites: [bot.id] })
})
test('Прямые маршруты каталога, пробы и старых примеров', () => {
  assert.equal(parseRoute('#/catalog', initial).kind, 'catalog')
  assert.equal(parseRoute('#/tasks', initial).section, 'tasks')
  assert.deepEqual(parseRoute('#/tasks/library-bot/short/start', initial), {
    kind: 'task',
    id: 'library-bot',
    compact: true,
    started: true,
  })
  assert.equal(parseRoute('#/tasks/x/other', initial).kind, 'unavailable')
})

test('Все допустимые наборы интересов и уровней дают три разных результата с индексами 0–100', () => {
  const sets = fields.flatMap((a, i) => [
    [a],
    ...fields.slice(i + 1).flatMap((b, j) => [[a, b], ...fields.slice(i + j + 2).map((c) => [a, b, c])]),
  ])
  assert.equal(sets.length, 92)
  for (const interests of sets)
    for (const minutes of times)
      for (const level of [undefined, 'easy', 'medium', 'advanced']) {
        for (const selected of [[], ['logic'], ['draw', 'research', 'write']]) {
          const top = recommend({ interests, minutes, level, skills: selected }, examples)
          assert.equal(new Set(top.map((m) => m.task.id)).size, 3)
          for (const [i, m] of top.entries()) {
            assert.ok(Number.isInteger(m.score) && m.score >= 0 && m.score <= 100)
            assert.equal(
              m.score,
              Object.values(m.points).reduce((a, b) => a + b, 0),
            )
            assert.ok(m.minutes <= minutes)
            if (i) assert.ok(m.score <= top[i - 1].score)
          }
        }
      }
})
