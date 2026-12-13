import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
export async function database(t) {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`create role anon; create role authenticated;
 create schema auth; grant usage on schema auth to authenticated,anon;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid',true)::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select current_setting('test.jwt',true)::jsonb$$;`)
  try {
    await db.exec(readFileSync('supabase/schema.sql', 'utf8'))
  } catch (e) {
    throw Error(e.message + ' pos ' + e.position + ' ' + e.where)
  }
  const id = (n) => '00000000-0000-4000-8000-00000000000' + n
  const switchUser = async (n, isStudent) =>
    db.exec(
      `reset role; set test.uid='${id(n)}';set test.jwt='{"is_anonymous":${isStudent}}';set role authenticated;`,
    )
  return { db, id, switchUser }
}
