import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { database } from './database.mjs'
import { examples } from '../src/data/tasks.ts'
test('Миграция сохраняет старые отзывы. Подтверждение возможно только при приёмке назначенным педагогом', async (t) => {
  const { db, id, switchUser } = await database(t)
  await db.exec(`insert into auth.users values ('${id(1)}'),('${id(2)}'),('${id(3)}'),('${id(4)}');
 insert into qadam_private.curators(id) values ('${id(3)}'),('${id(4)}');
 update qadam_tasks set curator_id='${id(3)}',enabled=true;`)
  await switchUser(1, true)
  const submit = async (key) =>
    (
      await db.query(
        "select qadam_submit($1,'Учебное решение с объяснением выбора',1,array[0,1],false) as id",
        [key],
      )
    ).rows[0].id
  const old = await submit('city-video')
  const now = await submit('library-bot/short')
  await switchUser(3, false)
  await db.query("select qadam_review($1,'completed',5,5,5,'Отлично','Продолжай практику')", [old])
  const prior = (await db.query('select qadam_feed() as data')).rows[0].data
  const sql = readFileSync('supabase/migrations/004_skill_evidence.sql', 'utf8')
  await db.exec('reset role')
  for (let i = 0; i < 2; i++) await db.exec(sql)
  const map = (await db.query('select * from qadam_private.skill_map')).rows
  for (const task of examples)
    assert.deepEqual(map.find((m) => m.task_id === task.id).allowed, task.develops)
  const feed = async () => (await db.query('select qadam_feed_v4() as data')).rows[0].data
  const mark = (skills = ['plan'], decision = 'completed') =>
    db.query("select qadam_review_skills($1,$2,4,5,4,'Хорошо','Проверь вторую кнопку',$3)", [
      now,
      decision,
      skills,
    ])
  await db.exec('set role anon')
  await assert.rejects(feed, /permission denied/)
  await switchUser(1, true)
  assert.deepEqual(await feed(), prior)
  await assert.rejects(() => mark(), /review_forbidden/)
  await assert.rejects(
    () => db.exec('insert into qadam_skill_evidence default values'),
    /permission denied/,
  )
  await switchUser(4, false)
  await assert.rejects(() => mark(), /review_forbidden/)
  await switchUser(3, false)
  await assert.rejects(() => mark(['plan'], 'revise'), /invalid_skills/)
  for (const bad of [['draw'], ['plan', 'plan'], [null], [], ['bad']])
    await assert.rejects(() => mark(bad), /invalid_skills/)
  assert.deepEqual(await feed(), prior)
  await mark()
  await assert.rejects(() => mark(), /duplicate key/)
  await switchUser(2, true)
  assert.deepEqual(await feed(), [])
  assert.equal((await db.query('select skills from qadam_skill_evidence')).rows.length, 0)
  await switchUser(1, true)
  const data = await feed()
  assert.deepEqual(data.find((x) => x.id === now).feedback.endorsed, ['plan'])
  assert.equal(data.find((x) => x.id === old).feedback.endorsed, undefined)
  await switchUser(4, false)
  assert.deepEqual(await feed(), [])
  await db.exec('reset role; update qadam_private.curators set active=false')
  await switchUser(3, false)
  assert.deepEqual(await feed(), [])
})

test('Регистрация пробы. Генератор требует активных куратора и организации, не перезаписывает ID', async (t) => {
  const { prepare } = await import('../scripts/partner.mjs')
  const { db, id } = await database(t)
  // Тестовые значения остаются в изолированной БД и не публикуются.
  const task = {
    ...examples[0],
    mode: 'partner',
    id: 'org-sql-test',
    organizationStatus: 'verified',
    organization: {
      name: { ru: 'ТЕСТ', kk: 'СЫНАҚ' },
      source: 'https://example.invalid',
      verifiedOn: '2020-01-01',
    },
  }
  const sql = prepare(task).replace('<CURATOR_UUID>', id(1)).replace('<ORGANIZATION_UUID>', id(2))
  await assert.rejects(() => db.exec(sql), /Check curator/)
  await db.exec('rollback')
  await db.exec(`insert into auth.users values ('${id(1)}');
 insert into qadam_private.curators(id) values ('${id(1)}');
 insert into qadam_private.organizations(id,registry_code) values ('${id(2)}','TEST-ONLY');`)
  await db.exec(readFileSync('supabase/migrations/004_skill_evidence.sql', 'utf8'))
  await db.exec(sql)
  const row = (
    await db.query(
      'select t.enabled,t.full_checks,t.curator_id,t.organization_id,m.allowed from qadam_tasks t join qadam_private.skill_map m on m.task_id=t.id where t.id=$1',
      [task.id],
    )
  ).rows[0]
  assert.deepEqual(row, {
    enabled: true,
    curator_id: id(1),
    organization_id: id(2),
    full_checks: 3,
    allowed: ['plan', 'research'],
  })
  await assert.rejects(() => db.exec(sql), /duplicate key/)
  await db.exec('rollback')
})
