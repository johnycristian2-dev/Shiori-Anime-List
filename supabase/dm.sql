-- ═══════════════ v0.31 · Mensagens diretas (DM) e grupinhos de amigos ═══════════════
-- Regras:
--  • só conversa quem se segue nos dois sentidos (amizade aceita dos dois lados);
--  • adulto e menor de idade não conversam por DM (ECA Digital); menor com menor pode;
--  • bloqueio corta a conversa direta na hora; silenciados e comunidade pausada não escrevem;
--  • ninguém da moderação lê DMs; denúncia copia só a mensagem denunciada pro painel.

create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.follows where follower = a and followee = b and status = 'accepted')
     and exists (select 1 from public.follows where follower = b and followee = a and status = 'accepted');
$$;
revoke all on function public.are_friends(uuid, uuid) from public, anon;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

create or replace function public.dm_allowed(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select a <> b
     and public.are_friends(a, b)
     and public.is_minor(a) = public.is_minor(b)
     and not exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;
revoke all on function public.dm_allowed(uuid, uuid) from public, anon;
grant execute on function public.dm_allowed(uuid, uuid) to authenticated;

create table if not exists public.dm_threads (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('direct', 'group')),
  pair_key        text unique,                       -- só na conversa direta: "menor-uuid|maior-uuid"
  title           text check (title is null or char_length(title) between 1 and 60),
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  last_message_at timestamptz,
  last_preview    text,
  last_sender     uuid
);
create index if not exists dm_threads_last_idx on public.dm_threads (last_message_at desc);
alter table public.dm_threads enable row level security;

