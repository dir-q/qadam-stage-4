-- QADAM 0.4. Run after the unchanged 0.3 schema. No backfill of earlier reviews.
begin;

-- Authoritative per-task list. Future tasks are registered by the administrator.
create table if not exists qadam_private.skill_map(
 task_id text primary key references public.qadam_tasks(id) on delete cascade,
 allowed text[] not null check (
   cardinality(allowed) between 1 and 6
   and allowed <@ array['logic','draw','write','research','numbers','plan']::text[]
 )
);
alter table qadam_private.skill_map enable row level security;
revoke all on qadam_private.skill_map from public,anon,authenticated;

insert into qadam_private.skill_map(task_id,allowed)
select t.id,m.skills from public.qadam_tasks t join (values
 ('library-bot',array['plan','research']),
 ('fest-poster',array['write','research']),
 ('city-video',array['draw','research']),
 ('reading-space',array['numbers','plan']),
 ('river-cleanup',array['draw','plan']),
 ('fair-budget',array['logic','research']),
 ('rain-tank',array['research','plan']),
 ('book-box',array['numbers','plan']),
 ('museum-lesson',array['plan','draw']),
 ('ticket-test',array['write','numbers']),
 ('sign-kit',array['logic','write']),
 ('shade-route',array['research','logic'])
) m(id,skills) on t.id=m.id on conflict (task_id) do nothing;

create table if not exists public.qadam_skill_evidence(
 attempt_id uuid primary key references public.qadam_feedback(attempt_id) on delete cascade,
 skills text[] not null check (cardinality(skills) between 1 and 6)
);
alter table public.qadam_skill_evidence enable row level security;
revoke all on public.qadam_skill_evidence from public,anon,authenticated;
grant select(attempt_id,skills) on public.qadam_skill_evidence to authenticated;
do $$
begin
 if not exists (select from pg_policies where schemaname='public' and tablename='qadam_skill_evidence'
   and policyname='qadam_skill_read') then
   create policy qadam_skill_read on public.qadam_skill_evidence for select to authenticated
   using (exists(select from public.qadam_attempts a where a.id=qadam_skill_evidence.attempt_id));
 end if;
end $$;

-- One transaction. The existing function authenticates the assigned teacher
-- and enforces the one-decision rule. A validation failure rolls it back.
create or replace function public.qadam_review_skills(p_id uuid,p_decision text,p_completeness integer,
 p_understanding integer,p_quality integer,p_comment text,p_recommendation text,p_skills text[])
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_decision is distinct from 'completed' or p_skills is null or
  cardinality(p_skills) not between 1 and 6 or array_ndims(p_skills)<>1 then
  raise exception 'invalid_skills';
 end if;
 perform public.qadam_review(p_id,p_decision,p_completeness,p_understanding,p_quality,p_comment,p_recommendation);
 if cardinality(p_skills)<>(select count(distinct v) from unnest(p_skills) v)
   or not exists(select from public.qadam_attempts a join qadam_private.skill_map m on a.task_id=m.task_id
    where a.id=p_id and p_skills <@ m.allowed)
 then raise exception 'invalid_skills'; end if;
 insert into public.qadam_skill_evidence(attempt_id,skills) values(p_id,p_skills);
end $$;

-- Preserve the existing JSON contract for old clients. Read with caller RLS.
create or replace function public.qadam_feed_v4() returns jsonb
language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(
   case when e.skills is null then r.item
        else jsonb_set(r.item,'{feedback,endorsed}',to_jsonb(e.skills)) end
   order by r.ord),'[]'::jsonb)
 from jsonb_array_elements(public.qadam_feed()) with ordinality as r(item,ord)
 left join public.qadam_skill_evidence e on e.attempt_id=(r.item->>'id')::uuid
$$;

revoke execute on function public.qadam_review_skills(uuid,text,integer,integer,integer,text,text,text[]),
 public.qadam_feed_v4() from public,anon,authenticated;
grant execute on function public.qadam_review_skills(uuid,text,integer,integer,integer,text,text,text[]),
 public.qadam_feed_v4() to authenticated;
notify pgrst, 'reload schema';
commit;
