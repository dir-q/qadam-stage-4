// Подготовка SQL без подключения к рабочей БД и без ключей.
import { partners } from '../src/data/partners.ts'
import { catalogFor } from '../src/data/trials.ts'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
export function prepare(task) {
  const published = catalogFor(true, [task])
  if (!published.includes(task)) throw Error('Задание не подтверждено')
  // В SQL попадают только проверенные идентификаторы и коды из закрытого набора.
  const count = task.content.ru.extra ? 3 : 2
  const skills = task.develops.map((s) => "'" + s + "'").join(',')
  return `begin;
do $$
declare
  teacher uuid := '<CURATOR_UUID>'::uuid;
  org uuid := '<ORGANIZATION_UUID>'::uuid;
begin
 if not exists(select from qadam_private.curators where id=teacher and active)
    or not exists(select from qadam_private.organizations where id=org and active)
 then raise exception 'Check curator and organization'; end if;
 insert into public.qadam_tasks(id,full_checks,enabled,curator_id,organization_id)
 values ('${task.id}',${count},true,teacher,org);
 insert into qadam_private.skill_map(task_id,allowed)
 values ('${task.id}',array[${skills}]);
end $$;
commit;`
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  catalogFor(true, partners)
  const id = process.argv[2]
  if (!id) console.log('Проверено записей в реестре:', partners.length)
  else {
    const task = partners.find((p) => p.id === id)
    if (!task) throw Error('Нет задания с таким ID')
    console.log(prepare(task))
  }
}