create table if not exists public.dm_members (
  thread_id    uuid not null references public.dm_threads (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null default 'member' check (role in ('owner', 'member')),
  joined_at    timestamptz not null default now(),
  last_read_at timestamptz not null default '-infinity',
  muted        boolean not null default false,
  primary key (thread_id, user_id)
);
create index if not exists dm_members_user_idx on public.dm_members (user_id);
alter table public.dm_members enable row level security;

create or replace function public.dm_is_member(tid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dm_members where thread_id = tid and user_id = auth.uid());
$$;
revoke all on function public.dm_is_member(uuid) from public, anon;
grant execute on function public.dm_is_member(uuid) to authenticated;

drop policy if exists "ver minhas conversas" on public.dm_threads;
create policy "ver minhas conversas" on public.dm_threads for select to authenticated using (public.dm_is_member(id));
drop policy if exists "ver membros" on public.dm_members;
create policy "ver membros" on public.dm_members for select to authenticated using (public.dm_is_member(thread_id));
-- tudo que muda conversa/membros passa pelas funções abaixo (sem insert/update direto)

create table if not exists public.dm_messages (
  id         bigint generated always as identity primary key,
  thread_id  uuid not null references public.dm_threads (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 1000),
  reply_to   bigint references public.dm_messages (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists dm_messages_thread_idx on public.dm_messages (thread_id, created_at desc);
create index if not exists dm_messages_user_idx on public.dm_messages (user_id, created_at desc);
alter table public.dm_messages enable row level security;

drop policy if exists "ler mensagens da conversa" on public.dm_messages;
create policy "ler mensagens da conversa" on public.dm_messages for select to authenticated using (public.dm_is_member(thread_id));
drop policy if exists "escrever na conversa" on public.dm_messages;
create policy "escrever na conversa" on public.dm_messages for insert to authenticated with check (
  user_id = auth.uid() and public.dm_is_member(thread_id)
);
drop policy if exists "apagar minha mensagem" on public.dm_messages;
create policy "apagar minha mensagem" on public.dm_messages for delete to authenticated using (user_id = auth.uid());

create or replace function public.dm_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare th record; other uuid; burst int; minute int;
begin
  if public.community_paused() then raise exception 'community_paused' using errcode = 'P0001'; end if;
  if public.is_muted(new.user_id) then raise exception 'muted' using errcode = 'P0001'; end if;
  if public.has_hate_terms(new.body) then raise exception 'hate_terms' using errcode = 'P0001'; end if;
  select * into th from public.dm_threads where id = new.thread_id;
  if th.kind = 'direct' then
    select user_id into other from public.dm_members where thread_id = new.thread_id and user_id <> new.user_id limit 1;
    if other is null or not public.dm_allowed(new.user_id, other) then raise exception 'dm_not_allowed' using errcode = 'P0001'; end if;
  end if;
  select count(*) filter (where created_at > now() - interval '10 seconds'), count(*)
    into burst, minute
    from public.dm_messages where user_id = new.user_id and created_at > now() - interval '1 minute';
  if burst >= 8 or minute >= 40 then raise exception 'rate_limited' using errcode = 'P0001'; end if;
  if new.reply_to is not null and not exists (select 1 from public.dm_messages where id = new.reply_to and thread_id = new.thread_id) then
    new.reply_to := null;
  end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists dm_before_insert on public.dm_messages;
create trigger dm_before_insert before insert on public.dm_messages for each row execute function public.dm_before_insert();

create or replace function public.dm_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.dm_threads set last_message_at = new.created_at, last_preview = left(new.body, 120), last_sender = new.user_id
   where id = new.thread_id;
  update public.dm_members set last_read_at = new.created_at where thread_id = new.thread_id and user_id = new.user_id;
  perform public.dm_push(new.thread_id, new.user_id, new.body);
  return new;
end $$;

-- Aviso no celular: só pra quem não está com a conversa aberta e no máximo 1 aviso por conversa a cada 2 min
create table if not exists public.dm_push_log (
  thread_id uuid not null,
  user_id   uuid not null,
  sent_at   timestamptz not null default now(),
  primary key (thread_id, user_id)
);
alter table public.dm_push_log enable row level security;
revoke all on public.dm_push_log from anon, authenticated;

create or replace function public.dm_push(p_thread uuid, p_sender uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare sec text; targets uuid[]; th record; who text;
begin
  select value into sec from public.app_secrets where name = 'staff_hook_secret';
  if sec is null then return; end if;
  select array_agg(m.user_id) into targets
    from public.dm_members m
   where m.thread_id = p_thread and m.user_id <> p_sender and not m.muted
     and m.last_read_at < now() - interval '30 seconds'
     and exists (select 1 from public.push_subscriptions s where s.user_id = m.user_id)
     and not exists (select 1 from public.dm_push_log l where l.thread_id = p_thread and l.user_id = m.user_id and l.sent_at > now() - interval '2 minutes');
  if targets is null then return; end if;
  insert into public.dm_push_log (thread_id, user_id, sent_at) select p_thread, u, now() from unnest(targets) u
    on conflict (thread_id, user_id) do update set sent_at = now();
  select * into th from public.dm_threads where id = p_thread;
  select coalesce(nullif(display_name, ''), username) into who from public.profiles where user_id = p_sender;
  perform net.http_post(
    url := 'https://ahtalxodwxzmjltbxmaz.supabase.co/functions/v1/shiori-staff-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-shiori-hook', sec),
    body := jsonb_build_object('kind', 'dm', 'users', to_jsonb(targets),
      'title', case when th.kind = 'group' then coalesce(th.title, 'Grupo') else coalesce(who, 'Mensagem nova') end,
      'body', case when th.kind = 'group' then coalesce(who, '?') || ': ' else '' end || left(p_body, 140),
      'url', '/mensagens/' || p_thread)
  );
exception when others then null;
end $$;
revoke all on function public.dm_push(uuid, uuid, text) from public, anon, authenticated;

drop trigger if exists dm_after_insert on public.dm_messages;
create trigger dm_after_insert after insert on public.dm_messages for each row execute function public.dm_after_insert();
revoke execute on function public.dm_before_insert() from public, anon, authenticated;
revoke execute on function public.dm_after_insert() from public, anon, authenticated;

-- ─── ações ───
create or replace function public.dm_open(p_other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); k text; tid uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if not public.dm_allowed(me, p_other) then raise exception 'dm_not_allowed' using errcode = 'P0001'; end if;
  k := least(me::text, p_other::text) || '|' || greatest(me::text, p_other::text);
  select id into tid from public.dm_threads where pair_key = k;
  if tid is null then
    insert into public.dm_threads (kind, pair_key, created_by) values ('direct', k, me) returning id into tid;
    insert into public.dm_members (thread_id, user_id, role) values (tid, me, 'member'), (tid, p_other, 'member');
  end if;
  return tid;
end $$;
revoke all on function public.dm_open(uuid) from public, anon;
grant execute on function public.dm_open(uuid) to authenticated;

create or replace function public.dm_create_group(p_title text, p_members uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); tid uuid; u uuid; n int;
begin
  if me is null then raise exception 'not signed in'; end if;
  if public.has_hate_terms(p_title) then raise exception 'hate_terms' using errcode = 'P0001'; end if;
  n := coalesce(array_length(p_members, 1), 0);
  if n < 2 or n > 19 then raise exception 'group_size' using errcode = 'P0001'; end if;
  -- no máximo 10 grupos criados por dia
  if (select count(*) from public.dm_threads where created_by = me and kind = 'group' and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  foreach u in array p_members loop
    if not public.dm_allowed(me, u) then raise exception 'dm_not_allowed' using errcode = 'P0001'; end if;
  end loop;
  insert into public.dm_threads (kind, title, created_by) values ('group', left(trim(p_title), 60), me) returning id into tid;
  insert into public.dm_members (thread_id, user_id, role) values (tid, me, 'owner');
  insert into public.dm_members (thread_id, user_id) select distinct tid, x from unnest(p_members) x where x <> me on conflict do nothing;
  return tid;
end $$;
revoke all on function public.dm_create_group(text, uuid[]) from public, anon;
grant execute on function public.dm_create_group(text, uuid[]) to authenticated;

create or replace function public.dm_add_member(p_thread uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from public.dm_threads where id = p_thread and kind = 'group') or not public.dm_is_member(p_thread) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if not public.dm_allowed(me, p_user) then raise exception 'dm_not_allowed' using errcode = 'P0001'; end if;
  if exists (select 1 from public.dm_members m where m.thread_id = p_thread and public.is_minor(m.user_id) <> public.is_minor(p_user)) then
    raise exception 'dm_not_allowed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.dm_members where thread_id = p_thread) >= 20 then raise exception 'group_size' using errcode = 'P0001'; end if;
  insert into public.dm_members (thread_id, user_id) values (p_thread, p_user) on conflict do nothing;
end $$;
revoke all on function public.dm_add_member(uuid, uuid) from public, anon;
grant execute on function public.dm_add_member(uuid, uuid) to authenticated;

create or replace function public.dm_leave(p_thread uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.dm_members where thread_id = p_thread and user_id = auth.uid();
  -- grupo vazio ou conversa direta sem ninguém: apaga tudo
  if not exists (select 1 from public.dm_members where thread_id = p_thread) then delete from public.dm_threads where id = p_thread; end if;
  -- grupo sem dono: passa pro membro mais antigo
  if exists (select 1 from public.dm_threads where id = p_thread and kind = 'group')
     and not exists (select 1 from public.dm_members where thread_id = p_thread and role = 'owner') then
    update public.dm_members set role = 'owner'
     where (thread_id, user_id) = (select thread_id, user_id from public.dm_members where thread_id = p_thread order by joined_at limit 1);
  end if;
end $$;
revoke all on function public.dm_leave(uuid) from public, anon;
grant execute on function public.dm_leave(uuid) to authenticated;

create or replace function public.dm_rename(p_thread uuid, p_title text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.dm_is_member(p_thread) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  if public.has_hate_terms(p_title) then raise exception 'hate_terms' using errcode = 'P0001'; end if;
  update public.dm_threads set title = left(trim(p_title), 60) where id = p_thread and kind = 'group';
end $$;
revoke all on function public.dm_rename(uuid, text) from public, anon;
grant execute on function public.dm_rename(uuid, text) to authenticated;

create or replace function public.dm_read(p_thread uuid)
returns void language sql security definer set search_path = public as $$
  update public.dm_members set last_read_at = now() where thread_id = p_thread and user_id = auth.uid();
$$;
revoke all on function public.dm_read(uuid) from public, anon;
grant execute on function public.dm_read(uuid) to authenticated;

create or replace function public.dm_set_muted(p_thread uuid, p_muted boolean)
returns void language sql security definer set search_path = public as $$
  update public.dm_members set muted = p_muted where thread_id = p_thread and user_id = auth.uid();
$$;
revoke all on function public.dm_set_muted(uuid, boolean) from public, anon;
grant execute on function public.dm_set_muted(uuid, boolean) to authenticated;

-- Lista de conversas com não lidas e quem está do outro lado
create or replace function public.dm_list()
returns table (id uuid, kind text, title text, last_message_at timestamptz, last_preview text, last_sender uuid,
               unread int, muted boolean, members uuid[], can_write boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.kind, t.title, t.last_message_at, t.last_preview, t.last_sender,
         (select count(*)::int from public.dm_messages x where x.thread_id = t.id and x.created_at > me.last_read_at and x.user_id <> auth.uid()),
         me.muted,
         array(select m.user_id from public.dm_members m where m.thread_id = t.id and m.user_id <> auth.uid() order by m.joined_at),
         case when t.kind = 'direct'
              then coalesce(public.dm_allowed(auth.uid(), (select m.user_id from public.dm_members m where m.thread_id = t.id and m.user_id <> auth.uid() limit 1)), false)
              else true end
    from public.dm_threads t
    join public.dm_members me on me.thread_id = t.id and me.user_id = auth.uid()
   order by coalesce(t.last_message_at, t.created_at) desc
   limit 100;
$$;
revoke all on function public.dm_list() from public, anon;
grant execute on function public.dm_list() to authenticated;

create or replace function public.dm_unread_total()
returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum((select count(*) from public.dm_messages x where x.thread_id = me.thread_id and x.created_at > me.last_read_at and x.user_id <> auth.uid())), 0)::int
    from public.dm_members me where me.user_id = auth.uid() and not me.muted;
$$;
revoke all on function public.dm_unread_total() from public, anon;
grant execute on function public.dm_unread_total() to authenticated;

-- Denúncia de mensagem: copia o texto (a moderação não tem acesso às DMs)
alter table public.reports drop constraint if exists reports_target_kind_check;
alter table public.reports add constraint reports_target_kind_check
  check (target_kind in ('profile', 'activity', 'post', 'comment', 'message', 'dm', 'club'));

create or replace function public.dm_report(p_message bigint, p_reason text, p_details text default null)
returns void language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from public.dm_messages where id = p_message;
  if m is null or not public.dm_is_member(m.thread_id) or m.user_id = auth.uid() then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  insert into public.reports (reporter, target_user, target_kind, target_id, reason, details)
  values (auth.uid(), m.user_id, 'dm', m.id::text, p_reason,
          left('Mensagem: "' || m.body || '"' || coalesce(' — ' || nullif(trim(p_details), ''), ''), 500));
end $$;
revoke all on function public.dm_report(bigint, text, text) from public, anon;
grant execute on function public.dm_report(bigint, text, text) to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dm_messages') then
    alter publication supabase_realtime add table public.dm_messages;
  end if;
end $$;
