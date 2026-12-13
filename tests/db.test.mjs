import { test } from 'node:test'
import assert from 'node:assert/strict'
import { database } from './database.mjs'
import { examples } from '../src/data/tasks.ts'

test('PostgreSQL: RLS, задания, роли, защита попыток и подтверждений', async (t) => {
  const { db, id, switchUser } = await database(t)
  const feed = async () => (await db.query('select public.qadam_feed() as val')).rows[0].val
  const submit = (n, consent = true) =>
    db.query('select qadam_submit($1,$2,$3,$4,$5) as id', [
      'library-bot',
      'Учебный ответ о кнопках в диалоге библиотеки',
      n,
      [0, 1, 2],
      consent,
    ])
  const review = (uid, decision, score = 4) =>
    db.query('select qadam_review($1,$2,$3,4,5,$4,$5)', [
      uid,
      decision,
      score,
      'Указаны обе команды',
      'Уточни текст приветствия',
    ])
  const prepare = (uid) =>
    db.query('select qadam_prepare($1,$2)', [
      uid,
      'Обобщённая схема из двух ветвей без сведений об авторе',
    ])
  const all = (await db.query('select id,full_checks from qadam_tasks')).rows
  assert.equal(all.length, examples.length)
  for (const task of examples)
    assert.equal(all.find((row) => row.id === task.id)?.full_checks, task.content.ru.extra ? 3 : 2)
  await db.exec(`insert into auth.users values ('${id(1)}'),('${id(2)}'),('${id(3)}'),('${id(4)}'),('${id(5)}');
 insert into qadam_private.curators(id) values ('${id(3)}'),('${id(4)}');
 set role anon;`)
  await assert.rejects(feed, /permission denied/)
  await switchUser(1, true)
  await assert.rejects(() => submit(1), /task_closed/)
  await db.exec(
    `reset role;update qadam_tasks set enabled=true,curator_id='${id(3)}';set role authenticated`,
  )
  await assert.rejects(
    () =>
      db.query(
        "select qadam_submit('library-bot','Контакты для связи 87011234567',1,array[0,1,2],false)",
      ),
    /invalid_answer/,
  )
  await assert.rejects(
    () =>
      db.query(
        "select qadam_submit('library-bot','Достаточно длинный ответ для проверки',1,array[0,1],false)",
      ),
    /invalid_answer/,
  )
  const first = (await submit(1)).rows[0].id
  assert.equal((await feed()).length, 1)
  await assert.rejects(() => submit(1), /revision_conflict/)
  await assert.rejects(() => submit(2), /revision_conflict/)
  await assert.rejects(() => review(first, 'completed'), /review_forbidden/)
  await assert.rejects(() => db.exec('delete from qadam_attempts'), /permission denied/)
  await assert.rejects(() => db.exec('select owner_id from qadam_attempts'), /permission denied/)
  await assert.rejects(() => db.exec('update qadam_tasks set enabled=false'), /permission denied/)
  await switchUser(2, true)
  assert.equal((await feed()).length, 0)
  await switchUser(5, false)
  assert.deepEqual(await feed(), [])
  await assert.rejects(() => submit(1), /student_only/)
  await assert.rejects(() => review(first, 'completed'), /review_forbidden/)
  await switchUser(4, false)
  assert.deepEqual(await feed(), [])
  await assert.rejects(() => review(first, 'completed'), /review_forbidden/)
  await switchUser(3, false)
  assert.equal((await feed()).length, 1)
  await assert.rejects(() => prepare(first), /review_forbidden/)
  await assert.rejects(() => review(first, 'completed', 6), /check constraint/)
  await review(first, 'revise')
  await assert.rejects(() => review(first, 'completed'), /duplicate key/)
  await db.exec(`reset role;insert into qadam_private.organizations(id,registry_code) values('${id(5)}','TEST-ONLY');
 update qadam_tasks set organization_id='${id(5)}';`)
  await switchUser(1, true)
  assert.equal((await feed())[0].feedback.decision, 'revise')
  const second = (await submit(2)).rows[0].id
  await switchUser(2, true)
  const denied = (await submit(1, false)).rows[0].id
  await switchUser(3, false)
  await assert.rejects(() => prepare(denied), /review_forbidden/)
  await prepare(second)
  await review(second, 'completed')
  assert.ok((await feed()).every((r) => r.confirmed === false))
  await assert.rejects(
    () => db.exec('insert into qadam_confirmations default values'),
    /permission denied/,
  )
  await db.exec(
    `reset role;insert into qadam_confirmations(attempt_id,evidence_code) values('${second}','TEST-ONLY');update qadam_private.curators set active=false;`,
  )
  await switchUser(3, false)
  assert.deepEqual(await feed(), [])
  await assert.rejects(() => review(denied, 'completed'), /review_forbidden/)
  await switchUser(1, true)
  const rows = await feed()
  assert.equal(rows.length, 2)
  assert.equal(rows[0].feedback.decision, 'completed')
  assert.equal(rows[0].confirmed, true)
  assert.equal(rows[0].thread, rows[1].thread)
  assert.equal(rows[1].pilot, false)
})
