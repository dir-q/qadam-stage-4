-- QADAM 0.3.0 • выполнить один раз в отдельном проекте Supabase через SQL Editor.
begin;
create schema if not exists qadam_private;
revoke all on schema qadam_private from public, anon, authenticated;

-- Только администратор проекта вручную назначает проверенных взрослых и организации.
create table qadam_private.curators(
 id uuid primary key references auth.users on delete cascade,
 active boolean not null default true
);
create table qadam_private.organizations(
 id uuid primary key default gen_random_uuid(),
 registry_code text not null unique check(length(registry_code) between 3 and 64),
 active boolean not null default true
);
create table public.qadam_tasks(
 id text primary key, full_checks int not null check(full_checks in (2,3)),
 curator_id uuid references qadam_private.curators on delete set null,
 organization_id uuid references qadam_private.organizations on delete set null,
 enabled boolean not null default false
);
insert into public.qadam_tasks(id,full_checks) values
 ('library-bot',3),('fest-poster',3),('city-video',2),('reading-space',3),
 ('river-cleanup',3),('fair-budget',2),('rain-tank',3),('book-box',3),
 ('museum-lesson',2),('ticket-test',3),('sign-kit',3),('shade-route',2);

create table public.qadam_attempts(
 id uuid primary key default gen_random_uuid(), thread uuid not null,
 owner_id uuid not null references auth.users on delete cascade,
 task_id text not null references public.qadam_tasks,
 compact boolean not null, revision integer not null check(revision>0),
 answer text not null check(length(answer) between 20 and 3000),
 consent boolean not null default false,
 organization_id uuid references qadam_private.organizations,
 pilot boolean generated always as (organization_id is not null) stored,
 created_at timestamptz not null default now(),
 unique(owner_id,task_id,compact,revision), unique(thread,revision)
);
create index qadam_queue on public.qadam_attempts(task_id,created_at desc);
create table public.qadam_feedback(
 attempt_id uuid primary key references public.qadam_attempts on delete cascade,
 reviewer uuid references auth.users on delete set null,
 decision text not null check(decision in ('completed','revise')),
 completeness smallint not null check(completeness between 1 and 5),
 understanding smallint not null check(understanding between 1 and 5),
 quality smallint not null check(quality between 1 and 5),
 comment text not null check(length(comment) between 5 and 800),
 recommendation text not null check(length(recommendation) between 5 and 800),
 created_at timestamptz not null default now()
);
create table qadam_private.handoffs(
 attempt_id uuid primary key references public.qadam_attempts on delete cascade,
 curator_id uuid references auth.users on delete set null,
 summary text not null check(length(summary) between 20 and 1200),
 prepared_at timestamptz not null default now()
);
-- Администратор отдельно подтверждает состоявшийся разбор по внешнему свидетельству.
create table public.qadam_confirmations(
 attempt_id uuid primary key references qadam_private.handoffs(attempt_id) on delete cascade,
 evidence_code text unique not null check(evidence_code ~ '^[A-Za-z0-9_-]{6,64}$'),
 confirmed_at timestamptz not null default now()
);
alter table public.qadam_tasks enable row level security;
alter table public.qadam_attempts enable row level security;
alter table public.qadam_feedback enable row level security;
alter table public.qadam_confirmations enable row level security;
alter table qadam_private.curators enable row level security;
alter table qadam_private.organizations enable row level security;
alter table qadam_private.handoffs enable row level security;

revoke all on all tables in schema qadam_private from public,anon,authenticated;
revoke all on public.qadam_tasks,public.qadam_attempts,public.qadam_feedback,public.qadam_confirmations from public,anon,authenticated;

create function public.qadam_is_curator() returns boolean language sql stable
security definer set search_path = '' as $$
 select coalesce(auth.jwt()->>'is_anonymous','true')='false'
  and exists(select from qadam_private.curators where id=auth.uid() and active)
$$;
create function qadam_private.assigned(p_task text) returns boolean language sql stable
security definer set search_path = '' as $$
 select public.qadam_is_curator() and exists(select from public.qadam_tasks
   where id=p_task and curator_id=auth.uid() and enabled)
$$;
create function qadam_private.valid_text(s text, lo int, hi int) returns boolean
language sql immutable set search_path = '' as $$
 select coalesce(length(btrim(s,E' \n\r\t')) between lo and hi and length(s)<=hi and
  s !~* '(@|https?:|www\.|t\.me/|([0-9][[:space:]().-]*){9}|(^|[[:space:]])[[:alnum:]-]+\.(kz|com|ru|org|net|me|io)\M)',false)
$$;
create policy qadam_task_assigned on public.qadam_tasks for select to authenticated
 using(qadam_private.assigned(id));
create policy qadam_attempt_read on public.qadam_attempts for select to authenticated
 using((owner_id=(select auth.uid()) and (select auth.jwt()->>'is_anonymous')='true') or qadam_private.assigned(task_id));
create policy qadam_feedback_read on public.qadam_feedback for select to authenticated
 using(exists(select 1 from public.qadam_attempts a where a.id=attempt_id));
create policy qadam_confirmation_read on public.qadam_confirmations for select to authenticated
 using(exists(select 1 from public.qadam_attempts a where a.id=attempt_id));
grant select(id,full_checks,enabled) on public.qadam_tasks to authenticated;
grant select(id,thread,task_id,compact,revision,answer,consent,pilot,created_at) on public.qadam_attempts to authenticated;
grant select(attempt_id,decision,completeness,understanding,quality,comment,recommendation,created_at) on public.qadam_feedback to authenticated;
grant select(attempt_id) on public.qadam_confirmations to authenticated;

-- Чтение в контексте вызывающего пользователя, со всеми ограничениями RLS.
create function public.qadam_feed() returns jsonb language sql stable security invoker set search_path = '' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',a.id,'thread',a.thread,'key',a.task_id||case when a.compact then '/short' else '' end,
  'revision',a.revision,'answer',a.answer,'created',a.created_at,'consent',a.consent,
  'pilot',a.pilot,'confirmed',c.attempt_id is not null,
  'feedback',case when f.attempt_id is not null then jsonb_build_object(
   'decision',f.decision,'completeness',f.completeness,'understanding',f.understanding,
   'quality',f.quality,'comment',f.comment,'recommendation',f.recommendation) end
  ) order by a.created_at desc,a.revision desc),'[]'::jsonb)
 from public.qadam_attempts a left join public.qadam_feedback f on f.attempt_id=a.id
 left join public.qadam_confirmations c on c.attempt_id=a.id
$$;

-- Запись только через RPC. Идентификаторы автора и проверяющего задаёт сервер.
create function public.qadam_submit(p_key text,p_answer text,p_revision integer,p_checks integer[],p_consent boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); task public.qadam_tasks%rowtype; prev public.qadam_attempts%rowtype;
 is_short boolean:=right(p_key,6)='/short'; required_count int; new_id uuid;
begin
 if uid is null or (auth.jwt()->>'is_anonymous') is distinct from 'true'
   or exists(select from qadam_private.curators where id=uid) then raise exception 'student_only'; end if;
 select t.* into task from public.qadam_tasks t join qadam_private.curators v on t.curator_id=v.id
 where t.enabled and v.active and t.id=split_part(p_key,'/',1) for share of t,v;
 if not found or p_key<>(task.id||case when is_short then '/short' else '' end)
   or (is_short and task.full_checks<>3) then raise exception 'task_closed'; end if;
 if task.organization_id is not null and not exists(select from qadam_private.organizations
   where id=task.organization_id and active) then raise exception 'task_closed'; end if;
 required_count:=case when is_short then 2 else task.full_checks end;
 if not qadam_private.valid_text(p_answer,20,3000) or p_consent is null or
   cardinality(p_checks) is distinct from required_count or not
   (p_checks @> array(select generate_series(0,required_count-1))) then raise exception 'invalid_answer'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text||p_key,0));
 select * into prev from public.qadam_attempts where owner_id=uid and task_id=task.id and compact=is_short
   order by revision desc limit 1;
 if p_revision is distinct from coalesce(prev.revision,0)+1 or (prev.id is not null and
   not exists(select from public.qadam_feedback where attempt_id=prev.id and decision='revise'))
   then raise exception 'revision_conflict'; end if;
 insert into public.qadam_attempts(thread,owner_id,task_id,compact,revision,answer,consent,organization_id)
 values(coalesce(prev.thread,gen_random_uuid()),uid,task.id,is_short,p_revision,btrim(p_answer),p_consent,task.organization_id)
 returning id into new_id;
 return new_id;
end $$;

create function public.qadam_review(p_id uuid,p_decision text,p_completeness integer,p_understanding integer,
 p_quality integer,p_comment text,p_recommendation text) returns void
language plpgsql security definer set search_path = '' as $$
begin
 perform 1 from public.qadam_attempts a where a.id=p_id and qadam_private.assigned(a.task_id)
   and a.owner_id<>auth.uid() for update;
 if not found then raise exception 'review_forbidden'; end if;
 if not qadam_private.valid_text(p_comment,5,800) or not qadam_private.valid_text(p_recommendation,5,800)
 then raise exception 'invalid_review'; end if;
 insert into public.qadam_feedback(attempt_id,reviewer,decision,completeness,understanding,quality,comment,recommendation)
 values(p_id,auth.uid(),p_decision,p_completeness,p_understanding,p_quality,btrim(p_comment),btrim(p_recommendation));
end $$;

create function public.qadam_prepare(p_id uuid,p_summary text) returns void
language plpgsql security definer set search_path = '' as $$
begin
 if not exists(select from public.qadam_attempts a join qadam_private.organizations o on o.id=a.organization_id
  join public.qadam_tasks t on a.task_id=t.id and t.organization_id=o.id
  where a.id=p_id and a.consent and o.active and qadam_private.assigned(a.task_id)
    and btrim(a.answer)<>btrim(p_summary)) or not qadam_private.valid_text(p_summary,20,1200)
 then raise exception 'review_forbidden'; end if;
 insert into qadam_private.handoffs(attempt_id,curator_id,summary) values(p_id,auth.uid(),btrim(p_summary))
 on conflict(attempt_id) do update set summary=excluded.summary,curator_id=excluded.curator_id,prepared_at=now()
 where not exists(select from public.qadam_confirmations c where c.attempt_id=p_id);
 if not found then raise exception 'already_confirmed'; end if;
end $$;
revoke execute on all functions in schema qadam_private from public,anon,authenticated;
grant execute on function qadam_private.assigned(text) to authenticated;
revoke execute on function public.qadam_is_curator(),public.qadam_feed(),public.qadam_submit(text,text,integer,integer[],boolean),
 public.qadam_review(uuid,text,integer,integer,integer,text,text),public.qadam_prepare(uuid,text) from public,anon,authenticated;
grant execute on function public.qadam_is_curator(),public.qadam_feed(),public.qadam_submit(text,text,integer,integer[],boolean),
 public.qadam_review(uuid,text,integer,integer,integer,text,text),public.qadam_prepare(uuid,text) to authenticated;
commit;
